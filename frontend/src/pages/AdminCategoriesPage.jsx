import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  deleteAdminCategory,
  getAdminCategories,
  saveAdminCategory,
} from "../services/admin.js";

const emptyCategory = {
  name: "",
  slug: "",
  description: "",
  isActive: true,
};

function requestMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = useCallback(async (signal) => {
    setError("");

    try {
      setCategories(await getAdminCategories(signal));
    } catch (requestError) {
      if (!signal?.aborted) {
        setError(
          requestMessage(
            requestError,
            "Categories could not be loaded. Check your connection and try again.",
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
    loadCategories(controller.signal);
    return () => controller.abort();
  }, [loadCategories]);

  function updateCategoryField(event) {
    const { name, value, type, checked } = event.target;
    setCategoryForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function resetCategoryForm() {
    setCategoryForm(emptyCategory);
    setEditingCategoryId("");
  }

  function startCategoryEdit(category) {
    setEditingCategoryId(category._id);
    setCategoryForm({
      name: category.name,
      slug: category.slug,
      description: category.description || "",
      isActive: category.isActive,
    });
    setNotice("");
    setError("");
    document.getElementById("admin-category-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function submitCategory(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSaving(true);

    try {
      await saveAdminCategory(editingCategoryId, categoryForm);
      const wasEditing = Boolean(editingCategoryId);
      resetCategoryForm();
      setNotice(wasEditing ? "Category updated." : "Category added.");
      await loadCategories();
    } catch (requestError) {
      setError(requestMessage(requestError, "The category could not be saved."));
    } finally {
      setIsSaving(false);
    }
  }

  async function removeCategory(category) {
    if (!window.confirm(`Delete the "${category.name}" category?`)) {
      return;
    }

    setError("");
    setNotice("");
    try {
      await deleteAdminCategory(category._id);
      setNotice("Category deleted.");
      await loadCategories();
    } catch (requestError) {
      setError(
        requestMessage(
          requestError,
          "The category could not be deleted. Products may still be using it.",
        ),
      );
    }
  }

  const activeCount = categories.filter((category) => category.isActive).length;
  const hiddenCount = categories.length - activeCount;

  return (
    <main className="admin-page admin-category-page">
      <header className="admin-heading">
        <div>
          <p className="eyebrow">The Knotty Knot · Shop management</p>
          <h1>Categories</h1>
          <p>Create and organise the collections shown in your shop.</p>
        </div>
        <div className="admin-heading-actions">
          <Link className="button button-outline" to="/admin">
            Manage products
          </Link>
          <Link className="button button-primary" to="/admin/bracelets">
            Bracelet builder
          </Link>
        </div>
      </header>

      {error && (
        <p className="auth-error admin-message" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-notice" role="status">
          {notice}
        </p>
      )}

      <section className="admin-category-stats" aria-label="Category overview">
        <article>
          <span>Total categories</span>
          <strong>{categories.length}</strong>
        </article>
        <article>
          <span>Visible in shop</span>
          <strong>{activeCount}</strong>
        </article>
        <article>
          <span>Hidden</span>
          <strong>{hiddenCount}</strong>
        </article>
      </section>

      {isLoading ? (
        <p className="catalog-loading" role="status">
          Loading categories…
        </p>
      ) : (
        <div className="admin-category-layout">
          <section className="admin-panel" id="admin-category-form">
            <div className="admin-panel-heading">
              <div>
                <p className="auth-kicker">Category details</p>
                <h2>{editingCategoryId ? "Edit category" : "Add a category"}</h2>
              </div>
              {editingCategoryId && (
                <button
                  className="admin-text-button"
                  type="button"
                  onClick={resetCategoryForm}
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form className="admin-form" onSubmit={submitCategory}>
              <label htmlFor="admin-category-name">Category name</label>
              <input
                id="admin-category-name"
                name="name"
                value={categoryForm.name}
                maxLength={80}
                required
                onChange={updateCategoryField}
              />

              <label htmlFor="admin-category-slug">URL slug</label>
              <input
                id="admin-category-slug"
                name="slug"
                value={categoryForm.slug}
                maxLength={80}
                placeholder="crochet-flowers"
                onChange={updateCategoryField}
              />
              <p className="auth-field-hint">
                Used in the shop URL. Leave blank to generate it from the name.
              </p>

              <label htmlFor="admin-category-description">Description</label>
              <textarea
                id="admin-category-description"
                name="description"
                value={categoryForm.description}
                maxLength={500}
                rows={4}
                onChange={updateCategoryField}
              />

              <label className="admin-checkbox-label">
                <input
                  name="isActive"
                  type="checkbox"
                  checked={categoryForm.isActive}
                  onChange={updateCategoryField}
                />
                Show this category in the shop
              </label>

              <button
                className="button button-primary admin-submit"
                type="submit"
                disabled={isSaving}
              >
                {isSaving
                  ? "Saving…"
                  : editingCategoryId
                    ? "Save category"
                    : "Add category"}
              </button>
            </form>
          </section>

          <section
            className="admin-panel admin-category-inventory"
            aria-labelledby="admin-category-inventory-title"
          >
            <div className="admin-panel-heading">
              <div>
                <p className="auth-kicker">Shop organisation</p>
                <h2 id="admin-category-inventory-title">All categories</h2>
              </div>
              <span className="admin-product-count">
                {categories.length} total
              </span>
            </div>

            {categories.length === 0 ? (
              <div className="admin-category-empty">
                <span aria-hidden="true">✿</span>
                <h3>No categories yet</h3>
                <p>Add your first category to organise products in the shop.</p>
              </div>
            ) : (
              <div className="admin-table-wrap admin-category-table-wrap">
                <table className="admin-table admin-category-table">
                  <caption className="sr-only">
                    Categories, their visibility, and management actions
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      <th scope="col">Description</th>
                      <th scope="col">Visibility</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((category) => (
                      <tr key={category._id}>
                        <td>
                          <div className="admin-category-table-name">
                            <strong>{category.name}</strong>
                            <span>/{category.slug}</span>
                          </div>
                        </td>
                        <td className="admin-category-table-description">
                          {category.description || "—"}
                        </td>
                        <td>
                          <span
                            className={`admin-category-status${category.isActive ? " is-active" : ""}`}
                          >
                            {category.isActive ? "Visible" : "Hidden"}
                          </span>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              className="admin-text-button"
                              type="button"
                              onClick={() => startCategoryEdit(category)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-text-button admin-delete-button"
                              type="button"
                              onClick={() => removeCategory(category)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
