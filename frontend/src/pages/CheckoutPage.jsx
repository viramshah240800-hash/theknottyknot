import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import {
  createManualPaidProductOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from "../services/shipping.js";
import formatCurrency from "../utils/formatCurrency.js";
import { SHIPPING_COST } from "../utils/orderPricing.js";

const initialAddress = {
  fullName: "",
  phone: "",
  street: "",
  city: "",
  state: "",
  postalCode: "",
};

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    items,
    subtotal,
    isReady: isCartReady,
    clearCart,
    syncError,
    retryCartSync,
  } = useCart();
  const [address, setAddress] = useState(initialAddress);
  const [isPaying, setIsPaying] = useState(false);
  const [error, setError] = useState("");

  function redirectToSuccess(successDetails) {
    try {
      window.sessionStorage.setItem(
        "the-knotty-knot-order-success",
        JSON.stringify(successDetails),
      );
    } catch {
      // Router state still carries the confirmation details if storage is unavailable.
    }
    navigate("/order-success", { replace: true, state: successDetails });
  }

  useEffect(() => {
    if (!user) return;
    setAddress((current) => ({
      ...current,
      fullName: current.fullName || user.name || "",
      phone: current.phone || user.mobile || "",
    }));
  }, [user]);

  function updateAddress(event) {
    const { name, value } = event.target;
    setError("");
    setAddress((current) => ({ ...current, [name]: value }));
  }

  async function submitCheckout(event) {
    event.preventDefault();
    setError("");
    setIsPaying(true);
    const checkoutItems = items.map((item) =>
      item.kind === "bracelet"
        ? {
            kind: "bracelet",
            quantity: item.quantity,
            bracelet: {
              styleId: item.bracelet.styleId,
              charmIds: item.bracelet.charmIds,
              charmPositions: item.bracelet.charmPositions,
              wristSize: item.bracelet.wristSize || "",
              notes: item.bracelet.notes || "",
            },
          }
        : {
            kind: "product",
            productId: item.productId,
            quantity: item.quantity,
            selectedColor: item.selectedColor,
            selectedSize: item.selectedSize,
          },
    );
    const shippingAddress = address;

    try {
      let checkout;
      try {
        checkout = await createRazorpayOrder({
          items: checkoutItems,
          shippingAddress,
        });
      } catch (paymentError) {
        if (
          paymentError.response?.data?.code !== "PAYMENT_NOT_CONFIGURED"
        ) {
          throw paymentError;
        }

        const manualOrder = await createManualPaidProductOrder({
          items: checkoutItems,
          shippingAddress,
        });
        clearCart();
        redirectToSuccess({
          orderId: manualOrder.orderId,
          orderReference: manualOrder.orderReference,
          total: manualOrder.total,
          shippingCost: manualOrder.shippingCost,
          paymentReceived: true,
          paymentProvider: "manual",
        });
        return;
      }

      const loaded = await loadRazorpayCheckout();
      if (!loaded) {
        throw new Error("The secure payment window could not be loaded.");
      }

      const gateway = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: "The Knotty Knot",
        description: "Handmade order",
        order_id: checkout.razorpayOrderId,
        prefill: {
          name: address.fullName,
          email: user.email,
          contact: address.phone,
        },
        handler: async (paymentResponse) => {
          try {
            await verifyRazorpayPayment({
              orderId: checkout.orderId,
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature,
            });
            clearCart();
            redirectToSuccess({
              orderId: checkout.orderId,
              orderReference: checkout.orderReference,
              total: checkout.total,
              shippingCost: checkout.shippingCost,
            });
          } catch (verificationError) {
            setError(
              verificationError.response?.data?.message ||
                "Payment could not be verified. Please contact support before trying again.",
            );
            setIsPaying(false);
          }
        },
        modal: {
          ondismiss: () => setIsPaying(false),
        },
        theme: { color: "#8d5268" },
      });
      gateway.on("payment.failed", (paymentError) => {
        setError(
          paymentError.error?.description ||
            "The payment did not go through. Please try again.",
        );
        setIsPaying(false);
      });
      gateway.open();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Checkout could not be started.",
      );
      setIsPaying(false);
    }
  }

  if (!isCartReady) {
    return (
      <main className="checkout-page">
        {syncError ? (
          <p className="auth-error" role="alert">
            {syncError}{" "}
            <button type="button" onClick={retryCartSync}>Retry</button>
          </p>
        ) : (
          <p role="status">Loading your bag…</p>
        )}
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="checkout-page">
        <h1>Your bag is empty</h1>
        <Link className="button button-outline" to="/shop">Return to the shop</Link>
      </main>
    );
  }

  const total = subtotal + SHIPPING_COST;

  return (
    <main className="checkout-page">
      <p className="eyebrow">Secure checkout</p>
      <h1>Delivery and payment</h1>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {syncError && (
        <p className="auth-error" role="alert">
          {syncError}{" "}
          <button type="button" onClick={retryCartSync}>Retry</button>
        </p>
      )}
      <div className="checkout-layout">
          <form className="checkout-address" onSubmit={submitCheckout}>
            <h2>Delivery address</h2>
            <label>
              Recipient name
              <input
                name="fullName"
                autoComplete="name"
                required
                maxLength={100}
                value={address.fullName}
                onChange={updateAddress}
              />
            </label>
            <label>
              Phone number
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={20}
                value={address.phone}
                onChange={updateAddress}
              />
            </label>
            <label>
              Street address
              <input
                name="street"
                autoComplete="street-address"
                required
                maxLength={250}
                value={address.street}
                onChange={updateAddress}
              />
            </label>
            <div className="checkout-address-row">
              <label>
                City
                <input
                  name="city"
                  autoComplete="address-level2"
                  required
                  maxLength={100}
                  value={address.city}
                  onChange={updateAddress}
                />
              </label>
              <label>
                State / province
                <input
                  name="state"
                  autoComplete="address-level1"
                  required
                  maxLength={100}
                  value={address.state}
                  onChange={updateAddress}
                />
              </label>
            </div>
            <div className="checkout-address-row">
              <label>
                Postal code
                <input
                  name="postalCode"
                  autoComplete="postal-code"
                  required
                  maxLength={20}
                  value={address.postalCode}
                  onChange={updateAddress}
                />
              </label>
              <label>
                Country
                <input
                  name="country"
                  autoComplete="country"
                  required
                  maxLength={100}
                  value={address.country}
                  onChange={updateAddress}
                />
              </label>
            </div>
            <button
              className="button button-primary"
              type="submit"
              disabled={isPaying}
            >
              {isPaying ? "Opening secure payment…" : `Pay ${formatCurrency(total)}`}
            </button>
            <p className="checkout-payment-note">
              Razorpay will securely process online payments when enabled.
              Until then, orders use our temporary manual-payment process.
            </p>
          </form>

          <aside className="checkout-summary">
            <h2>Order summary</h2>
            {items.map((item) => (
              <p key={item.kind === "bracelet"
                ? `bracelet-${item.braceletId}`
                : `${item.productId}-${item.selectedColor}-${item.selectedSize}`}>
                <span>
                  {item.name} × {item.quantity}
                  {item.bracelet?.charmNames?.length > 0 &&
                    ` · ${item.bracelet.charmNames.join(", ")}`}
                </span>
                <strong>{formatCurrency(item.price * item.quantity)}</strong>
              </p>
            ))}
            <p><span>Items subtotal</span><strong>{formatCurrency(subtotal)}</strong></p>
            <p>
              <span>Shipping</span>
              <strong>{formatCurrency(SHIPPING_COST)}</strong>
            </p>
            <p className="checkout-total">
              <span>Total</span>
              <strong>{formatCurrency(total)}</strong>
            </p>
          </aside>
      </div>
    </main>
  );
}
