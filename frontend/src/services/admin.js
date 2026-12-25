import api from "./api.js";

export async function getAdminDashboard(signal, salesRange = "all_time") {
  const { data } = await api.get("/admin/dashboard", {
    params: { salesRange },
    signal,
  });
  return data.stats;
}

export async function getAdminReport(params) {
  try {
    const { data } = await api.get("/admin/reports/orders", {
      params,
      responseType: "blob",
    });
    return data;
  } catch (error) {
    if (error.response?.data instanceof Blob) {
      const responseText = await error.response.data.text();
      let message = "The report could not be downloaded.";

      if (responseText) {
        try {
          const responseData = JSON.parse(responseText);
          if (typeof responseData.message === "string") {
            message = responseData.message;
          }
        } catch (parseError) {
          if (!(parseError instanceof SyntaxError)) {
            throw parseError;
          }
        }
      }

      throw new Error(message);
    }

    throw error;
  }
}

export async function getAdminProducts(params, signal) {
  const { data } = await api.get("/admin/products", { params, signal });
  return data;
}

export async function getAdminCategories(signal) {
  const { data } = await api.get("/admin/categories", { signal });
  return data.categories;
}

export async function saveAdminProduct(productId, details) {
  const { data } = productId
    ? await api.put(`/admin/products/${productId}`, details)
    : await api.post("/admin/products", details);
  return data.product;
}

export async function deleteAdminProduct(productId) {
  const { data } = await api.delete(`/admin/products/${productId}`);
  return data;
}

export async function saveAdminCategory(categoryId, details) {
  const { data } = categoryId
    ? await api.put(`/admin/categories/${categoryId}`, details)
    : await api.post("/admin/categories", details);
  return data.category;
}

export async function deleteAdminCategory(categoryId) {
  const { data } = await api.delete(`/admin/categories/${categoryId}`);
  return data;
}

export async function uploadAdminImages(files) {
  const formData = new FormData();
  files.forEach((file) => formData.append("images", file));
  const { data } = await api.post("/admin/uploads/images", formData, {
    headers: { "Content-Type": undefined },
  });
  return data.images;
}

export async function getAdminOrders(signal) {
  const { data } = await api.get("/admin/orders", { signal });
  return data.orders;
}

export async function updateAdminOrderStatus(orderId, status) {
  const { data } = await api.put(`/admin/orders/${orderId}/status`, { status });
  return data.order;
}
