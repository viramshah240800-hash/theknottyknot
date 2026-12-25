import api from "./api.js";

export async function getBranding(signal) {
  const { data } = await api.get("/branding", { signal });
  return data;
}

export async function uploadAdminLogo(file) {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await api.post("/admin/branding/logo", formData, {
    headers: { "Content-Type": undefined },
  });
  return data.logoUrl;
}

export async function uploadAdminCarousel(files) {
  const formData = new FormData();
  files.forEach((file) => formData.append("images", file));
  const { data } = await api.post("/admin/branding/carousel", formData, {
    headers: { "Content-Type": undefined },
  });
  return data.carouselImages;
}

export async function replaceAdminCarouselImage(index, file) {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await api.put(
    `/admin/branding/carousel/${index}`,
    formData,
    {
      headers: { "Content-Type": undefined },
    },
  );
  return data.carouselImages;
}

export async function addAdminCarouselImage(file) {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await api.post("/admin/branding/carousel/image", formData, {
    headers: { "Content-Type": undefined },
  });
  return data.carouselImages;
}

export async function deleteAdminCarouselImage(index) {
  const { data } = await api.delete(`/admin/branding/carousel/${index}`);
  return data.carouselImages;
}
