import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ProductGrid from "../components/ProductGrid.jsx";
import { getCategories, getProducts } from "../services/catalog.js";

const pageSize = 12;

export default function ShopPage() {
  const [searchParams] = useSearchParams();
  const categoryParam = searchParams.get("category") || "";
  const [categories, setCategories] = useState([]);
  const [categoriesError, setCategoriesError] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setCategory(categoryParam);
    setPage(1);
  }, [categoryParam]);

  useEffect(() => {
    const controller = new AbortController();

    getCategories(controller.signal)
      .then(setCategories)
      .catch(() => {
        if (!controller.signal.aborted) {
          setCategoriesError(
            "Categories could not be loaded. The product list may still be available.",
          );
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    setIsLoading(true);
    setError("");

    getProducts(
      { search, category, sort, page, limit: pageSize },
      controller.signal,
    )
      .then((result) => {
        setProducts(result.products);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(
            requestError.response?.data?.message ||
              "Could not load products. Check that the backend and MongoDB are connected.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [search, category, sort, page]);

  function submitSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  }

  function changeCategory(event) {
    setCategory(event.target.value);
    setPage(1);
  }

  function changeSort(event) {
    setSort(event.target.value);
    setPage(1);
  }

  return (
    <main className="catalog-page">
      <header className="catalog-heading">
        <p className="eyebrow">The handmade collection</p>
        <h1>Find your little favourite.</h1>
        <p>Thoughtful crochet pieces, made one stitch at a time.</p>
      </header>

      <section className="catalog-controls" aria-label="Filter products">
        <form className="catalog-search" onSubmit={submitSearch} role="search">
          <label className="sr-only" htmlFor="product-search">
            Search products
          </label>
          <input
            id="product-search"
            type="search"
            value={searchDraft}
            maxLength={100}
            placeholder="Search the collection"
            onChange={(event) => setSearchDraft(event.target.value)}
          />
          <button className="button button-primary" type="submit">
            Search
          </button>
        </form>

        <div className="catalog-filter-group">
          <label htmlFor="product-category">Category</label>
          <select
            id="product-category"
            value={category}
            onChange={changeCategory}
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item._id} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="catalog-filter-group">
          <label htmlFor="product-sort">Sort by</label>
          <select id="product-sort" value={sort} onChange={changeSort}>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
        </div>
      </section>

      {categoriesError && (
        <p className="catalog-inline-message" role="status">
          {categoriesError}
        </p>
      )}

      {error ? (
        <section className="catalog-message catalog-error" role="alert">
          <h2>We couldn’t load the collection.</h2>
          <p>{error}</p>
          <Link className="button button-outline" to="/">
            Return home <span aria-hidden="true">→</span>
          </Link>
        </section>
      ) : isLoading ? (
        <p className="catalog-loading" role="status">
          Loading the collection…
        </p>
      ) : products.length === 0 ? (
        <section className="catalog-message">
          <div className="empty-flower" aria-hidden="true">✿</div>
          <h2>No products found</h2>
          <p>Try a different search or category.</p>
        </section>
      ) : (
        <>
          <p className="catalog-result-count" aria-live="polite">
            {pagination.total} {pagination.total === 1 ? "piece" : "pieces"}
          </p>
          <ProductGrid products={products} />
          {pagination.pages > 1 && (
            <nav className="catalog-pagination" aria-label="Product pages">
              <button
                className="button button-outline"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </button>
              <span>
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                className="button button-outline"
                type="button"
                disabled={page >= pagination.pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
