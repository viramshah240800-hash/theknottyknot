import api from "./api.js";

export async function getCategories(signal) {
  const { data } = await api.get("/categories", { signal });
  return data.categories;
}

export async function getProducts(params, signal) {
  const { data } = await api.get("/products", { params, signal });
  return data;
}

export async function getProductById(id, signal) {
  const { data } = await api.get(`/products/${id}`, { signal });
  return data.product;
}
