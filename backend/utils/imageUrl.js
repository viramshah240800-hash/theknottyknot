const imageProtocols = new Set(["http:", "https:"]);
const localProductImagePattern =
  /^\/uploads\/products\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}\.(?:jpg|png|webp)$/i;
const braceletGridFsImagePattern =
  /^\/api\/bracelets\/images\/(?:[a-f\d]{24}|assets\/reguler-bracelet-base\.svg)$/i;
const braceletGridFsFilePattern = /^\/api\/bracelets\/images\/[a-f\d]{24}$/i;

export function isValidImageUrl(value) {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > 2048 ||
    /[\u0000-\u001f]/.test(value)
  ) {
    return false;
  }

  const imageUrl = value.trim();
  if (localProductImagePattern.test(imageUrl)) {
    return true;
  }

  if (braceletGridFsImagePattern.test(imageUrl)) {
    return true;
  }

  try {
    return imageProtocols.has(new URL(imageUrl).protocol);
  } catch {
    return false;
  }
}

export function isValidBraceletGridFsImageUrl(value) {
  return typeof value === "string" && braceletGridFsFilePattern.test(value.trim());
}
