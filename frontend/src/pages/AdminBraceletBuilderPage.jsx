import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BraceletDesignPreview from "../components/BraceletDesignPreview.jsx";
import formatCurrency from "../utils/formatCurrency.js";
import {
  deleteAdminCharm,
  getAdminBraceletOrders,
  getAdminCharms,
  saveAdminBraceletOrder,
  saveAdminCharm,
  uploadAdminBraceletImage,
} from "../services/adminBracelets.js";

const emptyCharm = {
  name: "",
  description: "",
  image: "",
  isActive: true,
};

function requestMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function orderCustomer(order) {
  return order.user?.name || order.user?.email || "Customer account unavailable";
}

function orderDate(value) {
  return value ? new Date(value).toLocaleDateString() : "Date unavailable";
}

export default function AdminBraceletBuilderPage() {
  const [charms, setCharms] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeView, setActiveView] = useState("charms");
  const [charmForm, setCharmForm] = useState(emptyCharm);
  const [charmFile, setCharmFile] = useState(null);
  const [editingCharmId, setEditingCharmId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingCharm, setIsSavingCharm] = useState(false);
  const [savingOrderId, setSavingOrderId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async (signal) => {
    setError("");

    try {
      const [nextCharms, nextOrders] = await Promise.all([
        getAdminCharms(signal),
        getAdminBraceletOrders(signal),
      ]);
      setCharms(nextCharms);
      setOrders(nextOrders);
    } catch (requestError) {
      if (!signal?.aborted) {
        setError(
          requestMessage(
            requestError,
            "Bracelet data could not be loaded. Check your connection and try again.",
          ),
        );
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  function updateForm(event) {
    const { name, value, type, checked } = event.target;
    setCharmForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function selectImage(event) {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    setCharmFile(file);
    setError("");
  }

  function editCharm(charm) {
    setActiveView("charms");
    setEditingCharmId(charm._id);
    setCharmForm({
      name: charm.name,
      description: charm.description || "",
      image: charm.image,
      isActive: charm.isActive,
    });
    setCharmFile(null);
    setError("");
    setNotice("");
  }

  function resetCharmForm() {
    setEditingCharmId("");
    setCharmForm(emptyCharm);
    setCharmFile(null);
  }

  async function submitCharm(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!charmForm.image && !charmFile) {
      setError("Choose an image for this charm.");
      return;
    }

    setIsSavingCharm(true);

    try {
      let image = charmForm.image;
      if (charmFile) {
        image = await uploadAdminBraceletImage(charmFile);
        setCharmForm((current) => ({ ...current, image }));
        setCharmFile(null);
      }

      await saveAdminCharm(editingCharmId, { ...charmForm, image });
      resetCharmForm();
      setNotice(editingCharmId ? "Charm updated." : "Charm added.");
      await loadData();
    } catch (requestError) {
      setError(requestMessage(requestError, "The charm could not be saved."));
    } finally {
      setIsSavingCharm(false);
    }
  }

  async function removeCharm(charm) {
    if (
      !window.confirm(
        `Delete "${charm.name}"? Existing bracelet requests will keep their saved design.`,
      )
    ) {
      return;
    }

    setError("");
    setNotice("");
    try {
      await deleteAdminCharm(charm._id);
      setCharms((current) =>
        current.filter((currentCharm) => currentCharm._id !== charm._id),
      );
      if (editingCharmId === charm._id) {
        resetCharmForm();
      }
      setNotice("Charm deleted.");
    } catch (requestError) {
      setError(requestMessage(requestError, "The charm could not be deleted."));
    }
  }

  function updateOrder(orderId, field, value) {
    setOrders((current) =>
      current.map((order) =>
        order._id === orderId ? { ...order, [field]: value } : order,
      ),
    );
  }

  async function submitOrderUpdate(event, order) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSavingOrderId(order._id);

    try {
      const updatedOrder = await saveAdminBraceletOrder(order._id, {
        status: order.status,
        adminResponse: order.adminResponse || "",
      });
      setOrders((current) =>
        current.map((currentOrder) =>
          currentOrder._id === updatedOrder._id ? updatedOrder : currentOrder,
        ),
      );
      setNotice("Bracelet request updated.");
    } catch (requestError) {
      setError(
        requestMessage(requestError, "The bracelet request could not be updated."),
      );
    } finally {
      setSavingOrderId("");
    }
  }

  const pendingRequestCount = orders.filter(
    (order) => order.status === "pending",
  ).length;

  return (
    <main className="admin-page admin-bracelet-page">
      <header className="admin-bracelet-heading">
        <div>
          <p className="eyebrow">Admin tools</p>
          <h1>Bracelet charms &amp; requests</h1>
          <p>Manage the charm catalog and handle customer bracelet requests.</p>
        </div>
        <Link className="button button-outline" to="/admin">
          Back to dashboard
        </Link>
      </header>

      {error && <p className="catalog-inline-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {isLoading ? (
        <p className="catalog-loading" role="status">Loading bracelet data…</p>
      ) : (
        <>
          <nav
            className="admin-bracelet-switcher"
            aria-label="Bracelet management sections"
          >
            <button
              className={activeView === "charms" ? "is-active" : ""}
              type="button"
              aria-pressed={activeView === "charms"}
              onClick={() => setActiveView("charms")}
            >
              <span>
                <strong>Charm catalog</strong>
                <small>Add, edit, and control customer-visible charms</small>
              </span>
              <b>{charms.length}</b>
            </button>
            <button
              className={activeView === "requests" ? "is-active" : ""}
              type="button"
              aria-pressed={activeView === "requests"}
              onClick={() => setActiveView("requests")}
            >
              <span>
                <strong>Bracelet requests</strong>
                <small>Review designs submitted by customers</small>
              </span>
              <b>{pendingRequestCount} pending</b>
            </button>
          </nav>

          {activeView === "charms" ? (
          <section
            className="admin-bracelet-panel admin-bracelet-charm-admin"
            aria-label="Charm management"
          >
            <div className="admin-bracelet-panel-heading">
              <div>
                <p className="eyebrow">Charm catalog</p>
                <h2>{editingCharmId ? "Edit charm" : "Add a charm"}</h2>
                <p className="admin-bracelet-section-description">
                  These are the charms customers can choose for their bracelets.
                </p>
              </div>
              {editingCharmId && (
                <button className="admin-text-button" type="button" onClick={resetCharmForm}>
                  Cancel edit
                </button>
              )}
            </div>
            <form className="admin-bracelet-form" onSubmit={submitCharm}>
              <label htmlFor="bracelet-charm-name">Charm name</label>
              <input
                id="bracelet-charm-name"
                name="name"
                maxLength={100}
                required
                value={charmForm.name}
                onChange={updateForm}
              />
              <label htmlFor="bracelet-charm-description">Description</label>
              <textarea
                id="bracelet-charm-description"
                name="description"
                maxLength={500}
                rows={2}
                value={charmForm.description}
                onChange={updateForm}
              />
              <label htmlFor="bracelet-charm-image">Charm image</label>
              <input
                id="bracelet-charm-image"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={selectImage}
              />
              <p className="admin-bracelet-image-note">
                For the cleanest bracelet preview, use one close-up charm on a
                transparent background (PNG or WebP).
              </p>
              {charmFile && <p className="admin-file-name">{charmFile.name}</p>}
              {charmForm.image && !charmFile && (
                <img
                  className="admin-bracelet-preview"
                  src={charmForm.image}
                  alt="Current charm"
                />
              )}
              <label className="admin-bracelet-checkbox">
                <input
                  name="isActive"
                  type="checkbox"
                  checked={charmForm.isActive}
                  onChange={updateForm}
                />
                Available to customers
              </label>
              <button
                className="button button-primary"
                type="submit"
                disabled={isSavingCharm}
              >
                {isSavingCharm ? "Saving…" : editingCharmId ? "Save charm" : "Add charm"}
              </button>
            </form>

            <div className="admin-bracelet-catalog-heading">
              <h3>Available charm designs</h3>
              <span>{charms.length} total</span>
            </div>
            <ul className="admin-bracelet-charm-grid">
              {charms.map((charm) => (
                <li key={charm._id}>
                  <details className="admin-bracelet-charm-card">
                    <summary>
                      <div className="admin-bracelet-charm-image">
                        <img src={charm.image} alt="" />
                      </div>
                      <div className="admin-bracelet-charm-card-info">
                        <strong>{charm.name}</strong>
                        <span
                          className={`admin-bracelet-charm-status${charm.isActive ? " is-active" : ""}`}
                        >
                          {charm.isActive ? "Visible to customers" : "Hidden"}
                        </span>
                      </div>
                      <span
                        className="admin-bracelet-accordion-icon"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="admin-bracelet-charm-card-content">
                      <p>
                        {charm.description || "No description has been added."}
                      </p>
                      <div className="admin-bracelet-charm-card-actions">
                        <button
                          className="admin-text-button"
                          type="button"
                          onClick={() => editCharm(charm)}
                        >
                          Edit charm
                        </button>
                        <button
                          className="admin-text-button admin-delete-button"
                          type="button"
                          onClick={() => removeCharm(charm)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </details>
                </li>
              ))}
              {charms.length === 0 && (
                <li className="admin-bracelet-empty">
                  No charms yet. Add a charm above to begin your catalog.
                </li>
              )}
            </ul>
          </section>
          ) : (
          <section className="admin-bracelet-orders">
            <div className="admin-bracelet-panel-heading">
              <div>
                <p className="eyebrow">Customer requests</p>
                <h2>Submitted bracelet designs</h2>
                <p className="admin-bracelet-section-description">
                  Review each customer’s charm sequence, then update its status or reply.
                </p>
              </div>
              <span className="admin-bracelet-order-count">
                {pendingRequestCount} pending · latest {orders.length} of 100
              </span>
            </div>
            {orders.length === 0 ? (
              <p className="admin-bracelet-empty">No bracelet requests yet.</p>
            ) : (
              <div className="admin-bracelet-order-list">
                {orders.map((order) => (
                  <details className="admin-bracelet-order" key={order._id}>
                    <summary className="admin-bracelet-order-summary">
                      <div>
                        <span className="admin-bracelet-order-number">
                          Request #{order._id.toString().slice(-6)}
                        </span>
                        <h3>{order.braceletStyle.name}</h3>
                        <p>{orderCustomer(order)} · {orderDate(order.createdAt)}</p>
                      </div>
                      <div className="admin-bracelet-order-meta">
                        <span className={`admin-bracelet-status is-${order.status}`}>
                          {order.status.replaceAll("_", " ")}
                        </span>
                        <strong>{formatCurrency(order.totalPrice)}</strong>
                        <span className="admin-bracelet-expand-hint">
                          View request
                        </span>
                      </div>
                    </summary>
                    <div className="admin-bracelet-order-content">
                      <div className="admin-bracelet-order-design">
                        <BraceletDesignPreview
                          braceletStyle={order.braceletStyle}
                          charms={order.charms}
                          className="admin-order-bracelet-preview"
                        />
                        <div className="admin-bracelet-order-details">
                          <h4>Requested charm sequence</h4>
                          <ol>
                            {order.charms.map((charm) => (
                              <li key={`${charm.id}-${charm.position}`}>
                                <span>{charm.position + 1}. {charm.name}</span>
                                <span>
                                  {charm.price === 0
                                    ? "Included"
                                    : `+${formatCurrency(charm.price)}`}
                                </span>
                              </li>
                            ))}
                          </ol>
                          {order.wristSize && <p><strong>Wrist size:</strong> {order.wristSize}</p>}
                          {order.notes && <p><strong>Customer notes:</strong> {order.notes}</p>}
                          {order.shippingAddress && (
                            <p>
                              <strong>Ship to:</strong>{" "}
                              {order.shippingAddress.fullName} ·{" "}
                              {order.shippingAddress.street},{" "}
                              {order.shippingAddress.city},{" "}
                              {order.shippingAddress.state}{" "}
                              {order.shippingAddress.postalCode},{" "}
                              {order.shippingAddress.country} ·{" "}
                              {order.shippingAddress.phone}
                            </p>
                          )}
                        </div>
                      </div>
                      <form
                        className="admin-bracelet-order-form"
                        onSubmit={(event) => submitOrderUpdate(event, order)}
                      >
                        <label htmlFor={`bracelet-status-${order._id}`}>Request status</label>
                        <select
                          id={`bracelet-status-${order._id}`}
                          value={order.status}
                          onChange={(event) => updateOrder(order._id, "status", event.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        <label htmlFor={`bracelet-response-${order._id}`}>Reply to customer (optional)</label>
                        <textarea
                          id={`bracelet-response-${order._id}`}
                          maxLength={1000}
                          rows={2}
                          value={order.adminResponse || ""}
                          onChange={(event) => updateOrder(order._id, "adminResponse", event.target.value)}
                        />
                        <button
                          className="button button-primary"
                          type="submit"
                          disabled={savingOrderId === order._id}
                        >
                          {savingOrderId === order._id ? "Saving…" : "Save request"}
                        </button>
                      </form>
                    </div>
                  </details>
                ))}
              </div>
            )}
          </section>
          )}
        </>
      )}
    </main>
  );
}
