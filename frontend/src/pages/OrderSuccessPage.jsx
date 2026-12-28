import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useBranding } from "../context/BrandingContext.jsx";
import { getMyOrder } from "../services/shipping.js";
import formatCurrency from "../utils/formatCurrency.js";
import formatOrderReference from "../utils/orderReference.js";

export default function OrderSuccessPage() {
  const { state } = useLocation();
  const { logoUrl } = useBranding();
  const [storedState] = useState(() => {
    try {
      const stored = window.sessionStorage.getItem(
        "the-knotty-knot-order-success",
      );
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      window.sessionStorage.removeItem("the-knotty-knot-order-success");
    } catch {
      return;
    }
  }, []);

  const successState = state?.orderId ? state : storedState;
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [isLoadingReceipt, setIsLoadingReceipt] = useState(
    Boolean(successState?.orderId),
  );
  const [receiptError, setReceiptError] = useState("");
  const [receiptRetry, setReceiptRetry] = useState(0);
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  async function downloadReceipt() {
    if (!receiptOrder) return;
    setIsDownloadingReceipt(true);
    setDownloadError("");
    try {
      const { default: downloadOrderReceipt } = await import(
        "../utils/orderReceipt.js"
      );
      await downloadOrderReceipt(receiptOrder, logoUrl);
    } catch {
      setDownloadError("Receipt could not be downloaded. Please try again.");
    } finally {
      setIsDownloadingReceipt(false);
    }
  }

  useEffect(() => {
    if (!successState?.orderId) {
      setIsLoadingReceipt(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsLoadingReceipt(true);
    setReceiptError("");
    getMyOrder(successState.orderId, controller.signal)
      .then(setReceiptOrder)
      .catch((error) => {
        if (!controller.signal.aborted) {
          setReceiptError(
            error.response?.data?.message ||
              "Receipt details could not be loaded. Please try again.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingReceipt(false);
      });

    return () => controller.abort();
  }, [successState?.orderId, receiptRetry]);

  if (!successState?.orderId) {
    return (
      <main className="order-success-page">
        <article className="order-success-card order-success-unavailable">
          <div className="order-success-brand">
            <img src={logoUrl} alt="The Knotty Knot" />
            <span>Handmade with love</span>
          </div>
          <p className="order-success-kicker">Order confirmation</p>
          <h1>Order details unavailable</h1>
          <p className="order-success-message">
            Check your account for your latest order and receipt details.
          </p>
          <div className="order-success-actions">
            <Link className="button button-primary" to="/account">
              My account
            </Link>
            <Link className="button button-outline" to="/shop">
              Continue shopping
            </Link>
          </div>
        </article>
      </main>
    );
  }

  const isRequest = successState.orderType === "request";
  const isDemo = successState.demo === true || successState.orderType === "demo";
  const isManualPayment = successState.paymentProvider === "manual";
  const orderReference = isDemo
    ? "Demo order"
    : receiptOrder?.orderReference ||
      successState.orderReference ||
      formatOrderReference(successState.orderId);
  const total = receiptOrder?.total ?? successState.total;
  const shippingCost = receiptOrder?.shippingCost ?? successState.shippingCost;
  const paymentLabel = isDemo
    ? "Demo checkout"
    : receiptOrder?.paymentStatus === "paid" || isManualPayment
      ? "Paid"
      : "Payment received";

  return (
    <main className="order-success-page">
      <article className="order-success-card">
        <div className="order-success-brand">
          <img src={logoUrl} alt="The Knotty Knot" />
          <span>Handmade with love</span>
        </div>
        <div className="order-success-mark" aria-hidden="true">✓</div>
        <p className="order-success-kicker">
          {isDemo
            ? "Demo checkout"
            : isRequest
              ? "Order received"
              : isManualPayment
                ? "Payment received"
                : "Payment verified"}
        </p>
        <h1>
          {isDemo
            ? "Demo payment successful!"
            : isRequest
              ? "Your order is on its way!"
              : isManualPayment
                ? "Your order is confirmed!"
                : "Thank you for your order!"}
        </h1>
        <p className="order-success-message">
          {isDemo
            ? "Demo order placed. No real payment was taken and no real order was created."
            : isManualPayment
              ? "Your order is confirmed and has been sent to our team for fulfilment."
              : "Your payment was verified and your order is confirmed."}
        </p>

        <div className="order-success-summary">
          <div>
            <span>Order reference</span>
            <strong>{orderReference}</strong>
          </div>
          <div>
            <span>Payment</span>
            <strong>{paymentLabel}</strong>
          </div>
          <div className="order-success-total">
            <span>Total including shipping</span>
            <strong>{formatCurrency(total)}</strong>
          </div>
        </div>
        {!isDemo && (
          <p className="order-success-shipping">
            Includes shipping of {formatCurrency(shippingCost)}.
          </p>
        )}

        {receiptError && (
          <p className="order-success-error" role="alert">
            {receiptError}{" "}
            <button
              type="button"
              onClick={() => setReceiptRetry((current) => current + 1)}
            >
              Retry
            </button>
          </p>
        )}
        {downloadError && (
          <p className="order-success-error" role="alert">{downloadError}</p>
        )}
        <div className="order-success-actions">
          {isLoadingReceipt ? (
            <p className="order-success-loading" role="status">
              Preparing your receipt…
            </p>
          ) : receiptOrder ? (
            <button
              className="button button-primary"
              type="button"
              disabled={isDownloadingReceipt}
              onClick={downloadReceipt}
            >
              {isDownloadingReceipt
                ? "Preparing PDF…"
                : "Download receipt (PDF)"}
            </button>
          ) : null}
          <Link className="button button-outline" to="/my-orders">
            My orders
          </Link>
        </div>
        <Link className="order-success-continue" to="/shop">
          Continue shopping <span aria-hidden="true">→</span>
        </Link>
      </article>
    </main>
  );
}
