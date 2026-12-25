import api from "./api.js";

export async function getBraceletOptions(signal) {
  const { data } = await api.get("/bracelets", { signal });
  return data;
}

export async function submitBraceletOrder(details) {
  const { data } = await api.post("/bracelets/orders", details);
  return data.order;
}

export async function getMyBraceletOrders(signal) {
  const { data } = await api.get("/bracelets/orders/mine", { signal });
  return data.orders;
}
