import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { getProductById } from "../services/catalog.js";
import formatCurrency from "../utils/formatCurrency.js";

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem, isReady: isCartReady } = useCart();
  const [product, setProduct] = useState(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [selectedColor, setSelectedColor] = useState("");
  const [addedToCart, setAddedToCart] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    setIsLoading(true);
    setError("");
    setSelectedImage(0);
    setImageFailed(false);
    setSelectedColor("");
    setAddedToCart(false);

    getProductById(id, controller.signal)
      .then((nextProduct) => {
        setProduct(nextProduct);
        setSelectedColor(nextProduct.availableColors?.[0] || "");
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(
            requestError.response?.status === 404
              ? "This product could not be found."
              : requestError.response?.data?.message ||
                  "Could not load this product. Check the backend and database connection.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [id]);

  if (isLoading) {
    return (
      <main className="catalog-message product-detail-status" role="status">
        Loading product details…
      </main>
    );
  }

  if (error || !product) {
    return (
      <main className="catalog-message product-detail-status" role="alert">
        <h1>{error || "Product not found."}</h1>
        <Link className="button button-outline" to="/shop">
          Back to the shop <span aria-hidden="true">→</span>
        </Link>
      </main>
    );
  }

  const images = product.images || [];
  const selectedPrice = product.discountPrice ?? product.price;
  const hasDiscount = product.discountPrice != null;

  return (
    <main className="product-detail-page">
      <p className="product-breadcrumb">
        <Link to="/">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to="/shop">Shop</Link>
        {product.category?.name && (
          <>
            <span aria-hidden="true">/</span>
            <span>{product.category.name}</span>
          </>
        )}
      </p>

      <div className="product-detail-layout">
        <section className="product-gallery" aria-label="Product photos">
          <div className="product-gallery-heading">
            <h2>Product photos</h2>
            <span>
              {images.length} {images.length === 1 ? "photo" : "photos"}
            </span>
          </div>
          <div className="product-detail-image">
            {images[selectedImage] && !imageFailed ? (
              <img
                src={images[selectedImage]}
                alt={`${product.name} — photo ${selectedImage + 1}`}
                onError={() => setImageFailed(true)}
              />
            ) : (
              <div className="product-image-placeholder">
                <span aria-hidden="true">✿</span>
                <span>Product image coming soon</span>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="product-thumbnails" aria-label="Choose a product photo">
              {images.map((image, index) => (
                <button
                  className={index === selectedImage ? "is-selected" : ""}
                  key={`${image}-${index}`}
                  type="button"
                  aria-label={`Show product photo ${index + 1} of ${images.length}`}
                  aria-pressed={index === selectedImage}
                  onClick={() => {
                    setSelectedImage(index);
                    setImageFailed(false);
                  }}
                >
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="product-detail-info">
          {product.category?.name && (
            <p className="eyebrow">{product.category.name}</p>
          )}
          <h1>{product.name}</h1>
          <div className="product-detail-price">
            <span>{formatCurrency(selectedPrice)}</span>
            {hasDiscount && <del>{formatCurrency(product.price)}</del>}
          </div>
          {product.ratingCount > 0 && (
            <p className="product-rating">
              <span aria-label={`${product.averageRating} out of 5 stars`}>
                ★ {product.averageRating.toFixed(1)}
              </span>
              <span>({product.ratingCount} reviews)</span>
            </p>
          )}
          <p className="product-detail-description">{product.description}</p>

          {product.availableColors?.length > 0 && (
            <div className="product-option">
              <h2>Available colours</h2>
              <ul className="product-color-options">
                {product.availableColors.map((color) => (
                  <li key={color}>
                    <button
                      className={selectedColor === color ? "is-selected" : ""}
                      type="button"
                      aria-pressed={selectedColor === color}
                      onClick={() => setSelectedColor(color)}
                    >
                      {color}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product.size && (
            <div className="product-option">
              <h2>Size</h2>
              <p>{product.size}</p>
            </div>
          )}

          <p className="product-availability">
            {product.availability === "made_to_order"
              ? "Made to order"
              : product.availability !== "out_of_stock" && product.stock > 0
                ? `${product.stock} available`
                : "Currently unavailable"}
          </p>
          <button
            className="button button-primary"
            type="button"
            disabled={
              !isCartReady ||
              product.availability === "out_of_stock" ||
              (product.availability !== "made_to_order" && product.stock < 1)
            }
            onClick={() => {
              addItem(product, selectedColor, product.size || "");
              setAddedToCart(true);
            }}
          >
            {isCartReady ? "Add to bag" : "Loading your bag…"}
          </button>
          {addedToCart && (
            <p className="product-detail-note" role="status">
              Added to your bag.{" "}
              <button type="button" onClick={() => navigate("/cart")}>
                View bag
              </button>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
