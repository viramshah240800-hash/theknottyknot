import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";
import formatCurrency from "../utils/formatCurrency.js";
import { SHIPPING_COST } from "../utils/orderPricing.js";

export default function CartPage() {
  const { user } = useAuth();
  const {
    items,
    itemCount,
    subtotal,
    isReady,
    updateQuantity,
    removeItem,
    syncError,
    retryCartSync,
  } = useCart();
  const hasUnavailableItem = items.some((item) => item.isUnavailable);

  if (!isReady) {
    return (
      <main className="cart-page">
        <header className="cart-heading">
          <p className="eyebrow">A little something lovely</p>
          <h1>Your bag</h1>
        </header>
        {syncError ? (
          <div className="cart-status-message auth-error" role="alert">
            <p>{syncError}</p>
            <button type="button" onClick={retryCartSync}>Retry</button>
          </div>
        ) : (
          <div className="cart-loading-state" role="status">
            <span className="cart-loading-mark" aria-hidden="true">✿</span>
            <p>Gathering your handmade favourites…</p>
          </div>
        )}
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="cart-page">
        <header className="cart-heading">
          <p className="eyebrow">A little something lovely</p>
          <h1>Your bag</h1>
          <p>Make room for something made with love.</p>
        </header>
        {syncError && (
          <div className="cart-status-message auth-error" role="alert">
            <p>{syncError}</p>
            <button type="button" onClick={retryCartSync}>Retry</button>
          </div>
        )}
        <section className="cart-empty-state">
          <span className="cart-empty-mark" aria-hidden="true">✿</span>
          <h2>Your bag is waiting for a favourite.</h2>
          <p>Find a handmade piece in the shop to get started.</p>
          <Link className="button button-primary" to="/shop">Explore the shop</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <header className="cart-heading">
        <p className="eyebrow">A little something lovely</p>
        <h1>Your bag</h1>
        <p>
          {itemCount} {itemCount === 1 ? "handmade treasure" : "handmade treasures"},
          chosen just for you.
        </p>
      </header>
      {syncError && (
        <div className="cart-status-message auth-error" role="alert">
          <p>{syncError}</p>
          <button type="button" onClick={retryCartSync}>Retry</button>
        </div>
      )}
      <div className="cart-layout">
        <section className="cart-items" aria-label="Items in your bag">
          <div className="cart-items-heading">
            <h2>Your picks</h2>
            <span>{items.length} {items.length === 1 ? "item" : "items"}</span>
          </div>
          {items.map((item) => (
            <article
              className="cart-item"
              key={item.kind === "bracelet"
                ? `bracelet-${item.braceletId}`
                : `${item.productId}-${item.selectedColor}-${item.selectedSize}`}
            >
              {item.image ? (
                <img src={item.image} alt="" />
              ) : (
                <div className="cart-item-image-placeholder" aria-hidden="true">✿</div>
              )}
              <div className="cart-item-details">
                <h2>{item.name}</h2>
                {item.isUnavailable && (
                  <p className="cart-item-unavailable">
                    This item is no longer available in the selected quantity.
                  </p>
                )}
                {item.selectedColor && <p>Colour: {item.selectedColor}</p>}
                {item.selectedSize && <p>Size: {item.selectedSize}</p>}
                {item.bracelet?.charmNames?.length > 0 && (
                  <p>Charms: {item.bracelet.charmNames.join(", ")}</p>
                )}
                {item.bracelet?.wristSize && (
                  <p>Wrist size: {item.bracelet.wristSize}</p>
                )}
                <div className="cart-item-controls">
                  <div className="cart-quantity" aria-label={`Quantity for ${item.name}`}>
                    <span>Qty</span>
                    <div>
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        disabled={item.quantity <= 1}
                        onClick={() =>
                          updateQuantity(
                            item,
                            item.quantity - 1,
                          )
                        }
                      >
                        −
                      </button>
                      <output aria-live="polite">{item.quantity}</output>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        disabled={item.quantity >= 20}
                        onClick={() =>
                          updateQuantity(
                            item,
                            item.quantity + 1,
                          )
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <button
                    className="cart-remove-button"
                    type="button"
                    aria-label={`Remove ${item.name} from your bag`}
                    onClick={() => removeItem(item)}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <strong className="cart-item-total">
                {formatCurrency(item.price * item.quantity)}
              </strong>
            </article>
          ))}
        </section>
        <aside className="cart-summary">
          <p className="eyebrow">Almost yours</p>
          <h2>Order summary</h2>
          <div className="cart-summary-line">
            <span>Subtotal</span>
            <strong>{formatCurrency(subtotal)}</strong>
          </div>
          <div className="cart-summary-line">
            <span>Shipping</span>
            <strong>{formatCurrency(SHIPPING_COST)}</strong>
          </div>
          <div className="cart-summary-total">
            <span>Total</span>
            <strong>{formatCurrency(subtotal + SHIPPING_COST)}</strong>
          </div>
          <p className="cart-summary-note">
            Flat shipping charge of {formatCurrency(SHIPPING_COST)} per order.
          </p>
          {hasUnavailableItem ? (
            <p className="cart-item-unavailable">
              Remove unavailable items before continuing.
            </p>
          ) : (
            <Link className="button button-primary" to="/checkout">
              {user ? "Continue to delivery" : "Sign in to continue"}
            </Link>
          )}
          <Link className="cart-continue-shopping" to="/shop">Continue shopping</Link>
          <p className="cart-summary-promise">
            <span aria-hidden="true">✿</span>
            Handmade with care, packed with love.
          </p>
        </aside>
      </div>
    </main>
  );
}
