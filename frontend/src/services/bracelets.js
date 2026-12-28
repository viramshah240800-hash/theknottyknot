import api from "./api.js";

export async function getBraceletOptions(signal) {
  const { data } = await api.get("/bracelets", { signal });
  return data;
}
