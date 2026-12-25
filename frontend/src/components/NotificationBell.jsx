import { useEffect, useRef, useState } from "react";
import {
  clearMyNotifications,
  getMyNotifications,
} from "../services/notifications.js";

function notificationTitle(notification) {
  if (notification.type === "order_status") {
    return `Order ${notification.status}`;
  }
  const { type } = notification;
  if (type === "submitted") return "Bracelet request submitted";
  if (type === "pending") return "Request under review";
  if (type === "approved") return "Request accepted";
  if (type === "rejected") return "Request rejected";
  if (type === "reply") return "New message from the maker";
  return "Request status updated";
}

function formatNotificationDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString();
}

export default function NotificationBell({ userId }) {
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isClearing, setIsClearing] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const containerRef = useRef(null);
  const refreshVersionRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let isFetching = false;

    async function refreshNotifications() {
      if (isFetching) {
        return;
      }

      isFetching = true;
      const requestVersion = refreshVersionRef.current;
      try {
        const result = await getMyNotifications(controller.signal);
        if (requestVersion === refreshVersionRef.current) {
          setNotifications(result);
          setError("");
        }
      } catch (requestError) {
        if (
          !controller.signal.aborted &&
          requestVersion === refreshVersionRef.current
        ) {
          setError(
            requestError.response?.data?.message ||
              "Notifications could not be loaded. Please try again.",
          );
        }
      } finally {
        isFetching = false;
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    setIsLoading(true);
    refreshNotifications();
    const intervalId = window.setInterval(refreshNotifications, 20000);

    return () => {
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [userId]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function closeOnOutsideClick(event) {
      if (!containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  async function handleClear() {
    setError("");
    setIsClearing(true);
    refreshVersionRef.current += 1;
    try {
      await clearMyNotifications();
      setNotifications([]);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Notifications could not be cleared. Please try again.",
      );
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <div className="notification-bell" ref={containerRef}>
      <button
        className="utility-link notification-bell-button"
        type="button"
        aria-label={
          notifications.length
            ? `Notifications, ${notifications.length} updates`
            : "Notifications"
        }
        aria-expanded={isOpen}
        aria-controls="site-notification-panel"
        onClick={() => setIsOpen((open) => !open)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {notifications.length > 0 && (
          <span className="notification-bell-count">
            {notifications.length > 99 ? "99+" : notifications.length}
          </span>
        )}
      </button>
      {isOpen && (
        <section
          className="site-notification-panel"
          id="site-notification-panel"
          aria-label="Notifications"
        >
          <header className="site-notification-panel-header">
            <div>
              <h2>Notifications</h2>
              <p>
                {notifications.length
                  ? `${notifications.length} saved updates`
                  : "Your request updates will appear here."}
              </p>
            </div>
            <button
              className="site-notification-clear"
              type="button"
              onClick={handleClear}
              disabled={isClearing || notifications.length === 0}
            >
              {isClearing ? "Clearing…" : "Clear all"}
            </button>
          </header>
          {error && <p className="site-notification-error" role="alert">{error}</p>}
          {isLoading ? (
            <p className="site-notification-empty" role="status">
              Loading notifications…
            </p>
          ) : notifications.length === 0 ? (
            <p className="site-notification-empty">No notifications yet.</p>
          ) : (
            <ul className="site-notification-list" aria-live="polite">
              {notifications.map((notification) => (
                <li
                  className={`site-notification-item is-${notification.type}`}
                  key={notification.key}
                >
                  <strong>{notificationTitle(notification)}</strong>
                  <p>{notification.message}</p>
                  {notification.charmNames && (
                    <span>{notification.charmNames}</span>
                  )}
                  <time dateTime={notification.createdAt}>
                    {formatNotificationDate(notification.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
