import api from "./api.js";

export async function createRazorpayOrder(details) {
  const { data } = await api.post("/orders/razorpay", details);
  return data;
}

export async function createManualPaidProductOrder(details) {
  const { data } = await api.post("/orders/manual-payment", details);
  return data;
}

export async function verifyRazorpayPayment(details) {
  const { data } = await api.post("/orders/razorpay/verify", details);
  return data;
}

export async function getMyOrders(signal) {
  const { data } = await api.get("/orders/mine", { signal });
  return data.orders;
}

export async function getMyOrder(orderId, signal) {
  const { data } = await api.get(`/orders/${orderId}`, { signal });
  return data.order;
}

