import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  deleteAdminProduct,
  getAdminCategories,
  getAdminDashboard,
  getAdminReport,
  getAdminProducts,
  saveAdminProduct,
  uploadAdminImages,
} from "../services/admin.js";
import { useBranding } from "../context/BrandingContext.jsx";
import {
  addAdminCarouselImage,
  deleteAdminCarouselImage,
  replaceAdminCarouselImage,
  uploadAdminCarousel,
  uploadAdminLogo,
} from "../services/branding.js";
import formatCurrency from "../utils/formatCurrency.js";

const emptyProduct = {
  name: "",
  description: "",
  images: [],
  price: "",
  discountPrice: "",
  category: "",
  availableColors: "",
  size: "",
  stock: "0",
  availability: "available",
};

function requestMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function productDetails(form) {
  return {
    name: form.name,
    description: form.description,
    images: form.images,
    price: Number(form.price),
    discountPrice: form.discountPrice === "" ? null : Number(form.discountPrice),
    category: form.category,
    availableColors: form.availableColors
      .split(",")
      .map((color) => color.trim())
      .filter(Boolean),
    size: form.size,
    stock: Number(form.stock),
    availability: form.availability,
  };
}

function AdminLogoSettings() {
  const { logoUrl, brandingError, refreshBranding } = useBranding();
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function saveLogo(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!file) {
      setError("Choose a logo image first.");
      return;
    }

    setIsSaving(true);
    try {
      await uploadAdminLogo(file);
      await refreshBranding();
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      setNotice("Site logo updated.");
    } catch (requestError) {
      setError(requestMessage(requestError, "The site logo could not be updated."));
    } finally {
      setIsSaving(false);
    }
  }

  function selectFile(event) {
    const nextFile = event.target.files?.[0] || null;
    setError("");
    setNotice("");

    if (
      nextFile &&
      (!["image/jpeg", "image/png", "image/webp"].includes(nextFile.type) ||
        nextFile.size > 5 * 1024 * 1024)
    ) {
      setFile(null);
      setError("Choose a JPEG, PNG, or WebP logo no larger than 5 MB.");
      event.target.value = "";
      return;
    }

    setFile(nextFile);
  }

  return (
    <section className="admin-branding-card">
      <h2>Current site logo</h2>
      <div className="admin-logo-settings-content">
        <img className="admin-logo-preview" src={logoUrl} alt="Current site logo" />
        <form onSubmit={saveLogo}>
          <input
            id="admin-site-logo"
            className="admin-file-input"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectFile}
          />
          <label
            className="button button-outline admin-file-picker"
            htmlFor="admin-site-logo"
          >
            Choose a new logo
          </label>
          {file && (
            <p className="admin-file-name" aria-live="polite">
              {file.name}
            </p>
          )}
          <p>Use a square JPEG, PNG, or WebP image up to 5 MB.</p>
          {brandingError && <p className="auth-error" role="alert">{brandingError}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {notice && <p className="admin-notice" role="status">{notice}</p>}
          <button
            className="button button-primary"
            type="submit"
            disabled={isSaving || !file}
          >
            {isSaving ? "Saving logo…" : "Save logo"}
          </button>
        </form>
      </div>
    </section>
  );
}

function AdminCarouselSettings() {
  const { carouselImages, brandingError, refreshBranding } = useBranding();
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [replacementFiles, setReplacementFiles] = useState({});
  const [savingIndex, setSavingIndex] = useState(null);
  const [replacementError, setReplacementError] = useState("");
  const [replacementNotice, setReplacementNotice] = useState("");
  const [addFile, setAddFile] = useState(null);
  const [isAdding, setIsAdding] = useState(false);
  const [deletingIndex, setDeletingIndex] = useState(null);

  async function saveCarousel(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!files.length) {
      setError("Choose one or more carousel images first.");
      return;
    }

    setIsSaving(true);
    try {
      await uploadAdminCarousel(files);
      await refreshBranding();
      setFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setNotice("Homepage carousel updated.");
    } catch (requestError) {
      setError(
        requestMessage(requestError, "The homepage carousel could not be updated."),
      );
    } finally {
      setIsSaving(false);
    }
  }

  function selectFiles(event) {
    const nextFiles = Array.from(event.target.files || []);
    setError("");
    setNotice("");

    const invalidFile = nextFiles.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024,
    );

    if (invalidFile) {
      setFiles([]);
      setError("Choose JPEG, PNG, or WebP images no larger than 5 MB each.");
      event.target.value = "";
      return;
    }

    setFiles(nextFiles);
  }

  function selectReplacementFile(index, event) {
    const nextFile = event.target.files?.[0] || null;
    event.target.value = "";
    setReplacementError("");
    setReplacementNotice("");

    if (
      nextFile &&
      (!["image/jpeg", "image/png", "image/webp"].includes(nextFile.type) ||
        nextFile.size > 5 * 1024 * 1024)
    ) {
      setReplacementFiles((current) => ({ ...current, [index]: null }));
      setReplacementError(
        "Choose a JPEG, PNG, or WebP replacement no larger than 5 MB.",
      );
      event.target.value = "";
      return;
    }

    setReplacementFiles((current) => ({
      ...current,
      [index]: nextFile,
    }));
  }

  async function replaceOneImage(index) {
    const file = replacementFiles[index];
    setReplacementError("");
    setReplacementNotice("");

    if (!file) {
      setReplacementError("Choose a replacement image first.");
      return;
    }

    setSavingIndex(index);
    try {
      await replaceAdminCarouselImage(index, file);
      await refreshBranding();
      setReplacementFiles((current) => ({ ...current, [index]: null }));
      setReplacementNotice(`Carousel image ${index + 1} replaced.`);
    } catch (requestError) {
      setReplacementError(
        requestMessage(
          requestError,
          "The carousel image could not be replaced.",
        ),
      );
    } finally {
      setSavingIndex(null);
    }
  }

  async function addOneImage(event) {
    event.preventDefault();
    setReplacementError("");
    setReplacementNotice("");

    if (!addFile) {
      setReplacementError("Choose an image to add.");
      return;
    }

    setIsAdding(true);
    try {
      await addAdminCarouselImage(addFile);
      await refreshBranding();
      setAddFile(null);
      setReplacementNotice("Carousel image added.");
    } catch (requestError) {
      setReplacementError(
        requestMessage(requestError, "The carousel image could not be added."),
      );
    } finally {
      setIsAdding(false);
    }
  }

  function selectAddFile(event) {
    const nextFile = event.target.files?.[0] || null;
    event.target.value = "";
    setReplacementError("");
    setReplacementNotice("");

    if (
      nextFile &&
      (!["image/jpeg", "image/png", "image/webp"].includes(nextFile.type) ||
        nextFile.size > 5 * 1024 * 1024)
    ) {
      setAddFile(null);
      setReplacementError(
        "Choose a JPEG, PNG, or WebP image no larger than 5 MB.",
      );
      event.target.value = "";
      return;
    }

    setAddFile(nextFile);
  }

  async function deleteOneImage(index) {
    setReplacementError("");
    setReplacementNotice("");
    setDeletingIndex(index);

    try {
      await deleteAdminCarouselImage(index);
      await refreshBranding();
      setReplacementNotice(`Carousel image ${index + 1} deleted.`);
    } catch (requestError) {
      setReplacementError(
        requestMessage(requestError, "The carousel image could not be deleted."),
      );
    } finally {
      setDeletingIndex(null);
    }
  }

  return (
    <section className="admin-branding-card">
      <h2>Homepage carousel images</h2>
      <div className="admin-carousel-settings-content">
        <div className="admin-carousel-current">
          {carouselImages.map((imageUrl, index) => (
            <div className="admin-carousel-current-item" key={imageUrl}>
              <img
                src={imageUrl}
                alt={`Current homepage carousel image ${index + 1}`}
              />
              <input
                id={`admin-carousel-replace-${index}`}
                className="admin-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => selectReplacementFile(index, event)}
              />
              <label
                className="button button-outline admin-file-picker"
                htmlFor={`admin-carousel-replace-${index}`}
                aria-label={`Choose replacement for carousel image ${index + 1}`}
              >
                Choose image
              </label>
              {replacementFiles[index] && (
                <p className="admin-file-name" aria-live="polite">
                  {replacementFiles[index].name}
                </p>
              )}
              <button
                className="button button-outline"
                type="button"
                disabled={savingIndex !== null || !replacementFiles[index]}
                onClick={() => replaceOneImage(index)}
              >
                {savingIndex === index ? "Replacing…" : "Replace this image"}
              </button>
              <button
                className="button admin-carousel-delete"
                type="button"
                disabled={deletingIndex !== null}
                onClick={() => deleteOneImage(index)}
              >
                {deletingIndex === index ? "Deleting…" : "Delete"}
              </button>
            </div>
          ))}
        </div>
        <form className="admin-carousel-add-form" onSubmit={addOneImage}>
          <input
            id="admin-homepage-carousel-add"
            className="admin-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectAddFile}
          />
          <label
            className="button button-outline admin-file-picker"
            htmlFor="admin-homepage-carousel-add"
          >
            Choose image
          </label>
          {addFile && (
            <p className="admin-file-name" aria-live="polite">
              {addFile.name}
            </p>
          )}
          <p>Uploads and appends one JPEG, PNG, or WebP image up to 5 MB.</p>
          <button
            className="button button-primary"
            type="submit"
            disabled={isAdding || !addFile}
          >
            {isAdding ? "Adding…" : "Add image"}
          </button>
        </form>
        <form onSubmit={saveCarousel}>
          <input
            id="admin-homepage-carousel"
            className="admin-file-input"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={selectFiles}
          />
          <label
            className="button button-outline admin-file-picker"
            htmlFor="admin-homepage-carousel"
          >
            Choose replacement images
          </label>
          <p>
            Select any number of JPEG, PNG, or WebP images up to 5 MB each. Saving replaces
            every current carousel image.
          </p>
          {files.length > 0 && (
            <p className="admin-carousel-selection">
              {files.length} replacement{" "}
              {files.length === 1 ? "image" : "images"} selected.
            </p>
          )}
          {brandingError && (
            <p className="auth-error" role="alert">
              {brandingError}
            </p>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="admin-notice" role="status">
              {notice}
            </p>
          )}
          {replacementError && (
            <p className="auth-error" role="alert">
              {replacementError}
            </p>
          )}
          {replacementNotice && (
            <p className="admin-notice" role="status">
              {replacementNotice}
            </p>
          )}
          <button
            className="button button-primary"
            type="submit"
            disabled={isSaving || files.length === 0}
          >
            {isSaving ? "Saving carousel…" : "Save carousel"}
          </button>
        </form>
      </div>
    </section>
  );
}

export function AdminLogoSettingsPage() {
  return (
    <main className="admin-page">
      <header className="admin-heading">
        <div>
          <p className="eyebrow">The Knotty Knot · Site settings</p>
          <h1>Change site logo</h1>
          <p>Update the logo displayed across your website.</p>
        </div>
        <div className="admin-heading-actions">
          <Link className="button button-outline" to="/admin">
            Back to dashboard
          </Link>
        </div>
      </header>
      <AdminLogoSettings />
    </main>
  );
}

export function AdminCarouselSettingsPage() {
  return (
    <main className="admin-page">
      <header className="admin-heading">
        <div>
          <p className="eyebrow">The Knotty Knot · Site settings</p>
          <h1>Manage homepage carousel</h1>
          <p>Add, replace, or remove the images shown in the homepage carousel.</p>
        </div>
        <div className="admin-heading-actions">
          <Link className="button button-outline" to="/admin">
            Back to dashboard
          </Link>
        </div>
      </header>
      <AdminCarouselSettings />
    </main>
  );
}

function AdminDashboardGraphs({
  stats,
  salesRange,
  onSalesRangeChange,
  onResetSalesRange,
  onDownloadSalesReport,
  isDownloadingSalesReport,
}) {
  const monthlySales = stats.monthlySales || [];
  const orderStatuses = stats.orderStatuses || [];
  const maximumSales = Math.max(...monthlySales.map((month) => month.sales), 0);
  const hasPaidSales = monthlySales.some((month) => month.sales > 0);
  const maximumStatusCount = Math.max(
    ...orderStatuses.map((status) => status.count),
    0,
  );
  const statusLabels = {
    pending: "Pending",
    successful: "Successful",
    confirmed: "Confirmed",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    completed: "Completed",
    cancelled: "Cancelled",
  };
  const chartBottom = 174;
  const chartHeight = 126;
  const chartWidth = Math.max(600, monthlySales.length * 70 + 60);
  const chartSlotWidth =
    (chartWidth - 68) / Math.max(monthlySales.length, 1);
  const barWidth = Math.min(42, chartSlotWidth * 0.6);
  const compactCurrency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
  });

  return (
    <section className="admin-analytics-grid" aria-label="Shop performance charts">
      <article className="admin-chart-card">
        <div className="admin-chart-heading">
          <div>
            <p className="auth-kicker">Revenue</p>
            <h2>Order sales</h2>
          </div>
          <div className="admin-sales-range-controls">
            <label htmlFor="admin-sales-range">Sales period</label>
            <select
              id="admin-sales-range"
              value={salesRange}
              onChange={(event) => onSalesRangeChange(event.target.value)}
            >
              <option value="7_days">Last 7 days</option>
              <option value="30_days">Last 30 days</option>
              <option value="3_months">Last 3 months</option>
              <option value="6_months">Last 6 months</option>
              <option value="12_months">Last 12 months</option>
              <option value="all_time">All time</option>
            </select>
            <button
              className="button button-outline"
              type="button"
              onClick={onResetSalesRange}
              disabled={salesRange === "all_time"}
            >
              Reset
            </button>
            <button
              className="button button-primary"
              type="button"
              onClick={onDownloadSalesReport}
              disabled={isDownloadingSalesReport}
            >
              {isDownloadingSalesReport ? "Preparing…" : "Download Excel"}
            </button>
          </div>
        </div>
        {!hasPaidSales && (
          <p className="admin-chart-note">
            No verified paid sales in this period yet.
          </p>
        )}
        <div className="admin-sales-chart-scroll">
          <svg
            className="admin-sales-chart"
            viewBox={`0 0 ${chartWidth} 220`}
            style={{ width: `${chartWidth}px` }}
            role="img"
            aria-label={`Verified paid sales for ${salesRange.replace("_", " ")}`}
          >
          {[0, 1, 2, 3].map((line) => {
            const y = 30 + line * 48;
            return (
              <line
                className="admin-chart-gridline"
                key={line}
                x1="34"
                x2={chartWidth - 22}
                y1={y}
                y2={y}
              />
            );
          })}
          {monthlySales.map((month, index) => {
            const height = maximumSales
              ? Math.max((month.sales / maximumSales) * chartHeight, 3)
              : 3;
            const x =
              34 +
              index * chartSlotWidth +
              (chartSlotWidth - barWidth) / 2;
            const y = chartBottom - height;

            return (
              <g key={month.period}>
                <title>
                  {month.label}: {formatCurrency(month.sales)} verified paid sales, {month.orders} orders
                </title>
                <rect
                  className="admin-sales-bar"
                  x={x}
                  y={y}
                  width={barWidth}
                  height={height}
                  rx="7"
                />
                <text
                  className="admin-chart-value-label"
                  x={x + barWidth / 2}
                  y={Math.max(y - 7, 20)}
                  textAnchor="middle"
                >
                  {compactCurrency.format(month.sales)}
                </text>
                <text
                  className="admin-chart-month-label"
                  x={x + barWidth / 2}
                  y="205"
                  textAnchor="middle"
                >
                  {month.label}
                </text>
              </g>
            );
          })}
          </svg>
        </div>
      </article>

      <article className="admin-chart-card">
        <div className="admin-chart-heading">
          <div>
            <p className="auth-kicker">Fulfilment</p>
            <h2>Orders by status</h2>
          </div>
          <span>{stats.totalOrders} total</span>
        </div>
        {stats.totalOrders === 0 ? (
          <p className="admin-chart-empty">Orders will appear here as customers place them.</p>
        ) : (
          <ul className="admin-order-status-chart">
            {orderStatuses.map(({ status, count }) => (
              <li key={status}>
                <div className="admin-order-status-label">
                  <span>{statusLabels[status] || status}</span>
                  <strong>{count}</strong>
                </div>
                <div
                  className="admin-order-status-track"
                  role="img"
                  aria-label={`${count} ${statusLabels[status] || status} orders`}
                >
                  <span
                    className={`is-${status}`}
                    style={{
                      width: `${maximumStatusCount ? (count / maximumStatusCount) * 100 : 0}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

function localDateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function AdminReportDownload() {
  const today = new Date();
  const [from, setFrom] = useState(
    localDateValue(new Date(today.getFullYear(), today.getMonth(), 1)),
  );
  const [to, setTo] = useState(localDateValue(today));
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function downloadReport(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (from > to) {
      setError("The start date must be on or before the end date.");
      return;
    }

    setIsDownloading(true);
    try {
      const report = await getAdminReport({ from, to });
      const url = window.URL.createObjectURL(report);
      const link = document.createElement("a");
      link.href = url;
      link.download = `knotty-knot-report-${from}-to-${to}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      setNotice("Your Excel-compatible report has been downloaded.");
    } catch (requestError) {
      setError(
        requestError.message ||
          requestMessage(requestError, "The report could not be downloaded."),
      );
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section className="admin-report-card" aria-labelledby="admin-report-title">
      <div>
        <p className="auth-kicker">Sales and order details</p>
        <h2 id="admin-report-title">Download a report</h2>
        <p>
          Includes paid sales, orders, customer and delivery details for the
          selected dates. CSV files open in Excel.
        </p>
      </div>
      <form className="admin-report-form" onSubmit={downloadReport}>
        <label>
          <span>From</span>
          <input
            type="date"
            value={from}
            max={to}
            required
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          <span>To</span>
          <input
            type="date"
            value={to}
            min={from}
            max={localDateValue(today)}
            required
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <button
          className="button button-primary"
          type="submit"
          disabled={isDownloading}
        >
          {isDownloading ? "Preparing report…" : "Download Excel report"}
        </button>
      </form>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}
    </section>
  );
}

export default function AdminDashboardPage() {
  const productDialogRef = useRef(null);
  const [stats, setStats] = useState(null);
  const [salesRange, setSalesRange] = useState("all_time");
  const [isDownloadingSalesReport, setIsDownloadingSalesReport] =
    useState(false);
  const [showProductManagement, setShowProductManagement] = useState(false);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [editingProductId, setEditingProductId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async (signal) => {
    setError("");

    try {
      const [nextStats, productResult, nextCategories] = await Promise.all([
        getAdminDashboard(signal, salesRange),
        getAdminProducts({ page, limit: 20 }, signal),
        getAdminCategories(signal),
      ]);

      const lastPage = Math.max(productResult.pagination.pages, 1);
      if (page > lastPage) {
        setPage(lastPage);
      }

      setStats(nextStats);
      setProducts(productResult.products);
      setPagination(productResult.pagination);
      setCategories(nextCategories);
    } catch (requestError) {
      if (!signal?.aborted) {
        setError(
          requestMessage(
            requestError,
            "The admin data could not be loaded. Check your connection and try again.",
          ),
        );
      }
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, [page, salesRange]);

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  async function downloadSalesReport() {
    setError("");
    setNotice("");
    setIsDownloadingSalesReport(true);
    try {
      const report = await getAdminReport({ salesRange });
      const url = window.URL.createObjectURL(report);
      const link = document.createElement("a");
      link.href = url;
      link.download = `knotty-knot-orders-${salesRange.replaceAll("_", "-")}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      setNotice("Your Excel-compatible order report has been downloaded.");
    } catch (requestError) {
      setError(
        requestError.message ||
          requestMessage(requestError, "The order report could not be downloaded."),
      );
    } finally {
      setIsDownloadingSalesReport(false);
    }
  }

  useEffect(() => {
    if (!productForm.category && categories.length) {
      const firstActiveCategory = categories.find((category) => category.isActive);
      if (firstActiveCategory) {
        setProductForm((current) => ({
          ...current,
          category: firstActiveCategory._id,
        }));
      }
    }
  }, [categories, productForm.category]);

  function updateProductField(event) {
    const { name, value } = event.target;
    setProductForm((current) => ({ ...current, [name]: value }));
  }

  function resetProductDialogForm() {
    setProductForm(emptyProduct);
    setSelectedFiles([]);
    setEditingProductId("");
  }

  function handleProductDialogClose() {
    resetProductDialogForm();
    setError("");
  }

  function openNewProductDialog() {
    setProductForm({
      ...emptyProduct,
      category: activeCategories[0]?._id || "",
    });
    setSelectedFiles([]);
    setEditingProductId("");
    setError("");
    setNotice("");
    productDialogRef.current?.showModal();
  }

  function closeProductDialog() {
    if (!isSavingProduct && !isUploadingImages) {
      productDialogRef.current?.close();
    }
  }

  async function submitProduct(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSavingProduct(true);

    try {
      const wasEditing = Boolean(editingProductId);
      let images = productForm.images;

      if (selectedFiles.length > 0) {
        setIsUploadingImages(true);

        try {
          const uploadedImages = await uploadAdminImages(selectedFiles);
          images = [...images, ...uploadedImages];
          setProductForm((current) => ({ ...current, images }));
          setSelectedFiles([]);
        } catch (uploadError) {
          setError(
            requestMessage(
              uploadError,
              "Images could not be uploaded. Check your Cloudinary settings and try again.",
            ),
          );
          return;
        } finally {
          setIsUploadingImages(false);
        }
      }

      await saveAdminProduct(
        editingProductId,
        productDetails({ ...productForm, images }),
      );
      productDialogRef.current?.close();
      setNotice(wasEditing ? "Product updated." : "Product added.");
      await loadData();
    } catch (requestError) {
      setError(requestMessage(requestError, "The product could not be saved."));
    } finally {
      setIsSavingProduct(false);
    }
  }

  function handleImageSelection(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";

    if (!files.length) {
      return;
    }

    if (productForm.images.length + selectedFiles.length + files.length > 8) {
      setError("A product can have up to 8 images.");
      return;
    }

    if (
      files.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 5 * 1024 * 1024,
      )
    ) {
      setError("Choose JPEG, PNG, or WebP images no larger than 5 MB each.");
      return;
    }

    setError("");
    setNotice("");
    setSelectedFiles((current) => [...current, ...files]);
  }

  async function uploadSelectedImages() {
    if (selectedFiles.length === 0) {
      return;
    }

    setError("");
    setNotice("");
    setIsUploadingImages(true);

    try {
      const uploadedImages = await uploadAdminImages(selectedFiles);
      setProductForm((current) => ({
        ...current,
        images: [...current.images, ...uploadedImages],
      }));
      setSelectedFiles([]);
      setNotice("Images uploaded to Cloudinary.");
    } catch (requestError) {
      setError(
        requestMessage(
          requestError,
          "Images could not be uploaded. Check your Cloudinary settings and try again.",
        ),
      );
    } finally {
      setIsUploadingImages(false);
    }
  }

  function removeSelectedFile(fileToRemove) {
    setSelectedFiles((current) =>
      current.filter((file) => file !== fileToRemove),
    );
  }

  function removeUploadedImage(imageIndex) {
    setProductForm((current) => ({
      ...current,
      images: current.images.filter((_, index) => index !== imageIndex),
    }));
  }

  function startProductEdit(product) {
    setEditingProductId(product._id);
    setProductForm({
      name: product.name,
      description: product.description,
      images: product.images,
      price: String(product.price),
      discountPrice:
        product.discountPrice == null ? "" : String(product.discountPrice),
      category: product.category?._id || "",
      availableColors: (product.availableColors || []).join(", "),
      size: product.size || "",
      stock: String(product.stock),
      availability: product.availability,
    });
    setSelectedFiles([]);
    setNotice("");
    setError("");
    productDialogRef.current?.showModal();
  }

  async function removeProduct(product) {
    if (!window.confirm(`Delete "${product.name}" from the catalog?`)) {
      return;
    }

    setError("");
    setNotice("");
    try {
      await deleteAdminProduct(product._id);
      setNotice("Product deleted.");
      await loadData();
    } catch (requestError) {
      setError(requestMessage(requestError, "The product could not be deleted."));
    }
  }

  const activeCategories = categories.filter((category) => category.isActive);
  const inventoryCountScale = Math.max(
    stats?.outOfStockCount || 0,
    stats?.lowStockCount || 0,
    1,
  );

  return (
    <main className="admin-page">
      <header className="admin-heading">
        <div>
          <p className="eyebrow">The Knotty Knot · Shop management</p>
          <h1>{showProductManagement ? "Manage products" : "Shop dashboard"}</h1>
          <p>
            {showProductManagement
              ? "Add, update, and organise the products in your shop."
              : "A quick overview of sales, orders, and your shop performance."}
          </p>
        </div>
        {showProductManagement && (
          <div className="admin-heading-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={() => setShowProductManagement(false)}
            >
              Back to dashboard
            </button>
          </div>
        )}
      </header>

      {!showProductManagement && (
        <nav
          className="admin-dashboard-actions"
          aria-label="Dashboard management"
        >
          <Link className="admin-dashboard-action" to="/admin/logo">
            <span className="admin-dashboard-action-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
                <circle cx="9" cy="10" r="2" />
                <path d="m5 18 5-5 3 3 2-2 4 4" />
              </svg>
            </span>
            <span className="admin-dashboard-action-copy">
              <strong>Change site logo</strong>
              <small>Refresh your shop branding</small>
            </span>
            <span className="admin-dashboard-action-arrow" aria-hidden="true">→</span>
          </Link>

          <Link className="admin-dashboard-action" to="/admin/carousel">
            <span className="admin-dashboard-action-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <circle cx="8.5" cy="10" r="1.5" />
                <path d="m5 17 5-4 3 2 3-4 3 6" />
              </svg>
            </span>
            <span className="admin-dashboard-action-copy">
              <strong>Manage carousel</strong>
              <small>Choose your homepage slides</small>
            </span>
            <span className="admin-dashboard-action-arrow" aria-hidden="true">→</span>
          </Link>

          <Link className="admin-dashboard-action" to="/admin/categories">
            <span className="admin-dashboard-action-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="4" width="6" height="6" rx="1" />
                <rect x="14" y="4" width="6" height="6" rx="1" />
                <rect x="4" y="14" width="6" height="6" rx="1" />
                <rect x="14" y="14" width="6" height="6" rx="1" />
              </svg>
            </span>
            <span className="admin-dashboard-action-copy">
              <strong>Manage categories</strong>
              <small>Organise your shop collections</small>
            </span>
            <span className="admin-dashboard-action-arrow" aria-hidden="true">→</span>
          </Link>

          <button
            className="admin-dashboard-action"
            type="button"
            onClick={() => setShowProductManagement(true)}
          >
            <span className="admin-dashboard-action-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z" />
                <path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12v8.5M8 5.2l8 4.5" />
              </svg>
            </span>
            <span className="admin-dashboard-action-copy">
              <strong>Manage product</strong>
              <small>Add and update your catalog</small>
            </span>
            <span className="admin-dashboard-action-arrow" aria-hidden="true">→</span>
          </button>

          <Link className="admin-dashboard-action" to="/admin/orders">
            <span className="admin-dashboard-action-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5v14A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-14A1.5 1.5 0 0 0 18.5 4H16" />
                <rect x="8" y="2.5" width="8" height="4" rx="1.5" />
                <path d="M8 12h8M8 16h5" />
              </svg>
            </span>
            <span className="admin-dashboard-action-copy">
              <strong className="admin-dashboard-action-title">
                Orders
                {stats && (
                  <span className="admin-orders-request-badge">
                    {stats.activeOrders}
                  </span>
                )}
              </strong>
              <small>Review and fulfill customer orders</small>
            </span>
            <span className="admin-dashboard-action-arrow" aria-hidden="true">→</span>
          </Link>

          <Link className="admin-dashboard-action" to="/admin/bracelets">
            <span className="admin-dashboard-action-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12c2.2-5.2 13.8-5.2 16 0-2.2 5.2-13.8 5.2-16 0Z" />
                <circle cx="7" cy="10" r="1.5" />
                <circle cx="12" cy="8.8" r="1.5" />
                <circle cx="17" cy="10" r="1.5" />
                <circle cx="12" cy="15.2" r="1.5" />
              </svg>
            </span>
            <span className="admin-dashboard-action-copy">
              <strong>Manage bracelet charms</strong>
              <small>Update your bracelet charm catalog</small>
            </span>
            <span className="admin-dashboard-action-arrow" aria-hidden="true">→</span>
          </Link>
        </nav>
      )}

      {error && <p className="auth-error admin-message" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      {isLoading ? (
        <p className="catalog-loading" role="status">Loading your shop dashboard…</p>
      ) : (
        <>
          {stats && !showProductManagement && (
            <section className="admin-stats" aria-label="Shop overview">
              <article>
                <span>Total sales</span>
                <strong>{formatCurrency(stats.totalOrderValue)}</strong>
              </article>
              <article>
                <span>Total orders</span>
                <strong>{stats.totalOrders}</strong>
              </article>
              <article>
                <span>Customers</span>
                <strong>{stats.totalCustomers}</strong>
              </article>
              <article>
                <span>Active shop orders</span>
                <strong>{stats.activeOrders}</strong>
              </article>
              <article>
                <span>Completed orders</span>
                <strong>{stats.completedOrders}</strong>
              </article>
              <article>
                <span>Products</span>
                <strong>{stats.totalProducts}</strong>
              </article>
              <article>
                <span>Categories</span>
                <strong>{stats.totalCategories}</strong>
              </article>
            </section>
          )}

          {stats && !showProductManagement && (
            <section
              className="admin-chart-card admin-inventory-alert-panel"
              aria-labelledby="admin-inventory-alert-title"
            >
              <div className="admin-inventory-alert-heading">
                <div>
                  <p className="auth-kicker">Inventory</p>
                  <h2 id="admin-inventory-alert-title">Stock to review</h2>
                  <p>
                    Out-of-stock items and products with {stats.lowStockThreshold} or fewer in stock.
                  </p>
                </div>
                <span
                  className={`admin-inventory-alert-count${stats.inventoryAlertCount ? " has-alerts" : ""}`}
                  aria-label={`${stats.inventoryAlertCount} products need stock attention`}
                >
                  {stats.inventoryAlertCount}
                </span>
              </div>

              <div
                className="admin-inventory-breakdown"
                role="group"
                aria-label="Inventory stock status chart"
              >
                <div className="admin-inventory-breakdown-item is-out-of-stock">
                  <div>
                    <span>Out of stock</span>
                    <strong>{stats.outOfStockCount}</strong>
                  </div>
                  <span
                    className="admin-inventory-breakdown-track"
                    role="img"
                    aria-label={`${stats.outOfStockCount} out-of-stock products`}
                  >
                    <span
                      style={{
                        width: `${(stats.outOfStockCount / inventoryCountScale) * 100}%`,
                      }}
                    />
                  </span>
                </div>
                <div className="admin-inventory-breakdown-item is-low-stock">
                  <div>
                    <span>Low stock · 1–{stats.lowStockThreshold} units</span>
                    <strong>{stats.lowStockCount}</strong>
                  </div>
                  <span
                    className="admin-inventory-breakdown-track"
                    role="img"
                    aria-label={`${stats.lowStockCount} low-stock products`}
                  >
                    <span
                      style={{
                        width: `${(stats.lowStockCount / inventoryCountScale) * 100}%`,
                      }}
                    />
                  </span>
                </div>
              </div>

              {stats.inventoryAlerts.length > 0 ? (
                <ul className="admin-inventory-alert-list">
                  {stats.inventoryAlerts.map((product) => {
                    const isOutOfStock =
                      product.availability === "out_of_stock" || product.stock === 0;
                    const stockDescription =
                      product.availability === "out_of_stock" && product.stock > 0
                        ? `${product.stock} recorded · marked out of stock`
                        : `${product.stock} ${product.stock === 1 ? "unit" : "units"} in stock`;

                    return (
                      <li key={product._id}>
                        <div className="admin-inventory-alert-product">
                          <strong>{product.name}</strong>
                          <span>{stockDescription}</span>
                        </div>
                        <span
                          className={`admin-inventory-alert-status${isOutOfStock ? " is-out-of-stock" : " is-low-stock"}`}
                        >
                          {isOutOfStock ? "Out of stock" : "Low stock"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="admin-inventory-alert-empty">
                  No stock alerts. Your stock-managed products are above the low-stock threshold.
                </p>
              )}

              <div className="admin-inventory-alert-footer">
                {stats.inventoryAlertCount > stats.inventoryAlerts.length && (
                  <span>
                    Showing {stats.inventoryAlerts.length} of {stats.inventoryAlertCount}
                  </span>
                )}
                <button
                  className="button button-outline"
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setShowProductManagement(true);
                  }}
                >
                  Manage inventory
                </button>
              </div>
            </section>
          )}

          {showProductManagement ? (
          <>
            <section className="admin-layout admin-product-layout">
            <dialog
              className="admin-management-dialog is-product-dialog"
              ref={productDialogRef}
              aria-labelledby="admin-product-dialog-title"
              onClose={handleProductDialogClose}
              onClick={(event) => {
                if (
                  !isSavingProduct &&
                  !isUploadingImages &&
                  event.target === event.currentTarget
                ) {
                  productDialogRef.current?.close();
                }
              }}
              onCancel={(event) => {
                if (isSavingProduct || isUploadingImages) {
                  event.preventDefault();
                }
              }}
            >
              <div className="admin-panel-heading">
                <div>
                  <p className="auth-kicker">Product catalogue</p>
                  <h2 id="admin-product-dialog-title">
                    {editingProductId ? "Edit product" : "Add a product"}
                  </h2>
                </div>
                <button
                  className="admin-dialog-close"
                  type="button"
                  aria-label="Close product form"
                  disabled={isSavingProduct || isUploadingImages}
                  onClick={closeProductDialog}
                >
                  ×
                </button>
              </div>

              {error && (
                <p className="auth-error admin-message" role="alert">
                  {error}
                </p>
              )}

              <form className="admin-form" onSubmit={submitProduct}>
                <label htmlFor="admin-product-name">Product name</label>
                <input
                  id="admin-product-name"
                  name="name"
                  value={productForm.name}
                  maxLength={160}
                  required
                  autoFocus
                  onChange={updateProductField}
                />

                <label htmlFor="admin-product-description">Description</label>
                <textarea
                  id="admin-product-description"
                  name="description"
                  value={productForm.description}
                  maxLength={5000}
                  rows={4}
                  required
                  onChange={updateProductField}
                />

                <label className="admin-upload-label" htmlFor="admin-product-upload">
                  Product images
                </label>
                <input
                  id="admin-product-upload"
                  className="admin-file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={isUploadingImages}
                  onChange={handleImageSelection}
                />
                <label
                  className="button button-outline admin-file-picker"
                  htmlFor="admin-product-upload"
                >
                  Choose image files
                </label>
                <p className="auth-field-hint">
                  Select JPEG, PNG, or WebP files (up to 5 MB each). Upload them
                  now, or save the product to upload and save them together.
                  You can add up to 8 images per product.
                </p>
                {selectedFiles.length > 0 && (
                  <div className="admin-selected-images" aria-live="polite">
                    <p>
                      {selectedFiles.length} image
                      {selectedFiles.length === 1 ? "" : "s"} selected
                    </p>
                    <ul>
                      {selectedFiles.map((file, index) => (
                        <li key={`${file.name}-${file.lastModified}-${index}`}>
                          <span>
                            {file.name} · {Math.max(1, Math.round(file.size / 1024))} KB
                          </span>
                          <button
                            className="admin-text-button admin-delete-button"
                            type="button"
                            onClick={() => removeSelectedFile(file)}
                            aria-label={`Remove selected image ${file.name}`}
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                    <button
                      className="button button-primary admin-upload-button"
                      type="button"
                      disabled={isUploadingImages}
                      onClick={uploadSelectedImages}
                    >
                      {isUploadingImages
                        ? "Uploading images…"
                        : "Upload selected images"}
                    </button>
                  </div>
                )}
                {productForm.images.length > 0 && (
                  <ul className="admin-image-list" aria-label="Uploaded product images">
                    {productForm.images.map((image, index) => (
                      <li key={`${image}-${index}`}>
                        <img src={image} alt={`Product image ${index + 1}`} />
                        <button
                          className="admin-text-button admin-delete-button"
                          type="button"
                          onClick={() => removeUploadedImage(index)}
                          aria-label={`Remove product image ${index + 1}`}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {productForm.images.length === 0 && selectedFiles.length === 0 && (
                  <p className="auth-field-hint">
                    No images added yet. Choose a file to see it listed here.
                  </p>
                )}

                <div className="admin-form-grid">
                  <div>
                    <label htmlFor="admin-product-price">Price (₹)</label>
                    <input
                      id="admin-product-price"
                      name="price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={productForm.price}
                      required
                      onChange={updateProductField}
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-product-discount">Discount price (₹)</label>
                    <input
                      id="admin-product-discount"
                      name="discountPrice"
                      type="number"
                      min="0"
                      step="0.01"
                      value={productForm.discountPrice}
                      onChange={updateProductField}
                    />
                  </div>
                </div>

                <label htmlFor="admin-product-category">Category</label>
                <select
                  id="admin-product-category"
                  name="category"
                  value={productForm.category}
                  required
                  onChange={updateProductField}
                >
                  <option value="">Choose a category</option>
                  {categories.find(
                    (category) =>
                      category._id === productForm.category &&
                      !category.isActive,
                  ) && (
                    <option value={productForm.category} disabled>
                      Hidden category — choose an active one
                    </option>
                  )}
                  {activeCategories.map((category) => (
                    <option key={category._id} value={category._id}>
                      {category.name}
                    </option>
                  ))}
                </select>

                <div className="admin-form-grid">
                  <div>
                    <label htmlFor="admin-product-stock">Stock quantity</label>
                    <input
                      id="admin-product-stock"
                      name="stock"
                      type="number"
                      min="0"
                      step="1"
                      value={productForm.stock}
                      required
                      onChange={updateProductField}
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-product-size">Size</label>
                    <input
                      id="admin-product-size"
                      name="size"
                      maxLength={80}
                      value={productForm.size}
                      onChange={updateProductField}
                    />
                  </div>
                </div>

                <label htmlFor="admin-product-colors">
                  Available colours (comma-separated)
                </label>
                <input
                  id="admin-product-colors"
                  name="availableColors"
                  value={productForm.availableColors}
                  onChange={updateProductField}
                />

                <label htmlFor="admin-product-availability">Availability</label>
                <select
                  id="admin-product-availability"
                  name="availability"
                  value={productForm.availability}
                  onChange={updateProductField}
                >
                  <option value="available">Available</option>
                  <option value="out_of_stock">Out of stock</option>
                  <option value="made_to_order">Made to order</option>
                </select>

                <div className="admin-dialog-actions">
                  <button
                    className="button button-outline"
                    type="button"
                    disabled={isSavingProduct || isUploadingImages}
                    onClick={closeProductDialog}
                  >
                    Cancel
                  </button>
                  <button
                    className="button button-primary admin-submit"
                    type="submit"
                    disabled={
                      isSavingProduct ||
                      isUploadingImages ||
                      activeCategories.length === 0 ||
                      (productForm.images.length === 0 && selectedFiles.length === 0)
                    }
                  >
                    {isSavingProduct
                      ? "Saving…"
                      : editingProductId
                        ? "Save product"
                        : "Add product"}
                  </button>
                </div>
                {activeCategories.length === 0 && (
                  <p className="auth-field-hint">
                    Add an active category before creating products.
                  </p>
                )}
                {productForm.images.length === 0 && selectedFiles.length === 0 && (
                  <p className="auth-field-hint">
                    Add at least one image before saving this product.
                  </p>
                )}
              </form>
            </dialog>

              <section className="admin-panel admin-products-panel">
            <div className="admin-panel-heading">
              <div>
                <p className="auth-kicker">Inventory</p>
                <h2>Products</h2>
              </div>
              <div className="admin-product-list-actions">
                {pagination && (
                  <span className="admin-product-count">
                    {pagination.total} total
                  </span>
                )}
                <button
                  className="button button-primary"
                  type="button"
                  onClick={openNewProductDialog}
                >
                  Add product
                </button>
              </div>
            </div>
            {products.length === 0 ? (
              <p className="admin-empty">
                No products yet. Use Add product to create your first one.
              </p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Availability</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product._id}>
                        <td>
                          <div className="admin-product-cell">
                            <img src={product.images?.[0]} alt="" loading="lazy" />
                            <strong>{product.name}</strong>
                          </div>
                        </td>
                        <td>{product.category?.name || "Category unavailable"}</td>
                        <td>{formatCurrency(product.discountPrice ?? product.price)}</td>
                        <td>{product.stock}</td>
                        <td>{product.availability.replaceAll("_", " ")}</td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              className="admin-text-button"
                              type="button"
                              onClick={() => startProductEdit(product)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-text-button admin-delete-button"
                              type="button"
                              onClick={() => removeProduct(product)}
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
            {pagination?.pages > 1 && (
              <nav className="admin-pagination" aria-label="Product management pages">
                <button
                  className="button button-outline"
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <span>Page {pagination.page} of {pagination.pages}</span>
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
              </section>
            </section>
          </>
          ) : (
            <>
              <AdminReportDownload />
              {stats && (
                <AdminDashboardGraphs
                  stats={stats}
                  salesRange={salesRange}
                  onSalesRangeChange={setSalesRange}
                  onResetSalesRange={() => setSalesRange("all_time")}
                  onDownloadSalesReport={downloadSalesReport}
                  isDownloadingSalesReport={isDownloadingSalesReport}
                />
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
