import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  deleteAdminCharm,
  getAdminCharms,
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

export default function AdminBraceletBuilderPage() {
  const charmDialogRef = useRef(null);
  const [charms, setCharms] = useState([]);
  const [charmForm, setCharmForm] = useState(emptyCharm);
  const [charmFile, setCharmFile] = useState(null);
  const [editingCharmId, setEditingCharmId] = useState("");
  const [updatingCharmId, setUpdatingCharmId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingCharm, setIsSavingCharm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async (signal) => {
    setError("");

    try {
      setCharms(await getAdminCharms(signal));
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
    charmDialogRef.current?.showModal();
  }

  function resetCharmForm() {
    setEditingCharmId("");
    setCharmForm(emptyCharm);
    setCharmFile(null);
  }

  function handleCharmDialogClose() {
    resetCharmForm();
    setError("");
  }

  function openNewCharmDialog() {
    resetCharmForm();
    setError("");
    setNotice("");
    charmDialogRef.current?.showModal();
  }

  function closeCharmDialog() {
    if (!isSavingCharm) {
      charmDialogRef.current?.close();
    }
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
      const wasEditing = Boolean(editingCharmId);
      let image = charmForm.image;
      if (charmFile) {
        image = await uploadAdminBraceletImage(charmFile);
        setCharmForm((current) => ({ ...current, image }));
        setCharmFile(null);
      }

      await saveAdminCharm(editingCharmId, { ...charmForm, image });
      charmDialogRef.current?.close();
      setNotice(wasEditing ? "Charm updated." : "Charm added.");
      await loadData();
    } catch (requestError) {
      setError(requestMessage(requestError, "The charm could not be saved."));
    } finally {
      setIsSavingCharm(false);
    }
  }

  async function updateCharmVisibility(charm, isActive) {
    if (isActive === charm.isActive) {
      return;
    }

    const previousCharm = charm;
    setError("");
    setNotice("");
    setUpdatingCharmId(charm._id);
    setCharms((current) =>
      current.map((item) =>
        item._id === charm._id ? { ...item, isActive } : item,
      ),
    );

    try {
      const updatedCharm = await saveAdminCharm(charm._id, {
        name: charm.name,
        description: charm.description || "",
        image: charm.image,
        isActive,
      });
      setCharms((current) =>
        current.map((item) =>
          item._id === updatedCharm._id ? updatedCharm : item,
        ),
      );
      setNotice(
        `${charm.name} is now ${isActive ? "visible" : "hidden"} to customers.`,
      );
    } catch (requestError) {
      setCharms((current) =>
        current.map((item) =>
          item._id === previousCharm._id ? previousCharm : item,
        ),
      );
      setError(
        requestMessage(
          requestError,
          `The charm could not be ${isActive ? "shown" : "hidden"}.`,
        ),
      );
    } finally {
      setUpdatingCharmId("");
    }
  }

  async function removeCharm(charm) {
    if (
      !window.confirm(
        `Delete "${charm.name}"? Existing orders will keep their saved design.`,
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

  return (
    <main className="admin-page admin-bracelet-page">
      <header className="admin-bracelet-heading">
        <div>
          <p className="eyebrow">Admin tools</p>
          <h1>Bracelet charms</h1>
          <p>Manage the charm designs available in the bracelet builder.</p>
        </div>
        <div className="admin-heading-actions">
          <Link className="button button-outline" to="/admin/orders">
            Orders
          </Link>
          <Link className="button button-outline" to="/admin">
            Back to dashboard
          </Link>
        </div>
      </header>

      {error && <p className="catalog-inline-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
      {isLoading ? (
        <p className="catalog-loading" role="status">Loading charm catalog…</p>
      ) : (
          <section
            className="admin-bracelet-panel admin-bracelet-charm-admin"
            aria-label="Charm management"
          >
            <div className="admin-bracelet-panel-heading">
              <div>
                <p className="eyebrow">Charm catalog</p>
                <h2>Manage charms</h2>
                <p className="admin-bracelet-section-description">
                  These are the charms customers can choose for their bracelets.
                </p>
              </div>
              <button
                className="button button-primary"
                type="button"
                onClick={openNewCharmDialog}
              >
                Add charm
              </button>
            </div>
            <dialog
              className="admin-management-dialog"
              ref={charmDialogRef}
              aria-labelledby="bracelet-charm-dialog-title"
              onClose={handleCharmDialogClose}
              onClick={(event) => {
                if (!isSavingCharm && event.target === event.currentTarget) {
                  charmDialogRef.current?.close();
                }
              }}
              onCancel={(event) => {
                if (isSavingCharm) {
                  event.preventDefault();
                }
              }}
            >
              <div className="admin-panel-heading">
                <div>
                  <p className="auth-kicker">Charm catalog</p>
                  <h2 id="bracelet-charm-dialog-title">
                    {editingCharmId ? "Edit charm" : "Add a charm"}
                  </h2>
                </div>
                <button
                  className="admin-dialog-close"
                  type="button"
                  aria-label="Close charm form"
                  disabled={isSavingCharm}
                  onClick={closeCharmDialog}
                >
                  ×
                </button>
              </div>

              {error && (
                <p className="auth-error admin-message" role="alert">
                  {error}
                </p>
              )}

              <form className="admin-bracelet-form" onSubmit={submitCharm}>
                <label htmlFor="bracelet-charm-name">Charm name</label>
                <input
                  id="bracelet-charm-name"
                  name="name"
                  maxLength={100}
                  required
                  autoFocus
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
                  className="admin-file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={selectImage}
                />
                <label
                  className="button button-outline admin-file-picker"
                  htmlFor="bracelet-charm-image"
                >
                  Choose charm image
                </label>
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
                <label htmlFor="bracelet-charm-visibility">Visibility</label>
                <select
                  id="bracelet-charm-visibility"
                  value={charmForm.isActive ? "visible" : "hidden"}
                  onChange={(event) =>
                    setCharmForm((current) => ({
                      ...current,
                      isActive: event.target.value === "visible",
                    }))
                  }
                >
                  <option value="visible">Visible to customers</option>
                  <option value="hidden">Hidden</option>
                </select>
                <div className="admin-dialog-actions">
                  <button
                    className="button button-outline"
                    type="button"
                    disabled={isSavingCharm}
                    onClick={closeCharmDialog}
                  >
                    Cancel
                  </button>
                  <button
                    className="button button-primary admin-submit"
                    type="submit"
                    disabled={isSavingCharm}
                  >
                    {isSavingCharm
                      ? "Saving…"
                      : editingCharmId
                        ? "Save charm"
                        : "Add charm"}
                  </button>
                </div>
              </form>
            </dialog>

            <div className="admin-bracelet-catalog-heading">
              <h3>All charms</h3>
              <span>{charms.length} total</span>
            </div>
            {charms.length === 0 ? (
              <p className="admin-bracelet-empty">
                No charms yet. Add a charm to begin your catalog.
              </p>
            ) : (
              <div className="admin-table-wrap admin-bracelet-charm-table-wrap">
                <table className="admin-table admin-bracelet-charm-table">
                  <thead>
                    <tr>
                      <th scope="col">Charm</th>
                      <th scope="col">Description</th>
                      <th scope="col">Visibility</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {charms.map((charm) => (
                      <tr key={charm._id}>
                        <td>
                          <div className="admin-bracelet-charm-table-name">
                            <img src={charm.image} alt="" />
                            <strong>{charm.name}</strong>
                          </div>
                        </td>
                        <td className="admin-bracelet-charm-description">
                          {charm.description || "—"}
                        </td>
                        <td>
                          <div className="admin-bracelet-charm-visibility">
                            <select
                              className="admin-bracelet-charm-visibility-select"
                              value={charm.isActive ? "visible" : "hidden"}
                              aria-label={`Visibility for ${charm.name}`}
                              disabled={Boolean(updatingCharmId)}
                              onChange={(event) =>
                                updateCharmVisibility(
                                  charm,
                                  event.target.value === "visible",
                                )
                              }
                            >
                              <option value="visible">Visible</option>
                              <option value="hidden">Hidden</option>
                            </select>
                            {updatingCharmId === charm._id && (
                              <span
                                className="admin-bracelet-charm-saving"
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
                              onClick={() => editCharm(charm)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-text-button admin-delete-button"
                              type="button"
                              onClick={() => removeCharm(charm)}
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
      )}
    </main>
  );
}
