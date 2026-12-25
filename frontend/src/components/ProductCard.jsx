import { useState } from "react";
import { Link } from "react-router-dom";
import formatCurrency from "../utils/formatCurrency.js";

export default function ProductCard({ product }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = product.images?.[0];
  const hasDiscount = product.discountPrice != null;

  return (
    <article className="product-card">
      <Link
        className="product-card-image"
        to={`/products/${product._id}`}
        aria-label={`View ${product.name}`}
      >
        {image && !imageFailed ? (
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="product-image-placeholder" aria-hidden="true">
            <span>✿</span>
            <span>Handmade with love</span>
          </span>
        )}
        {product.availability === "made_to_order" && (
          <span className="product-card-badge">Made to order</span>
        )}
        {product.availability === "out_of_stock" && (
          <span className="product-card-badge">Currently unavailable</span>
        )}
      </Link>
      <div className="product-card-info">
        {product.category?.name && (
          <p className="product-card-category">{product.category.name}</p>
        )}
        <h3>
          <Link to={`/products/${product._id}`}>{product.name}</Link>
        </h3>
        <div className="product-card-price">
          <span>{formatCurrency(hasDiscount ? product.discountPrice : product.price)}</span>
          {hasDiscount && (
            <del aria-label={`Regular price ${formatCurrency(product.price)}`}>
              {formatCurrency(product.price)}
            </del>
          )}
        </div>
      </div>
    </article>
  );
}
