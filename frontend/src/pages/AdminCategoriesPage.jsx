import { useCallback, useEffect, useRef, useState } from "react";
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
  const categoryDialogRef = useRef(null);
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingVisibility, setIsUpdatingVisibility] = useState(false);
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

  function closeCategoryForm() {
    resetCategoryForm();
    setError("");
  }

  function openNewCategoryDialog() {
    resetCategoryForm();
    setError("");
    setNotice("");
    categoryDialogRef.current?.showModal();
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
    categoryDialogRef.current?.showModal();
  }

  async function submitCategory(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSaving(true);

    try {
      await saveAdminCategory(editingCategoryId, categoryForm);
      const wasEditing = Boolean(editingCategoryId);
      categoryDialogRef.current?.close();
      setNotice(wasEditing ? "Category updated." : "Category added.");
      await loadCategories();
    } catch (requestError) {
      setError(requestMessage(requestError, "The category could not be saved."));
    } finally {
      setIsSaving(false);
    }
  }

  async function updateCategoryVisibility(category, isActive) {
    if (isActive === category.isActive) {
      return;
    }

    const previousCategory = category;
    setError("");
    setNotice("");
    setIsUpdatingVisibility(true);
    setCategories((current) =>
      current.map((item) =>
        item._id === category._id ? { ...item, isActive } : item,
      ),
    );

    try {
      const updatedCategory = await saveAdminCategory(category._id, {
        name: category.name,
        slug: category.slug,
        description: category.description || "",
        isActive,
      });
      setCategories((current) =>
        current.map((item) =>
          item._id === updatedCategory._id ? updatedCategory : item,
        ),
      );
      setNotice(
        `${category.name} is now ${isActive ? "visible" : "hidden"} in the shop.`,
      );
    } catch (requestError) {
      setCategories((current) =>
        current.map((item) =>
          item._id === previousCategory._id ? previousCategory : item,
        ),
      );
      setError(
        requestMessage(
          requestError,
          `The category could not be ${isActive ? "shown" : "hidden"}.`,
        ),
      );
    } finally {
      setIsUpdatingVisibility(false);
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
          <section
            className="admin-panel admin-category-inventory"
            aria-labelledby="admin-category-inventory-title"
          >
            <div className="admin-panel-heading">
              <div>
                <h2 id="admin-category-inventory-title">All categories</h2>
              </div>
              <div className="admin-category-list-actions">
                <span className="admin-product-count">
                  {categories.length} total
                </span>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={openNewCategoryDialog}
                >
                  Add category
                </button>
              </div>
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
                          <div className="admin-category-visibility">
                            <select
                              className="admin-category-visibility-select"
                              value={category.isActive ? "visible" : "hidden"}
                              aria-label={`Visibility for ${category.name}`}
                              disabled={isUpdatingVisibility}
                              onChange={(event) =>
                                updateCategoryVisibility(
                                  category,
                                  event.target.value === "visible",
                                )
                              }
                            >
                              <option value="visible">Visible</option>
                              <option value="hidden">Hidden</option>
                            </select>
                            {isUpdatingVisibility && (
                              <span
                                className="admin-category-saving"
                                role="status"
                              >
                                Saving…
                              </span>
                            )}
                          </div>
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

      <dialog
        className="admin-management-dialog"
        ref={categoryDialogRef}
        aria-labelledby="admin-category-dialog-title"
        onClose={closeCategoryForm}
        onClick={(event) => {
          if (!isSaving && event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        onCancel={(event) => {
          if (isSaving) {
            event.preventDefault();
          }
        }}
      >
        <div className="admin-panel-heading">
          <div>
            <p className="auth-kicker">Category details</p>
            <h2 id="admin-category-dialog-title">
              {editingCategoryId ? "Edit category" : "Add a category"}
            </h2>
          </div>
          <button
            className="admin-dialog-close"
            type="button"
            aria-label="Close category form"
            disabled={isSaving}
            onClick={() => categoryDialogRef.current?.close()}
          >
            ×
          </button>
        </div>

        {error && (
          <p className="auth-error admin-message" role="alert">
            {error}
          </p>
        )}

        <form className="admin-form" onSubmit={submitCategory}>
          <label htmlFor="admin-category-name">Category name</label>
          <input
            id="admin-category-name"
            name="name"
            value={categoryForm.name}
            maxLength={80}
            required
            autoFocus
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

          <div className="admin-dialog-actions">
            <button
              className="button button-outline"
              type="button"
              disabled={isSaving}
              onClick={() => categoryDialogRef.current?.close()}
            >
              Cancel
            </button>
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
          </div>
        </form>
      </dialog>
    </main>
  );
}
