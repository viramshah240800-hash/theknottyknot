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
  const pendingOrders = orders.filter((order) => order.status !== "completed");
  const completedOrders = orders.filter((order) => order.status === "completed");
  const visibleOrders =
    orderSection === "completed" ? completedOrders : pendingOrders;

  const loadOrders = useCallback(async (signal) => {
    try {
      setOrders(await getAdminOrders(signal));
    } catch (requestError) {
      if (!signal?.aborted) {
        setError(
          requestMessage(requestError, "Orders could not be loaded. Please try again."),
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

  return (
    <main className="admin-page admin-orders-page">
      <header className="admin-heading">
        <div>
          <p className="eyebrow">The Knotty Knot · Shop management</p>
          <h1>Product orders</h1>
          <p>Review orders and update their fulfilment status.</p>
        </div>
        <div className="admin-heading-actions">
          <Link className="button button-outline" to="/admin">Back to dashboard</Link>
        </div>
      </header>
      {error && <p className="auth-error admin-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {isLoading ? (
        <p className="catalog-loading" role="status">Loading product orders…</p>
      ) : orders.length === 0 ? (
        <section className="admin-panel admin-empty-state">
          No product orders yet.
        </section>
      ) : (
        <>
          <div className="admin-order-filters" role="group" aria-label="Order sections">
            <button
              className={orderSection === "pending" ? "is-active" : ""}
              type="button"
              aria-pressed={orderSection === "pending"}
              onClick={() => setOrderSection("pending")}
            >
              Pending ({pendingOrders.length})
            </button>
            <button
              className={orderSection === "completed" ? "is-active" : ""}
              type="button"
              aria-pressed={orderSection === "completed"}
              onClick={() => setOrderSection("completed")}
            >
              Completed ({completedOrders.length})
            </button>
          </div>
          {visibleOrders.length === 0 ? (
            <section className="admin-panel admin-empty-state">
              {orderSection === "completed"
                ? "No completed orders yet."
                : "No pending orders."}
            </section>
          ) : (
            <section
              className="admin-order-list"
              aria-label={`${orderSection} product orders`}
            >
          {visibleOrders.map((order) => {
            const nextStatus = nextOrderStatus[order.status];
            const canAdvance =
              Boolean(nextStatus) &&
              (nextStatus !== "confirmed" ||
                order.orderType === "request" ||
                order.paymentProvider === "manual" ||
                order.paymentStatus === "paid");
            return (
              <article className="admin-order-card" key={order._id}>
                <header className="admin-order-card-heading">
                  <div>
                    <p className="auth-kicker">
                      Order {order.orderReference || formatOrderReference(order._id)}
                    </p>
                    <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
                  </div>
                  <span className={`admin-order-payment is-${order.paymentStatus}`}>
                    {order.orderType === "request"
                      ? "admin request"
                      : order.paymentProvider === "manual" &&
                          order.paymentStatus === "paid"
                        ? "paid · recorded manually"
                      : order.paymentStatus}
                  </span>
                </header>
                <div className="admin-order-card-content">
                  <div>
                    <h2>Items</h2>
                    <ul>
                      {order.items.map((item, index) => (
                        <li key={`${item.product}-${index}`}>
                          {item.name} × {item.quantity}
                          {item.selectedColor ? ` · ${item.selectedColor}` : ""}
                          <span>{formatCurrency(item.unitPrice * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h2>Ship to</h2>
                    <address>
                      {order.shippingAddress.fullName}<br />
                      {order.shippingAddress.street}<br />
                      {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                      {order.shippingAddress.postalCode}<br />
                      {order.shippingAddress.country} · {order.shippingAddress.phone}
                    </address>
                  </div>
                </div>
                <footer className="admin-order-card-footer">
                  <div>
                    <span>Shipping {formatCurrency(order.shippingCost)}</span>
                    <strong>Total {formatCurrency(order.total)}</strong>
                    <span>Status: {order.status}</span>
                  </div>
                  {canAdvance ? (
                    <button
                      className="button button-primary"
                      type="button"
                      disabled={savingOrderId === order._id}
                      onClick={() => advanceOrder(order)}
                    >
                      {savingOrderId === order._id
                        ? "Saving…"
                        : `Mark ${nextStatus}`}
                    </button>
                  ) : (order.status === "pending" || order.status === "successful") &&
                    order.orderType !== "request" &&
                    order.paymentStatus !== "paid" ? (
                    <span className="admin-order-awaiting-payment">
                      {order.paymentProvider === "manual"
                        ? "Awaiting manual payment"
                        : "Awaiting successful payment"}
                    </span>
                  ) : null}
                </footer>
              </article>
            );
          })}
            </section>
          )}
        </>
      )}
    </main>
  );
}
