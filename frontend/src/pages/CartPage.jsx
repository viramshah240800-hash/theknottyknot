import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import formatCurrency from "../utils/formatCurrency.js";

export default function CartPage() {
  const {
    items,
    subtotal,
    updateQuantity,
    removeItem,
    syncError,
    retryCartSync,
  } = useCart();
  const hasUnavailableItem = items.some((item) => item.isUnavailable);

  if (items.length === 0) {
    return (
      <main className="cart-page">
        <p className="eyebrow">Your bag</p>
        <h1>Your bag is empty</h1>
        {syncError && (
          <p className="auth-error" role="alert">
            {syncError}{" "}
            <button type="button" onClick={retryCartSync}>Retry</button>
          </p>
        )}
        <p>Find a handmade piece in the shop to get started.</p>
        <Link className="button button-primary" to="/shop">Explore the shop</Link>
      </main>
    );
  }

  return (
    <main className="cart-page">
      <p className="eyebrow">Your bag</p>
      <h1>Review your items</h1>
      {syncError && (
        <p className="auth-error" role="alert">
          {syncError}{" "}
          <button type="button" onClick={retryCartSync}>Retry</button>
        </p>
      )}
      <div className="cart-layout">
        <section className="cart-items" aria-label="Items in your bag">
          {items.map((item) => (
            <article
              className="cart-item"
              key={`${item.productId}-${item.selectedColor}-${item.selectedSize}`}
            >
              {item.image && <img src={item.image} alt="" />}
              <div className="cart-item-details">
                <h2>{item.name}</h2>
                {item.isUnavailable && (
                  <p className="cart-item-unavailable">
                    This item is no longer available in the selected quantity.
                  </p>
                )}
                {item.selectedColor && <p>Colour: {item.selectedColor}</p>}
                {item.selectedSize && <p>Size: {item.selectedSize}</p>}
                <strong>{formatCurrency(item.price)}</strong>
                <div className="cart-quantity" aria-label={`Quantity for ${item.name}`}>
                  <span>Quantity</span>
                  <div>
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      disabled={item.quantity <= 1}
                      onClick={() =>
                        updateQuantity(
                          item.productId,
                          item.selectedColor,
                          item.selectedSize,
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
                          item.productId,
                          item.selectedColor,
                          item.selectedSize,
                          item.quantity + 1,
                        )
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <button
                className="admin-text-button is-danger"
                type="button"
                onClick={() =>
                  removeItem(item.productId, item.selectedColor, item.selectedSize)
                }
              >
                Remove
              </button>
            </article>
          ))}
        </section>
        <aside className="cart-summary">
          <h2>Order summary</h2>
          <p><span>Items subtotal</span><strong>{formatCurrency(subtotal)}</strong></p>
          <p><span>Shipping</span><span>Calculated at checkout</span></p>
          {hasUnavailableItem ? (
            <p className="cart-item-unavailable">
              Remove unavailable items before continuing.
            </p>
          ) : (
            <Link className="button button-primary" to="/checkout">
              Continue to delivery
            </Link>
          )}
          <Link className="cart-continue-shopping" to="/shop">Continue shopping</Link>
        </aside>
      </div>
    </main>
  );
}
