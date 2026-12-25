import api from "./api.js";

export async function getMyNotifications(signal) {
  const { data } = await api.get("/notifications", { signal });
  return data.notifications;
}

export async function clearMyNotifications() {
  const { data } = await api.delete("/notifications");
  return data;
}
