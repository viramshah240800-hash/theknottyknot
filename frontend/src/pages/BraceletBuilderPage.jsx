import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import BraceletDesignPreview from "../components/BraceletDesignPreview.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import formatCurrency from "../utils/formatCurrency.js";
import {
  getBraceletOptions,
  submitBraceletOrder,
} from "../services/bracelets.js";

const fallbackPricing = {
  basePrice: 100,
  includedCharms: 3,
  extraCharmPrice: 20,
  maxCharms: 8,
};
const charmTransferType = "application/x-knotty-knot-charm";
const selectedTransferType = "application/x-knotty-knot-selected-charm";
const braceletDropSlots = Array.from({ length: 12 }, (_value, index) => {
  const angle = ((index * 360) / 12 - 90) * (Math.PI / 180);
  return {
    index,
    x: 50 + 38 * Math.cos(angle),
    y: 50 + 34 * Math.sin(angle),
  };
});

function requestMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function moveItem(items, fromIndex, toIndex) {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }

  const nextItems = [...items];
  const [item] = nextItems.splice(fromIndex, 1);
  nextItems.splice(toIndex, 0, item);
  return nextItems;
}

function findNearestSlot(position) {
  return braceletDropSlots.reduce((nearest, slot) => {
    const distance =
      (slot.x - position.x) ** 2 + (slot.y - position.y) ** 2;
    return distance < nearest.distance ? { slot, distance } : nearest;
  }, { slot: braceletDropSlots[0], distance: Infinity }).slot;
}

function findFirstAvailableSlot(selectedCharms) {
  return braceletDropSlots.find(
    (slot) => !selectedCharms.some((charm) => charm.slot === slot.index),
  )?.index;
}

export default function BraceletBuilderPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [styles, setStyles] = useState([]);
  const [charms, setCharms] = useState([]);
  const [pricing, setPricing] = useState(fallbackPricing);
  const [selectedCharms, setSelectedCharms] = useState([]);
  const [shippingAddress, setShippingAddress] = useState(() => ({
    fullName: user.name || "",
    phone: user.mobile || "",
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
  }));
  const [wristSize, setWristSize] = useState("");
  const [notes, setNotes] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const nextCharmKey = useRef(0);

  useEffect(() => {
    const controller = new AbortController();

    getBraceletOptions(controller.signal)
      .then((options) => {
        setStyles(options.styles);
        setCharms(options.charms);
        setPricing(options.pricing || fallbackPricing);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(
            requestMessage(
              requestError,
              "Bracelet designs could not be loaded. Please try again.",
            ),
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  const selectedStyle = styles[0];
  const requestedStep = Number(searchParams.get("step"));
  const currentStep =
    selectedCharms.length > 0 && [1, 2, 3].includes(requestedStep)
      ? requestedStep
      : 1;
  const selectedCharmItems = useMemo(
    () =>
      selectedCharms
        .map((selectedCharm, index) => {
          const charm = charms.find(
            (availableCharm) => availableCharm._id === selectedCharm.charmId,
          );
          const slot = braceletDropSlots[selectedCharm.slot];
          return charm && slot
            ? { ...charm, ...selectedCharm, ...slot, index }
            : null;
        })
        .filter(Boolean),
    [charms, selectedCharms],
  );

  useEffect(() => {
    if (selectedCharms.length === 0 && searchParams.has("step")) {
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, selectedCharms.length, setSearchParams]);

  const selectedCharmIds = selectedCharms.map((charm) => charm.charmId);
  const extraCharmCount = Math.max(
    0,
    selectedCharms.length - pricing.includedCharms,
  );
  const extraCharmTotal = extraCharmCount * pricing.extraCharmPrice;
  const totalPrice = pricing.basePrice + extraCharmTotal;

  function addCharm(charmId, requestedSlot) {
    setError("");
    setNotice("");

    if (selectedCharms.length >= pricing.maxCharms) {
      setError(`Your bracelet can have up to ${pricing.maxCharms} charms.`);
      return;
    }

    const slotIndex =
      Number.isInteger(requestedSlot)
        ? requestedSlot
        : findFirstAvailableSlot(selectedCharms);

    if (slotIndex === undefined) {
      setError("There are no empty charm spots on the bracelet.");
      return;
    }

    if (selectedCharms.some((charm) => charm.slot === slotIndex)) {
      setError("That spot is already in use. Choose an empty spot.");
      return;
    }

    const newCharm = {
      key: `selected-charm-${nextCharmKey.current++}`,
      charmId,
      slot: slotIndex,
    };
    setSelectedCharms((current) =>
      current.length >= pricing.maxCharms ? current : [...current, newCharm],
    );
  }

  function continueToStep(step) {
    if (step > 1 && selectedCharms.length === 0) {
      setError("Choose at least one charm before continuing.");
      return;
    }

    setError("");
    setNotice("");
    setSearchParams(step === 1 ? {} : { step: String(step) });
  }

  function clearDesign() {
    setSelectedCharms([]);
    setSearchParams({}, { replace: true });
    setError("");
    setNotice("");
  }

  function removeCharm(indexToRemove) {
    setSelectedCharms((current) =>
      current.filter((_charm, index) => index !== indexToRemove),
    );
    if (selectedCharms.length === 1 && currentStep > 1) {
      setSearchParams({}, { replace: true });
    }
    setError("");
    setNotice("");
  }

  function moveCharmToSlot(charmKey, targetSlot) {
    setSelectedCharms((current) => {
      const source = current.find((charm) => charm.key === charmKey);
      if (!source) {
        return current;
      }

      const target = current.find((charm) => charm.slot === targetSlot);
      return current.map((charm) => {
        if (charm.key === charmKey) {
          return { ...charm, slot: targetSlot };
        }
        if (target && charm.key === target.key) {
          return { ...charm, slot: source.slot };
        }
        return charm;
      });
    });
    setError("");
    setNotice("");
  }

  function handleDropOnSlot(event, targetSlot) {
    event.preventDefault();
    event.stopPropagation();
    const selectedKey = event.dataTransfer.getData(selectedTransferType);

    if (selectedKey) {
      moveCharmToSlot(selectedKey, targetSlot);
      return;
    }

    const charmId = event.dataTransfer.getData(charmTransferType);
    if (charmId) {
      addCharm(charmId, targetSlot);
    }
  }

  function handleBraceletDrop(event) {
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const dropPosition = {
      x: ((event.clientX - bounds.left) / bounds.width) * 100,
      y: ((event.clientY - bounds.top) / bounds.height) * 100,
    };
    const nearestSlot = findNearestSlot(dropPosition);
    const selectedKey = event.dataTransfer.getData(selectedTransferType);

    if (selectedKey) {
      moveCharmToSlot(selectedKey, nearestSlot.index);
      return;
    }

    const charmId = event.dataTransfer.getData(charmTransferType);
    if (charmId) {
      addCharm(charmId, nearestSlot.index);
    }
  }

  function handleTrashDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    const selectedKey = event.dataTransfer.getData(selectedTransferType);
    if (!selectedKey) {
      return;
    }

    setSelectedCharms((current) =>
      current.filter((charm) => charm.key !== selectedKey),
    );
    if (selectedCharms.length === 1 && currentStep > 1) {
      setSearchParams({}, { replace: true });
    }
    setError("");
    setNotice("");
  }

  function handleSequenceDrop(event, targetIndex) {
    event.preventDefault();
    event.stopPropagation();
    const selectedKey = event.dataTransfer.getData(selectedTransferType);

    if (selectedKey) {
      setSelectedCharms((current) => {
        const sourceIndex = current.findIndex((charm) => charm.key === selectedKey);
        return moveItem(current, sourceIndex, targetIndex);
      });
      return;
    }

    const charmId = event.dataTransfer.getData(charmTransferType);
    if (charmId) {
      addCharm(charmId);
    }
  }

  async function submitOrder(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!selectedStyle) {
      setError("The reguler bracelet base is unavailable. Please contact the shop.");
      return;
    }

    if (selectedCharms.length === 0) {
      setError("Add at least one charm to your bracelet.");
      return;
    }

    setIsSubmitting(true);

    try {
      const order = await submitBraceletOrder({
        styleId: selectedStyle._id,
        charmIds: selectedCharmIds,
        charmPositions: selectedCharmItems.map(({ x, y }) => ({ x, y })),
        shippingAddress,
        wristSize,
        notes,
      });
      setNotice(
        `Your bracelet request was sent. The total is ${formatCurrency(order.totalPrice)}; an admin will review it.`,
      );
      setSelectedCharms([]);
      setSearchParams({}, { replace: true });
      setWristSize("");
      setNotes("");
    } catch (requestError) {
      setError(
        requestMessage(
          requestError,
          "Your bracelet request could not be sent. Please try again.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <main className="bracelet-builder-page" role="status">
        Loading bracelet designs…
      </main>
    );
  }

  if (error && styles.length === 0 && charms.length === 0) {
    return (
      <main className="bracelet-builder-page">
        <p className="catalog-inline-message" role="alert">{error}</p>
        <Link className="button button-outline" to="/shop">
          Return to the shop
        </Link>
      </main>
    );
  }

  return (
    <main className="bracelet-builder-page">
      <header className="bracelet-builder-heading">
        <p className="eyebrow">A little keepsake, made by you</p>
        <h1>Design your charm bracelet</h1>
        <p>
          Choose the charms you love, make the design your own, then send us a
          request. We’ll confirm everything with you before making it.
        </p>
      </header>

      <ol className="bracelet-builder-steps" aria-label="Design steps">
        {[
          { number: 1, title: "Choose", description: "Pick your charms" },
          { number: 2, title: "Arrange", description: "Make it yours" },
          { number: 3, title: "Request", description: "We’ll get in touch" },
        ].map((step) => (
          <li
            className={[
              currentStep === step.number && "is-current",
              currentStep > step.number && "is-complete",
            ].filter(Boolean).join(" ")}
            key={step.number}
          >
            <button
              type="button"
              aria-current={currentStep === step.number ? "step" : undefined}
              disabled={step.number >= currentStep}
              onClick={() => continueToStep(step.number)}
            >
              <span>{currentStep > step.number ? "✓" : `0${step.number}`}</span>
              <div>
                <strong>{step.title}</strong>
                <small>{step.description}</small>
              </div>
            </button>
          </li>
        ))}
      </ol>

      {error && <p className="catalog-inline-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {!selectedStyle || charms.length === 0 ? (
        <section className="bracelet-empty">
          <span aria-hidden="true">✿</span>
          <h2>{!selectedStyle ? "Bracelet base not configured" : "Charms coming soon"}</h2>
          <p>
            {!selectedStyle
              ? 'The active "reguler" bracelet style is not available. Please contact the shop admin.'
              : "Our charm collection will be available here soon."}
          </p>
          <Link className="button button-outline" to="/shop">
            Browse the shop
          </Link>
        </section>
      ) : currentStep === 1 ? (
        <div className="bracelet-step-select">
          <section className="bracelet-builder-panel bracelet-charms-panel">
              <div className="bracelet-section-heading">
                <span>01</span>
                <div>
                  <h2>Choose your charms</h2>
                  <p>
                    First {pricing.includedCharms} included · then{" "}
                    {formatCurrency(pricing.extraCharmPrice)} each
                  </p>
                </div>
                <span className="bracelet-selected-count">
                  {selectedCharms.length}/{pricing.maxCharms}
                </span>
              </div>
              <div className="bracelet-charm-grid">
                {charms.map((charm) => {
                  const selectedCount = selectedCharms.filter(
                    (selectedCharm) => selectedCharm.charmId === charm._id,
                  ).length;

                  return (
                    <article
                      className={`bracelet-charm-card${selectedCount ? " is-selected" : ""}`}
                      key={charm._id}
                      draggable
                      onDragStart={(event) =>
                        event.dataTransfer.setData(charmTransferType, charm._id)
                      }
                    >
                      <img src={charm.image} alt="" loading="lazy" draggable="false" />
                      <div className="bracelet-charm-card-copy">
                        <h4>{charm.name}</h4>
                        <p>
                          {selectedCharms.length < pricing.includedCharms
                            ? `Included in first ${pricing.includedCharms}`
                            : `+${formatCurrency(pricing.extraCharmPrice)} after first ${pricing.includedCharms}`}
                        </p>
                        <span className="bracelet-charm-selected-label">
                          {selectedCount
                            ? `On your bracelet · ${selectedCount}`
                            : "Ready to add"}
                        </span>
                        <button
                          className="button button-outline"
                          type="button"
                          disabled={selectedCharms.length >= pricing.maxCharms}
                          onClick={() => addCharm(charm._id)}
                        >
                          {selectedCount ? "Add another" : "Add to bracelet"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
          </section>
          <div className="bracelet-step-footer">
            <p>
              {selectedCharms.length
                ? `${selectedCharms.length} charm${selectedCharms.length === 1 ? "" : "s"} selected · estimated ${formatCurrency(totalPrice)}`
                : "Choose at least one charm to continue."}
            </p>
            <button
              className="button button-primary"
              type="button"
              disabled={selectedCharms.length === 0}
              onClick={() => continueToStep(2)}
            >
              Arrange my bracelet <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      ) : (
        <div className={`bracelet-builder-layout bracelet-step-layout is-step-${currentStep}`}>
          <div className="bracelet-builder-main bracelet-builder-main-single">
            {currentStep === 2 ? (
              <section className="bracelet-builder-panel bracelet-preview-panel">
                <div className="bracelet-section-heading">
                  <span>02</span>
                  <div>
                    <h2>Arrange your bracelet</h2>
                    <p>
                      Drag charms between spots to adjust the layout. Use the
                      arrows below to change their order.
                    </p>
                  </div>
                </div>
                <div
                  className="bracelet-preview-frame"
                  role="region"
                  aria-label="Bracelet design preview with fixed charm drop spots"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={handleBraceletDrop}
                >
                  <img
                    className="bracelet-preview-base"
                    src={selectedStyle.image}
                    alt={`${selectedStyle.name} bracelet base`}
                    draggable="false"
                  />
                  {braceletDropSlots.map((slot) => {
                    const charm = selectedCharmItems.find(
                      (selectedCharm) => selectedCharm.slot === slot.index,
                    );

                    return charm ? (
                      <div
                        className="bracelet-preview-charm"
                        key={slot.index}
                        style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                        draggable
                        onDragStart={(event) =>
                          event.dataTransfer.setData(selectedTransferType, charm.key)
                        }
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => handleDropOnSlot(event, slot.index)}
                      >
                        <span className="bracelet-jump-ring" aria-hidden="true" />
                        <img src={charm.image} alt={charm.name} draggable="false" />
                        <button
                          type="button"
                          aria-label={`Remove ${charm.name} from bracelet`}
                          onClick={() => removeCharm(charm.index)}
                        >
                          ×
                        </button>
                      </div>
                    ) : (
                      <button
                        className="bracelet-drop-slot"
                        key={slot.index}
                        type="button"
                        style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                        aria-label={`Empty charm spot ${slot.index + 1}`}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={(event) => handleDropOnSlot(event, slot.index)}
                      />
                    );
                  })}
                </div>
                <div className="bracelet-preview-toolbar">
                  <p className="bracelet-count" aria-live="polite">
                    {selectedCharms.length} of {pricing.maxCharms} charms selected
                  </p>
                  <button
                    className="bracelet-preview-trash"
                    type="button"
                    title="Clear all selected charms, or drop one charm here to remove it"
                    aria-label="Clear all selected charms or drop one here to remove it"
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={handleTrashDrop}
                    onClick={clearDesign}
                    disabled={selectedCharms.length === 0}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
                    </svg>
                    <span>Clear design</span>
                  </button>
                </div>
                <p className="bracelet-sequence-help">
                  Your charm order · use the arrows to rearrange
                </p>
                <ol className="bracelet-sequence" aria-label="Charm order">
                  {selectedCharmItems.map((charm, index) => (
                    <li
                      className="bracelet-sequence-item"
                      key={charm.key}
                      draggable
                      onDragStart={(event) =>
                        event.dataTransfer.setData(selectedTransferType, charm.key)
                      }
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => handleSequenceDrop(event, index)}
                    >
                      <img src={charm.image} alt="" />
                      <span className="bracelet-sequence-name">{charm.name}</span>
                      <span className="bracelet-sequence-controls">
                        <button
                          type="button"
                          aria-label={`Move ${charm.name} earlier`}
                          disabled={index === 0}
                          onClick={() =>
                            setSelectedCharms((current) =>
                              moveItem(current, index, index - 1),
                            )
                          }
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${charm.name} later`}
                          disabled={index === selectedCharmItems.length - 1}
                          onClick={() =>
                            setSelectedCharms((current) =>
                              moveItem(current, index, index + 1),
                            )
                          }
                        >
                          ↓
                        </button>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : (
              <section className="bracelet-builder-panel bracelet-review-panel">
                <div className="bracelet-section-heading">
                  <span>03</span>
                  <div>
                    <h2>Review your design</h2>
                    <p>Make sure your charm choices look just right before sending.</p>
                  </div>
                </div>
                <BraceletDesignPreview
                  braceletStyle={selectedStyle}
                  charms={selectedCharmItems}
                  className="bracelet-review-preview"
                />
                <div className="bracelet-review-caption">
                  <strong>{selectedStyle.name} bracelet</strong>
                  <span>
                    {selectedCharmItems.length} charms · estimated {formatCurrency(totalPrice)}
                  </span>
                </div>
                <h3 className="bracelet-review-charms-title">
                  Charms in your design
                </h3>
                <ol className="bracelet-review-charms" aria-label="Selected charms">
                  {selectedCharmItems.map((charm, index) => (
                    <li key={charm.key}>
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <img src={charm.image} alt="" />
                      <strong>{charm.name}</strong>
                    </li>
                  ))}
                </ol>
                <button
                  className="button button-outline bracelet-review-back"
                  type="button"
                  onClick={() => continueToStep(2)}
                >
                  <span aria-hidden="true">←</span> Edit arrangement
                </button>
              </section>
            )}
          </div>

          <aside className="bracelet-builder-summary">
            <p className="eyebrow">{currentStep === 2 ? "Live estimate" : "Final step"}</p>
            <h2>{currentStep === 2 ? "Your design total" : "Request summary"}</h2>
            <div className="bracelet-price-line">
              <span>Bracelet + first {pricing.includedCharms} charms</span>
              <strong>{formatCurrency(pricing.basePrice)}</strong>
            </div>
            <div className="bracelet-price-line">
              <span>{extraCharmCount} additional charms</span>
              <strong>{formatCurrency(extraCharmTotal)}</strong>
            </div>
            <div className="bracelet-price-total">
              <span>Estimated total</span>
              <strong>{formatCurrency(totalPrice)}</strong>
            </div>
            <p className="bracelet-summary-note">
              This is a request, not a payment. We’ll review your design and
              contact you to confirm the details.
            </p>
            {currentStep === 2 ? (
              <div className="bracelet-step-summary-actions">
                <button
                  className="button button-outline"
                  type="button"
                  onClick={() => continueToStep(1)}
                >
                  <span aria-hidden="true">←</span> Choose more charms
                </button>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => continueToStep(3)}
                >
                  Review request <span aria-hidden="true">→</span>
                </button>
              </div>
            ) : (
              <form className="bracelet-order-form" onSubmit={submitOrder}>
                <fieldset className="bracelet-shipping-fields">
                  <legend>Shipping address</legend>
                  <p>
                    Add where you’d like your bracelet delivered. We’ll confirm
                    shipping with you before making the order.
                  </p>
                  <label htmlFor="bracelet-shipping-name">Recipient name</label>
                  <input
                    id="bracelet-shipping-name"
                    autoComplete="name"
                    maxLength={100}
                    required
                    value={shippingAddress.fullName}
                    onChange={(event) =>
                      setShippingAddress((current) => ({
                        ...current,
                        fullName: event.target.value,
                      }))
                    }
                  />
                  <label htmlFor="bracelet-shipping-phone">Phone number</label>
                  <input
                    id="bracelet-shipping-phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={20}
                    required
                    value={shippingAddress.phone}
                    onChange={(event) =>
                      setShippingAddress((current) => ({
                        ...current,
                        phone: event.target.value,
                      }))
                    }
                  />
                  <label htmlFor="bracelet-shipping-street">Street address</label>
                  <input
                    id="bracelet-shipping-street"
                    autoComplete="street-address"
                    maxLength={200}
                    required
                    value={shippingAddress.street}
                    onChange={(event) =>
                      setShippingAddress((current) => ({
                        ...current,
                        street: event.target.value,
                      }))
                    }
                  />
                  <div className="bracelet-address-grid">
                    <div>
                      <label htmlFor="bracelet-shipping-city">City</label>
                      <input
                        id="bracelet-shipping-city"
                        autoComplete="address-level2"
                        maxLength={100}
                        required
                        value={shippingAddress.city}
                        onChange={(event) =>
                          setShippingAddress((current) => ({
                            ...current,
                            city: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label htmlFor="bracelet-shipping-state">State / region</label>
                      <input
                        id="bracelet-shipping-state"
                        autoComplete="address-level1"
                        maxLength={100}
                        required
                        value={shippingAddress.state}
                        onChange={(event) =>
                          setShippingAddress((current) => ({
                            ...current,
                            state: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label htmlFor="bracelet-shipping-postal">Postal code</label>
                      <input
                        id="bracelet-shipping-postal"
                        autoComplete="postal-code"
                        maxLength={20}
                        required
                        value={shippingAddress.postalCode}
                        onChange={(event) =>
                          setShippingAddress((current) => ({
                            ...current,
                            postalCode: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label htmlFor="bracelet-shipping-country">Country</label>
                      <input
                        id="bracelet-shipping-country"
                        autoComplete="country-name"
                        maxLength={100}
                        required
                        value={shippingAddress.country}
                        onChange={(event) =>
                          setShippingAddress((current) => ({
                            ...current,
                            country: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </fieldset>
                <label htmlFor="bracelet-wrist-size">Wrist size (optional)</label>
                <input
                  id="bracelet-wrist-size"
                  maxLength={100}
                  placeholder="e.g. 16 cm, or leave blank"
                  value={wristSize}
                  onChange={(event) => setWristSize(event.target.value)}
                />
                <label htmlFor="bracelet-notes">Notes for the maker (optional)</label>
                <textarea
                  id="bracelet-notes"
                  maxLength={500}
                  rows={3}
                  placeholder="Any special requests?"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
                <button
                  className="button button-primary bracelet-submit"
                  type="submit"
                  disabled={isSubmitting || !selectedStyle || selectedCharms.length === 0}
                >
                  {isSubmitting ? "Sending request…" : "Send my design request"}
                </button>
              </form>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}
