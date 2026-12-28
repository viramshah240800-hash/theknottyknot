import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAdminOrders, updateAdminOrderStatus } from "../services/admin.js";
import formatCurrency from "../utils/formatCurrency.js";
import formatOrderReference from "../utils/orderReference.js";

const nextOrderStatus = {
  pending: "confirmed",
  successful: "confirmed",
  confirmed: "processing",
  processing: "shipped",
  shipped: "delivered",
  delivered: "completed",
};

function requestMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function formatOrderDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [savingOrderId, setSavingOrderId] = useState("");
  const [orderSection, setOrderSection] = useState("pending");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const productOrders = orders.filter((order) => order.orderType !== "demo");
  const pendingOrders = productOrders.filter(
    (order) => !["completed", "cancelled"].includes(order.status),
  );
  const completedOrders = productOrders.filter(
    (order) => ["completed", "cancelled"].includes(order.status),
  );
  const visibleOrders =
    orderSection === "completed" ? completedOrders : pendingOrders;
  const loadOrders = useCallback(async (signal) => {
    try {
      setOrders(await getAdminOrders(signal));
    } catch (requestError) {
      if (!signal?.aborted) {
        setError(
          requestMessage(
            requestError,
            "Orders could not be loaded. Please try again.",
          ),
        );
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadOrders(controller.signal);
    return () => controller.abort();
  }, [loadOrders]);

  async function advanceOrder(order) {
    const status = nextOrderStatus[order.status];
    if (!status) return;
    setError("");
    setNotice("");
    setSavingOrderId(order._id);
    try {
      const updated = await updateAdminOrderStatus(order._id, status);
      setOrders((current) =>
        current.map((item) => (item._id === updated._id ? updated : item)),
      );
      setNotice(`Order updated to ${status}.`);
    } catch (requestError) {
      setError(requestMessage(requestError, "The order status could not be saved."));
    } finally {
      setSavingOrderId("");
    }
  }

  async function cancelOrder(order) {
    const reference =
      order.orderReference || formatOrderReference(order._id);
    const message = order.razorpayRefundId
      ? `A Razorpay refund has already been requested for order ${reference}. Finish cancellation and return the reserved stock?`
      : order.paymentProvider === "razorpay" && order.paymentStatus === "paid"
        ? `Cancel order ${reference}? A full Razorpay refund will be requested and reserved stock will be returned.`
        : order.paymentProvider === "manual" && order.paymentStatus === "paid"
          ? `Cancel order ${reference}? Reserved stock will be returned. Any refund for the manually recorded payment must be handled outside Razorpay.`
          : `Cancel order ${reference}? Any reserved stock will be returned.`;
    if (!window.confirm(message)) {
      return;
    }

    setError("");
    setNotice("");
    setSavingOrderId(order._id);
    try {
      const updated = await updateAdminOrderStatus(order._id, "cancelled");
      setOrders((current) =>
        current.map((item) => (item._id === updated._id ? updated : item)),
      );
      setNotice(
        order.razorpayRefundId
          ? "Cancellation finished and reserved stock returned."
          : order.paymentProvider === "razorpay" &&
              order.paymentStatus === "paid"
            ? "Order cancelled, Razorpay refund requested, and stock returned."
            : order.paymentProvider === "manual" && order.paymentStatus === "paid"
              ? "Order cancelled and stock returned. Handle its manually recorded payment refund separately."
              : "Order cancelled and reserved stock returned.",
      );
    } catch (requestError) {
      setError(
        requestMessage(
          requestError,
          "The order could not be cancelled. No stock was returned.",
        ),
      );
    } finally {
      setSavingOrderId("");
    }
  }

  return (
    <main className="admin-page admin-orders-page">
      <header className="admin-heading">
        <div>
          <p className="eyebrow">The Knotty Knot · Shop management</p>
          <h1>Orders</h1>
          <p>Review and fulfill customer orders.</p>
        </div>
        <div className="admin-heading-actions">
          <Link className="button button-outline" to="/admin">Back to dashboard</Link>
        </div>
      </header>
      {error && <p className="auth-error admin-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {isLoading ? (
        <p className="catalog-loading" role="status">Loading orders…</p>
      ) : productOrders.length === 0 ? (
        <section className="admin-panel admin-empty-state">
          No orders yet.
        </section>
      ) : (
        <>
          <div
            className="admin-order-filters"
            role="group"
            aria-label="Order status sections"
          >
            <button
              className={orderSection === "pending" ? "is-active" : ""}
              type="button"
              aria-pressed={orderSection === "pending"}
              onClick={() => setOrderSection("pending")}
            >
              Active ({pendingOrders.length})
            </button>
            <button
              className={orderSection === "completed" ? "is-active" : ""}
              type="button"
              aria-pressed={orderSection === "completed"}
              onClick={() => setOrderSection("completed")}
            >
              Completed / cancelled ({completedOrders.length})
            </button>
          </div>
          {visibleOrders.length === 0 ? (
            <section className="admin-panel admin-empty-state">
              {orderSection === "completed"
                ? "No completed or cancelled orders yet."
                : "No active orders."}
            </section>
          ) : (
            <section
              className="admin-panel admin-orders-table-panel"
              aria-label={`${orderSection} orders`}
            >
                  <div className="admin-table-wrap admin-unified-orders-table-wrap">
                    <table className="admin-table admin-unified-orders-table">
                      <thead>
                        <tr>
                          <th scope="col">Order</th>
                          <th scope="col">Customer &amp; delivery</th>
                          <th scope="col">Items</th>
                          <th scope="col">Total</th>
                          <th scope="col">Status</th>
                          <th scope="col">Next step</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleOrders.map((order) => {
                          const nextStatus = nextOrderStatus[order.status];
                          const cancellationInProgress = Boolean(
                            order.cancellationRequestedAt,
                          );
                          const canAdvance =
                            Boolean(nextStatus) &&
                            !cancellationInProgress &&
                            (nextStatus !== "confirmed" ||
                              order.orderType === "request" ||
                              order.paymentProvider === "manual" ||
                              order.paymentStatus === "paid");
                          const canCancel =
                            ["confirmed", "processing"].includes(order.status) &&
                            !cancellationInProgress;
                          const canResumeCancellation =
                            ["confirmed", "processing"].includes(order.status) &&
                            cancellationInProgress &&
                            Boolean(order.razorpayRefundId);
                          const waitingForPayment =
                            (order.status === "pending" ||
                              order.status === "successful") &&
                            order.orderType !== "request" &&
                            order.paymentStatus !== "paid";
                          return (
                            <tr key={order._id}>
                              <td data-label="Order">
                                <div className="admin-unified-order-reference">
                                  <span className="auth-kicker">
                                    {order.orderType === "request"
                                      ? "Legacy checkout"
                                      : "Order"}{" "}
                                    {order.orderReference ||
                                      formatOrderReference(order._id)}
                                  </span>
                                  <time dateTime={order.createdAt}>
                                    {formatOrderDate(order.createdAt)}
                                  </time>
                                </div>
                              </td>
                              <td data-label="Customer & delivery">
                                <div className="admin-unified-order-customer">
                                  <strong>
                                    {order.shippingAddress.fullName}
                                  </strong>
                                  <address>
                                    {order.shippingAddress.street},{" "}
                                    {order.shippingAddress.city},{" "}
                                    {order.shippingAddress.state}{" "}
                                    {order.shippingAddress.postalCode},{" "}
                                    {order.shippingAddress.country}
                                    <br />
                                    {order.shippingAddress.phone}
                                  </address>
                                </div>
                              </td>
                              <td data-label="Items">
                                <ul className="admin-unified-order-items">
                                  {order.items.map((item, index) => (
                                    <li key={`${item.product}-${index}`}>
                                      <span>
                                        {item.name} × {item.quantity}
                                        {item.selectedColor
                                          ? ` · ${item.selectedColor}`
                                          : ""}
                                        {item.bracelet?.charms?.length > 0
                                          ? ` · ${item.bracelet.charms.map((charm) => charm.name).join(", ")}`
                                          : ""}
                                      </span>
                                      <strong>
                                        {formatCurrency(
                                          item.unitPrice * item.quantity,
                                        )}
                                      </strong>
                                    </li>
                                  ))}
                                </ul>
                              </td>
                              <td data-label="Total">
                                <div className="admin-unified-order-total">
                                  <strong>
                                    {formatCurrency(order.total)}
                                  </strong>
                                  <span>
                                    Shipping{" "}
                                    {formatCurrency(order.shippingCost)}
                                  </span>
                                </div>
                              </td>
                              <td data-label="Status">
                                <div className="admin-unified-order-status">
                                  <span
                                    className={`admin-order-payment is-${order.paymentStatus}`}
                                  >
                                    {order.paymentStatus === "refunded" &&
                                    order.razorpayRefundStatus === "pending"
                                      ? "Refund pending"
                                      : order.paymentStatus === "refunded"
                                        ? "Refunded"
                                        : order.orderType === "request"
                                        ? "Legacy checkout"
                                      : order.paymentProvider === "manual" &&
                                          order.paymentStatus === "paid"
                                        ? "Paid · recorded manually"
                                        : order.paymentStatus}
                                  </span>
                                  <strong>{order.status}</strong>
                                </div>
                              </td>
                              <td data-label="Next step">
                                {canAdvance || canCancel || canResumeCancellation ? (
                                  <div className="admin-order-row-actions">
                                    {canAdvance && (
                                      <button
                                        className="button button-primary admin-unified-order-action"
                                        type="button"
                                        disabled={savingOrderId === order._id}
                                        onClick={() => advanceOrder(order)}
                                      >
                                        {savingOrderId === order._id
                                          ? "Saving…"
                                          : `Mark ${nextStatus}`}
                                      </button>
                                    )}
                                    {canCancel && (
                                      <button
                                        className="button button-outline admin-unified-order-action admin-cancel-order-action"
                                        type="button"
                                        disabled={savingOrderId === order._id}
                                        onClick={() => cancelOrder(order)}
                                      >
                                        Cancel order
                                      </button>
                                    )}
                                    {canResumeCancellation && (
                                      <button
                                        className="button button-outline admin-unified-order-action admin-cancel-order-action"
                                        type="button"
                                        disabled={savingOrderId === order._id}
                                        onClick={() => cancelOrder(order)}
                                      >
                                        {savingOrderId === order._id
                                          ? "Saving…"
                                          : "Finish cancellation"}
                                      </button>
                                    )}
                                  </div>
                                ) : cancellationInProgress ? (
                                  <span className="admin-order-awaiting-payment">
                                    Cancellation in progress
                                  </span>
                                ) : waitingForPayment ? (
                                  <span className="admin-order-awaiting-payment">
                                    {order.paymentProvider === "manual"
                                      ? "Awaiting manual payment"
                                      : "Awaiting successful payment"}
                                  </span>
                                ) : (
                                  <span className="admin-unified-order-no-action">
                                    No action needed
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
