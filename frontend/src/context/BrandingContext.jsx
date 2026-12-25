import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getBranding } from "../services/branding.js";

const defaultLogoUrl = "/assets/the-knotty-knot-logo.jpg";
const defaultCarouselImages = [
  "/uploads/products/0a93a4fb-effb-4dfd-a91f-3c31daf6a1a4.jpg",
  "/uploads/products/crochet-blanket.jpg",
  "/uploads/products/crochet-bird-plushie.png",
];
const BrandingContext = createContext(null);

export function BrandingProvider({ children }) {
  const [logoUrl, setLogoUrl] = useState(defaultLogoUrl);
  const [carouselImages, setCarouselImages] = useState(defaultCarouselImages);
  const [brandingError, setBrandingError] = useState("");

  const refreshBranding = useCallback(async (signal) => {
    const branding = await getBranding(signal);
    setLogoUrl(branding.logoUrl || defaultLogoUrl);
    setCarouselImages(
      branding.carouselImages?.length
        ? branding.carouselImages
        : defaultCarouselImages,
    );
    setBrandingError("");
    return branding;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refreshBranding(controller.signal).catch(() => {
      if (!controller.signal.aborted) {
        setBrandingError("The saved site logo could not be loaded.");
      }
    });
    return () => controller.abort();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider
      value={{ logoUrl, carouselImages, brandingError, refreshBranding }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const branding = useContext(BrandingContext);
  if (!branding) {
    throw new Error("useBranding must be used inside BrandingProvider.");
  }
  return branding;
}
