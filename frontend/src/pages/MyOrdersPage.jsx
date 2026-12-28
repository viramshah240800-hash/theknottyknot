import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyOrder, getMyOrders } from "../services/shipping.js";
import formatCurrency from "../utils/formatCurrency.js";
import formatOrderReference from "../utils/orderReference.js";

const orderFilters = [
  { id: "all", label: "All orders" },
  { id: "processing", label: "Processing" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
];

const dateFilters = [
  { id: "all", label: "Any time" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "180", label: "Last 180 days" },
  { id: "year", label: "This year" },
  { id: "custom", label: "Custom range" },
];

function formatOrderDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function matchesStatus(order, filter) {
  if (filter === "processing") {
    return ["pending", "successful", "confirmed", "processing"].includes(
      order.status,
    );
  }
  if (filter === "delivered") {
    return ["delivered", "completed"].includes(order.status);
  }
  if (filter === "all") return true;
  return order.status === filter;
}

function dateFromInput(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function matchesDate(order, filter, startDate, endDate) {
  if (filter === "all") return true;

  const createdAt = new Date(order.createdAt);
  if (Number.isNaN(createdAt.getTime())) return false;
  const orderDate = new Date(
    createdAt.getFullYear(),
    createdAt.getMonth(),
    createdAt.getDate(),
  );

  if (filter === "custom") {
    const start = dateFromInput(startDate);
    if (start && orderDate < start) return false;
    if (endDate) {
      const endExclusive = dateFromInput(endDate);
      endExclusive.setDate(endExclusive.getDate() + 1);
      if (orderDate >= endExclusive) return false;
    }
    return true;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (orderDate >= tomorrow) return false;

  if (filter === "year") return orderDate.getFullYear() === today.getFullYear();

  const rangeStart = new Date(today);
  rangeStart.setDate(rangeStart.getDate() - Number(filter) + 1);
  return orderDate >= rangeStart;
}

function searchableOrderText(order) {
  return [
    order.orderReference || formatOrderReference(order._id),
    order.status,
    ...(order.items || []).flatMap((item) => [
      item.name,
      item.selectedColor,
      item.selectedSize,
      item.bracelet?.braceletStyle?.name,
      ...(item.bracelet?.charms || []).map((charm) => charm.name),
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function getPaymentLabel(order) {
  if (order.orderType === "demo") return "Demo payment";
  if (order.paymentStatus === "paid") return "Paid";
  if (order.paymentStatus === "refunded") return "Refunded";
  return "Payment pending";
}

function formatDetailLabel(value) {
  if (!value) return "Not available";
  return value.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

function MyOrderCard({ order }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [details, setDetails] = useState(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const orderReference =
    order.orderReference || formatOrderReference(order._id);

  useEffect(() => {
    if (!isExpanded || details) return undefined;

    const controller = new AbortController();
    setIsLoadingDetails(true);
    setDetailsError("");
    getMyOrder(order._id, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) setDetails(response);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setDetailsError(
            requestError.response?.data?.message ||
              "Order details could not be loaded. Please try again.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingDetails(false);
      });

    return () => controller.abort();
  }, [details, isExpanded, order._id, retryCount]);

  return (
    <li className="my-order-card">
      <div className="my-order-content">
        <div className="my-order-heading">
          <strong>
            {order.orderType === "demo"
              ? "Demo order"
              : `Order ${orderReference}`}
          </strong>
          <time dateTime={order.createdAt}>
            {formatOrderDate(order.createdAt)}
          </time>
        </div>
        <ul className="my-order-items">
          {(order.items || []).map((item, index) => {
            const charms = item.bracelet?.charms
              ?.map((charm) => charm.name)
              .join(", ");
            return (
              <li key={`${item.name}-${index}`}>
                {item.name} × {item.quantity}
                {charms ? ` · ${charms}` : ""}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="my-order-meta">
        <span className="my-order-total-label">Order total</span>
        <strong className="my-order-total">
          {formatCurrency(order.total)}
        </strong>
        <span className="my-order-payment">{getPaymentLabel(order)}</span>
        <span className="my-order-status">{order.status}</span>
        <button
          className="button button-outline my-order-details-toggle"
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((expanded) => !expanded)}
        >
          {isExpanded ? "Hide details" : "See more details"}
        </button>
      </div>
      {isExpanded && (
        <section
          className="my-order-details"
          aria-label={`Details for order ${orderReference}`}
        >
          {isLoadingDetails ? (
            <p role="status">Loading order details…</p>
          ) : detailsError ? (
            <p className="auth-error" role="alert">
              {detailsError}{" "}
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Try again
              </button>
            </p>
          ) : details ? (
            <>
              <div className="my-order-detail-grid">
                <section className="my-order-detail-section">
                  <h3>Delivery address</h3>
                  {details.shippingAddress ? (
                    <address>
                      <strong>{details.shippingAddress.fullName}</strong>
                      <span>{details.shippingAddress.phone}</span>
                      <span>
                        {[
                          details.shippingAddress.street,
                          details.shippingAddress.city,
                          details.shippingAddress.state,
                          details.shippingAddress.postalCode,
                          details.shippingAddress.country,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </address>
                  ) : (
                    <p>Address details are unavailable.</p>
                  )}
                </section>
                <section className="my-order-detail-section">
                  <h3>Payment</h3>
                  <dl className="my-order-detail-meta">
                    <div>
                      <dt>Status</dt>
                      <dd>{formatDetailLabel(details.paymentStatus)}</dd>
                    </div>
                    <div>
                      <dt>Method</dt>
                      <dd>{formatDetailLabel(details.paymentProvider)}</dd>
                    </div>
                    <div>
                      <dt>Order placed</dt>
                      <dd>{formatOrderDate(details.createdAt)}</dd>
                    </div>
                  </dl>
                </section>
              </div>

              <section className="my-order-detail-section">
                <h3>Items</h3>
                <ul className="my-order-detail-items">
                  {(details.items || []).map((item, index) => {
                    const options = [
                      item.selectedColor && `Color: ${item.selectedColor}`,
                      item.selectedSize && `Size: ${item.selectedSize}`,
                      item.bracelet?.braceletStyle?.name &&
                        `Style: ${item.bracelet.braceletStyle.name}`,
                      item.bracelet?.wristSize &&
                        `Wrist size: ${item.bracelet.wristSize}`,
                      item.bracelet?.charms?.length &&
                        `Charms: ${item.bracelet.charms
                          .map((charm) => charm.name)
                          .join(", ")}`,
                      item.bracelet?.notes &&
                        `Notes: ${item.bracelet.notes}`,
                    ].filter(Boolean);
                    return (
                      <li
                        className="my-order-detail-item"
                        key={`${item.name}-${index}`}
                      >
                        <div>
                          <strong>
                            {item.name} × {item.quantity}
                          </strong>
                          {options.length > 0 && (
                            <p>{options.join(" · ")}</p>
                          )}
                        </div>
                        <span>
                          {formatCurrency(item.unitPrice * item.quantity)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <dl className="my-order-detail-totals">
                <div>
                  <dt>Items subtotal</dt>
                  <dd>{formatCurrency(details.subtotal)}</dd>
                </div>
                <div>
                  <dt>Shipping</dt>
                  <dd>{formatCurrency(details.shippingCost)}</dd>
                </div>
                {details.couponCode && (
                  <div>
                    <dt>Coupon</dt>
                    <dd>{details.couponCode}</dd>
                  </div>
                )}
                <div className="my-order-detail-grand-total">
                  <dt>Order total</dt>
                  <dd>{formatCurrency(details.total)}</dd>
                </div>
              </dl>
            </>
          ) : null}
        </section>
      )}
    </li>
  );
}

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getMyOrders(controller.signal)
      .then(setOrders)
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(
            requestError.response?.data?.message ||
              "Your orders could not be loaded. Please try again.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  const normalizedSearch = search.trim().toLowerCase();
  const visibleOrders = orders.filter(
    (order) =>
      matchesStatus(order, statusFilter) &&
      matchesDate(order, dateFilter, startDate, endDate) &&
      (!normalizedSearch ||
        searchableOrderText(order).includes(normalizedSearch)),
  );

  return (
    <main className="my-orders-page">
      <header className="my-orders-heading">
        <div>
          <p className="auth-kicker">Your purchases</p>
          <h1>My orders</h1>
          <p>Track every handmade piece from checkout to delivery.</p>
        </div>
        <Link className="button button-outline" to="/account">
          Back to profile
        </Link>
      </header>

      <section className="my-orders-tools" aria-label="Filter orders">
        <label className="my-orders-search">
          <span>Search orders</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Order number, item, or charm"
          />
        </label>
        <div className="my-orders-date-filters">
          <label>
            <span>Order date</span>
            <select
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
            >
              {dateFilters.map((filter) => (
                <option key={filter.id} value={filter.id}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
          {dateFilter === "custom" && (
            <div className="my-orders-custom-range">
              <label>
                <span>From</span>
                <input
                  type="date"
                  value={startDate}
                  max={endDate || undefined}
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </label>
              <label>
                <span>To</span>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) => setEndDate(event.target.value)}
                />
              </label>
            </div>
          )}
        </div>
        <div className="my-orders-filters" role="group" aria-label="Order status">
          {orderFilters.map((filter) => {
            const count = orders.filter((order) =>
              matchesStatus(order, filter.id),
            ).length;
            return (
              <button
                className={statusFilter === filter.id ? "is-active" : ""}
                type="button"
                aria-pressed={statusFilter === filter.id}
                key={filter.id}
                onClick={() => setStatusFilter(filter.id)}
              >
                {filter.label}
                <span>{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {error && <p className="auth-error" role="alert">{error}</p>}
      {isLoading ? (
        <p className="my-orders-empty" role="status">Loading your orders…</p>
      ) : error ? null : orders.length === 0 ? (
        <section className="my-orders-empty">
          <h2>No orders yet</h2>
          <p>Your purchases will appear here after checkout.</p>
          <Link className="button button-primary" to="/shop">
            Explore the shop
          </Link>
        </section>
      ) : visibleOrders.length === 0 ? (
        <section className="my-orders-empty">
          <h2>No matching orders</h2>
          <p>Try a different status, date range, or search term.</p>
          <button
            className="button button-outline"
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setSearch("");
              setDateFilter("all");
              setStartDate("");
              setEndDate("");
            }}
          >
            Clear filters
          </button>
        </section>
      ) : (
        <ul className="my-orders-list">
          {visibleOrders.map((order) => (
            <MyOrderCard key={order._id} order={order} />
          ))}
        </ul>
      )}
    </main>
  );
}
