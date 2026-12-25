import api from "./api.js";

export async function getAdminCharms(signal) {
  const { data } = await api.get("/admin/bracelet-builder/charms", { signal });
  return data.charms;
}

export async function saveAdminCharm(charmId, details) {
  const { data } = charmId
    ? await api.put(`/admin/bracelet-builder/charms/${charmId}`, details)
    : await api.post("/admin/bracelet-builder/charms", details);
  return data.charm;
}

export async function uploadAdminBraceletImage(file) {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await api.post(
    "/admin/bracelet-builder/images",
    formData,
    { headers: { "Content-Type": undefined } },
  );
  return data.image;
}

export async function deleteAdminCharm(charmId) {
  const { data } = await api.delete(`/admin/bracelet-builder/charms/${charmId}`);
  return data;
}

export async function getAdminBraceletOrders(signal) {
  const { data } = await api.get("/admin/bracelet-builder/orders", { signal });
  return data.orders;
}

export async function saveAdminBraceletOrder(orderId, details) {
  const { data } = await api.put(
    `/admin/bracelet-builder/orders/${orderId}`,
    details,
  );
  return data.order;
}
