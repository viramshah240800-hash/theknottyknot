import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BraceletDesignPreview from "../components/BraceletDesignPreview.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getMyOrders } from "../services/shipping.js";
import { getMyBraceletOrders } from "../services/bracelets.js";
import formatCurrency from "../utils/formatCurrency.js";
import formatOrderReference from "../utils/orderReference.js";

function formatRequestDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function notificationTitle(type) {
  if (type === "submitted") return "Request submitted";
  if (type === "approved") return "Request accepted";
  if (type === "rejected") return "Request declined";
  if (type === "reply") return "Message from the maker";
  return "Request update";
}

export default function AccountPage() {
  const { user } = useAuth();
  const [braceletOrders, setBraceletOrders] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [requestError, setRequestError] = useState("");
  const [orderError, setOrderError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    Promise.all([
      getMyBraceletOrders(controller.signal).then(setBraceletOrders).catch((error) => {
        if (!controller.signal.aborted) {
          setRequestError(
            error.response?.data?.message ||
              "Your bracelet requests could not be loaded. Please try again.",
          );
        }
      }),
      getMyOrders(controller.signal).then(setOrders).catch((error) => {
        if (!controller.signal.aborted) {
          setOrderError(
            error.response?.data?.message ||
              "Your product orders could not be loaded. Please try again.",
          );
        }
      }),
    ]).finally(() => {
      if (!controller.signal.aborted) setIsLoadingRequests(false);
    });

    return () => controller.abort();
  }, []);

  return (
    <main className="auth-page">
      <section className="account-card">
        <p className="auth-kicker">Your Knotty Knot account</p>
        <h1>Hello, {user.name}</h1>
        <dl className="account-details">
          <div>
            <dt>Email address</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Mobile number</dt>
            <dd>{user.mobile || "Not added yet"}</dd>
          </div>
        </dl>
        <section className="account-product-orders" aria-labelledby="account-orders-title">
          <div className="account-section-heading">
            <div>
              <p className="auth-kicker">Your purchases</p>
              <h2 id="account-orders-title">Product orders</h2>
            </div>
            <Link className="account-section-link" to="/shop">
              Explore the shop
            </Link>
          </div>
          {orderError && <p className="auth-error" role="alert">{orderError}</p>}
          {isLoadingRequests ? (
            <p className="account-request-empty" role="status">Loading your orders…</p>
          ) : orderError ? null : orders.length === 0 ? (
            <p className="account-request-empty">Your product orders will appear here.</p>
          ) : (
            <ul className="account-product-order-list">
              {orders.map((order) => (
                <li className="account-product-order" key={order._id}>
                  <div>
                    <strong>
                      {order.orderType === "demo"
                        ? "Demo order"
                        : `Order ${order.orderReference || formatOrderReference(order._id)}`}
                    </strong>
                    <p>
                      {order.items.map((item) => `${item.name} × ${item.quantity}`).join(" · ")}
                    </p>
                    <time dateTime={order.createdAt}>
                      {formatRequestDate(order.createdAt)}
                    </time>
                  </div>
                  <div className="account-product-order-total">
                    <strong>{formatCurrency(order.total)}</strong>
                    <span>
                      {order.orderType === "demo"
                        ? "Demo payment"
                        : order.orderType === "request"
                        ? "Admin request"
                        : order.paymentStatus === "paid"
                          ? "Paid"
                          : order.paymentStatus === "refunded"
                            ? "Refunded"
                            : "Payment pending"}
                    </span>
                    <span>
                      {order.orderType === "demo" && order.status === "successful"
                        ? "Successful"
                        : order.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          className="account-bracelet-requests"
          aria-labelledby="account-bracelet-requests-title"
        >
          <div className="account-section-heading">
            <div>
              <p className="auth-kicker">Your custom designs</p>
              <h2 id="account-bracelet-requests-title">Bracelet requests</h2>
            </div>
            <Link className="account-section-link" to="/bracelet-builder">
              Design another <span aria-hidden="true">→</span>
            </Link>
          </div>
          {requestError && (
            <p className="auth-error" role="alert">{requestError}</p>
          )}
          {isLoadingRequests ? (
            <p className="account-request-empty" role="status">
              Loading your bracelet requests…
            </p>
          ) : requestError ? null : braceletOrders.length === 0 ? (
            <div className="account-request-empty">
              <p>You haven’t sent a bracelet design request yet.</p>
              <Link className="button button-outline" to="/bracelet-builder">
                Create your first bracelet
              </Link>
            </div>
          ) : (
            <ul className="account-bracelet-list">
              {braceletOrders.map((order) => (
                <li className="account-bracelet-card" key={order._id}>
                  <div className="account-bracelet-overview">
                    <BraceletDesignPreview
                      braceletStyle={order.braceletStyle}
                      charms={order.charms}
                      className="account-bracelet-preview"
                    />
                    <div className="account-bracelet-summary">
                      <h3>{order.braceletStyle.name} bracelet</h3>
                      <p>
                        Sent {formatRequestDate(order.createdAt)} ·{" "}
                        {order.charms.length} charm{order.charms.length === 1 ? "" : "s"}
                      </p>
                      <strong>{formatCurrency(order.totalPrice)}</strong>
                    </div>
                    <span className={`account-bracelet-status is-${order.status}`}>
                      {order.status === "approved"
                        ? "Accepted"
                        : order.status === "rejected"
                          ? "Declined"
                          : "Under review"}
                    </span>
                  </div>
                  <ol className="account-request-updates">
                    {order.notifications.map((notification, index) => (
                      <li
                        className={`is-${notification.type}`}
                        key={notification.eventId || `${order._id}-${index}`}
                      >
                        <span className="account-update-marker" aria-hidden="true" />
                        <div>
                          <strong>{notificationTitle(notification.type)}</strong>
                          <p>{notification.message}</p>
                          <time dateTime={notification.createdAt}>
                            {formatRequestDate(notification.createdAt)}
                          </time>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <p className="account-bracelet-charms">
                    <strong>Your charms:</strong>{" "}
                    {order.charms.map((charm) => charm.name).join(" · ")}
                  </p>
                  {order.shippingAddress && (
                    <address className="account-shipping-address">
                      <strong>Shipping to:</strong>{" "}
                      {order.shippingAddress.fullName} ·{" "}
                      {order.shippingAddress.street}, {order.shippingAddress.city},{" "}
                      {order.shippingAddress.state} {order.shippingAddress.postalCode},{" "}
                      {order.shippingAddress.country} · {order.shippingAddress.phone}
                    </address>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="account-shop-invitation" aria-labelledby="account-shop-title">
          <span className="account-shop-mark" aria-hidden="true">✿</span>
          <div>
            <p className="auth-kicker">Take a look around</p>
            <h2 id="account-shop-title">Find a little handmade joy.</h2>
            <p>
              Explore crochet keepsakes and accessories, thoughtfully made with love.
            </p>
            <Link className="button button-primary" to="/shop">
              Explore the shop <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
