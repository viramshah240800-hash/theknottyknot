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
  orderMode: "payment",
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
    orderMode: form.orderMode,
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
          <label htmlFor="admin-site-logo">Choose a new logo</label>
          <input
            id="admin-site-logo"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectFile}
          />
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
              <label htmlFor={`admin-carousel-replace-${index}`}>
                Replace image {index + 1}
              </label>
              <input
                id={`admin-carousel-replace-${index}`}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => selectReplacementFile(index, event)}
              />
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
          <label htmlFor="admin-homepage-carousel-add">
            Add one image
          </label>
          <input
            id="admin-homepage-carousel-add"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectAddFile}
          />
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
          <label htmlFor="admin-homepage-carousel">
            Choose replacement images
          </label>
          <input
            id="admin-homepage-carousel"
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={selectFiles}
          />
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
          Includes paid sales, product orders, customer and delivery details,
          and bracelet requests for the selected dates. CSV files open in Excel.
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

  async function submitProduct(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSavingProduct(true);

    try {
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
      setProductForm(emptyProduct);
      setSelectedFiles([]);
      setEditingProductId("");
      setNotice(editingProductId ? "Product updated." : "Product added.");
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
      orderMode: product.orderMode || "payment",
    });
    setSelectedFiles([]);
    setNotice("");
    setError("");
    document.getElementById("admin-product-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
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
        <div className="admin-heading-actions">
          {showProductManagement && (
            <button
              className="button button-primary"
              type="button"
              onClick={() => setShowProductManagement(false)}
            >
              Back to dashboard
            </button>
          )}
          {!showProductManagement && (
            <>
              <Link className="button button-primary" to="/admin/logo">
                Change site logo
              </Link>
              <Link className="button button-outline" to="/admin/carousel">
                Manage carousel
              </Link>
            </>
          )}
          <Link className="button button-outline" to="/admin/categories">
            Manage categories
          </Link>
          <Link className="button button-outline" to="/admin/orders">
            Product orders
          </Link>
          <Link className="button button-outline" to="/admin/bracelets">
            Bracelet charms &amp; requests
          </Link>
        </div>
      </header>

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
                <span>Pending orders</span>
                <strong>{stats.pendingOrders}</strong>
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
            <div className="admin-catalog-action">
              <button
                className="button button-primary"
                type="button"
                onClick={() => setShowProductManagement(true)}
              >
                Manage catalogue
              </button>
            </div>
          )}

          {showProductManagement ? (
          <>
            <section className="admin-layout admin-product-layout">
            <div className="admin-panel" id="admin-product-form">
              <div className="admin-panel-heading">
                <div>
                  <p className="auth-kicker">Product catalogue</p>
                  <h2>{editingProductId ? "Edit product" : "Add a product"}</h2>
                </div>
                {editingProductId && (
                  <button
                    className="admin-text-button"
                    type="button"
                    onClick={() => {
                      setEditingProductId("");
                      setProductForm(emptyProduct);
                      setSelectedFiles([]);
                    }}
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <form className="admin-form" onSubmit={submitProduct}>
                <label htmlFor="admin-product-name">Product name</label>
                <input
                  id="admin-product-name"
                  name="name"
                  value={productForm.name}
                  maxLength={160}
                  required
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

                <label htmlFor="admin-product-order-mode">Checkout behavior</label>
                <select
                  id="admin-product-order-mode"
                  name="orderMode"
                  value={productForm.orderMode}
                  onChange={updateProductField}
                >
                  <option value="payment">Payment required (crochet items)</option>
                  <option value="request">Send request to admin (bracelets)</option>
                </select>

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
            </div>

              <section className="admin-panel admin-products-panel">
            <div className="admin-panel-heading">
              <div>
                <p className="auth-kicker">Inventory</p>
                <h2>Products</h2>
              </div>
              {pagination && (
                <span className="admin-product-count">{pagination.total} total</span>
              )}
            </div>
            {products.length === 0 ? (
              <p className="admin-empty">
                No products yet. Add your first product above.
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
                      <th>Checkout</th>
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
                        <td>{product.orderMode === "request" ? "Admin request" : "Payment"}</td>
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
