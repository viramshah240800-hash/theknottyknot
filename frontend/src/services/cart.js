import api from "./api.js";

export async function getMyCart(signal) {
  const { data } = await api.get("/cart", { signal });
  return data.items;
}

export async function saveMyCart(items) {
  const { data } = await api.put("/cart", { items });
  return data.items;
}
