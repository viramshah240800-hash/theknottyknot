import { Link, useLocation } from "react-router-dom";
import formatCurrency from "../utils/formatCurrency.js";
import formatOrderReference from "../utils/orderReference.js";

export default function OrderSuccessPage() {
  const { state } = useLocation();
  let storedState = null;

  try {
    const stored = window.sessionStorage.getItem(
      "the-knotty-knot-order-success",
    );
    if (stored) {
      storedState = JSON.parse(stored);
      window.sessionStorage.removeItem("the-knotty-knot-order-success");
    }
  } catch {
    window.sessionStorage.removeItem("the-knotty-knot-order-success");
  }

  const successState = state?.orderId ? state : storedState;

  if (!successState?.orderId) {
    return (
      <main className="order-success-page">
        <h1>Order details unavailable</h1>
        <p>Check your account for your latest order.</p>
        <Link className="button button-outline" to="/account">My account</Link>
      </main>
    );
  }

  const isRequest = successState.orderType === "request";
  const isDemo = successState.demo === true || successState.orderType === "demo";
  const isManualPayment = successState.paymentProvider === "manual";

  return (
    <main className="order-success-page">
      <p className="eyebrow">
        {isDemo
          ? "Demo checkout"
          : isRequest
            ? "Request sent to admin"
            : isManualPayment
              ? "Order confirmed · payment received"
            : "Payment received"}
      </p>
      <h1>
        {isDemo
          ? "Demo payment successful!"
          : isRequest
            ? "Your request has been sent!"
            : isManualPayment
              ? "Your order has been confirmed!"
            : "Thank you for your order!"}
      </h1>
      <p>
        {isDemo
          ? "Demo order placed. No real payment was taken and no real order was created."
          : isRequest
            ? "An admin will review your bracelet request and contact you."
            : isManualPayment
              ? "Your order is confirmed and has been sent to our team for fulfilment."
            : "Your payment was verified and your order is confirmed."}
      </p>
      <dl>
        <div>
          <dt>Order reference</dt>
          <dd>
            {isDemo
              ? "Demo order"
              : successState.orderReference ||
                formatOrderReference(successState.orderId)}
          </dd>
        </div>
        <div><dt>Items and shipping</dt><dd>{formatCurrency(successState.total)}</dd></div>
      </dl>
      {!isRequest && !isDemo && (
        <p className="order-success-shipping">
          Shipping included: {formatCurrency(successState.shippingCost)}
        </p>
      )}
      <Link className="button button-primary" to="/shop">Continue shopping</Link>
    </main>
  );
}
