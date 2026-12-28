import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext.jsx";
import { getMyCart, saveMyCart } from "../services/cart.js";

const storageKey = "the-knotty-knot-cart";
const ownerStorageKey = "the-knotty-knot-cart-owner";
const CartContext = createContext(null);

function getBraceletId(bracelet) {
  return JSON.stringify({
    styleId: bracelet.styleId,
    charmIds: bracelet.charmIds,
    charmPositions: bracelet.charmPositions,
    wristSize: bracelet.wristSize || "",
    notes: bracelet.notes || "",
  });
}

function getCartItemKey(item) {
  if (item.kind === "bracelet" || item.bracelet) {
    return `bracelet:${item.braceletId || getBraceletId(item.bracelet)}`;
  }
  return `product:${item.productId}:${item.selectedColor || ""}:${item.selectedSize || ""}`;
}

function readSavedCart() {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return [];
    const items = JSON.parse(saved);
    if (!Array.isArray(items)) return [];
    return items.filter(
      (item) =>
        item &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0 &&
        item.quantity <= 20 &&
        typeof item.name === "string" &&
        typeof item.price === "number" &&
        Number.isFinite(item.price) &&
        item.price >= 0 &&
        (item.kind === "bracelet"
          ? item.bracelet &&
            typeof item.bracelet.styleId === "string" &&
            Array.isArray(item.bracelet.charmIds)
          : typeof item.productId === "string"),
    );
  } catch (error) {
    console.error("Could not load the saved shopping bag.", error);
    return [];
  }
}

function mergeCartItems(remoteItems, localItems) {
  const merged = new Map();
  for (const item of remoteItems) {
    merged.set(getCartItemKey(item), item);
  }
  for (const item of localItems) {
    const key = getCartItemKey(item);
    const existing = merged.get(key);
    merged.set(
      key,
      existing
        ? { ...existing, quantity: Math.min(20, existing.quantity + item.quantity) }
        : item,
    );
  }
  return [...merged.values()];
}

export function CartProvider({ children }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const userId = user?._id || "";
  const [items, setItems] = useState(readSavedCart);
  const [cartOwnerId, setCartOwnerId] = useState(() => {
    try {
      return window.localStorage.getItem(ownerStorageKey) || "";
    } catch (error) {
      console.error("Could not read the shopping bag owner.", error);
      return "";
    }
  });
  const [loadedUserId, setLoadedUserId] = useState("");
  const [syncError, setSyncError] = useState("");
  const [syncAttempt, setSyncAttempt] = useState(0);
  const saveQueue = useRef(Promise.resolve());

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
      if (cartOwnerId) {
        window.localStorage.setItem(ownerStorageKey, cartOwnerId);
      } else {
        window.localStorage.removeItem(ownerStorageKey);
      }
    } catch (error) {
      console.error("Could not save the shopping bag.", error);
    }
  }, [items, cartOwnerId]);

  useEffect(() => {
    if (isAuthLoading) {
      return undefined;
    }
    if (!userId) {
      setLoadedUserId("");
      setSyncError("");
      if (cartOwnerId) {
        setItems([]);
        setCartOwnerId("");
      }
      return undefined;
    }
    const controller = new AbortController();
    getMyCart(controller.signal)
      .then((remoteItems) => {
        setItems((current) => {
          if (cartOwnerId === userId) {
            return remoteItems.length > 0 ? remoteItems : current;
          }
          if (!cartOwnerId) {
            return mergeCartItems(remoteItems, current);
          }
          return remoteItems;
        });
        setCartOwnerId(userId);
        setLoadedUserId(userId);
        setSyncError("");
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setSyncError(
            error.response?.data?.message ||
              "Your saved bag could not be loaded from your account.",
          );
        }
      });
    return () => controller.abort();
  }, [userId, isAuthLoading, syncAttempt]);

  useEffect(() => {
    if (!userId || loadedUserId !== userId) return undefined;
    const snapshot = items.map((item) => ({
      ...(item.kind === "bracelet"
        ? {
            kind: "bracelet",
            quantity: item.quantity,
            bracelet: {
              styleId: item.bracelet.styleId,
              charmIds: item.bracelet.charmIds,
              charmPositions: item.bracelet.charmPositions,
              wristSize: item.bracelet.wristSize || "",
              notes: item.bracelet.notes || "",
            },
          }
        : {
            kind: "product",
            productId: item.productId,
            quantity: item.quantity,
            selectedColor: item.selectedColor || "",
            selectedSize: item.selectedSize || "",
          }),
    }));
    const timeout = window.setTimeout(() => {
      saveQueue.current = saveQueue.current
        .then(() => saveMyCart(snapshot))
        .then(() => setSyncError(""))
        .catch((error) => {
          setSyncError(
            error.response?.data?.message ||
              "Your bag changes could not be saved to your account.",
          );
        });
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [items, userId, loadedUserId]);

  const visibleItems =
    cartOwnerId && cartOwnerId !== userId ? [] : items;
  const isReady =
    !isAuthLoading &&
    (userId
      ? loadedUserId === userId || Boolean(syncError)
      : !cartOwnerId);

  function retryCartSync() {
    setSyncError("");
    setSyncAttempt((current) => current + 1);
  }

  function addItem(product, selectedColor = "", selectedSize = "") {
    if (!isReady) {
      return;
    }
    const productId = product._id;
    setCartOwnerId(userId);
    setItems((current) => {
      const ownedItems =
        cartOwnerId && cartOwnerId !== userId ? [] : current;
      const existing = ownedItems.find(
        (item) =>
          item.productId === productId &&
          item.selectedColor === selectedColor &&
          item.selectedSize === selectedSize,
      );
      if (existing) {
        return ownedItems.map((item) =>
          item === existing
            ? { ...item, quantity: Math.min(20, item.quantity + 1) }
            : item,
        );
      }

      return [
        ...ownedItems,
        {
          kind: "product",
          productId,
          name: product.name,
          image: product.images?.[0] || "",
          price: product.discountPrice ?? product.price,
          quantity: 1,
          selectedColor,
          selectedSize,
        },
      ];
    });
  }

  function addBraceletItem(item) {
    if (!isReady) {
      return;
    }

    const bracelet = {
      styleId: item.bracelet.styleId,
      charmIds: item.bracelet.charmIds,
      charmPositions: item.bracelet.charmPositions,
      wristSize: item.bracelet.wristSize || "",
      notes: item.bracelet.notes || "",
    };
    const braceletId = getBraceletId(bracelet);
    setCartOwnerId(userId);
    setItems((current) => {
      const ownedItems =
        cartOwnerId && cartOwnerId !== userId ? [] : current;
      const existing = ownedItems.find(
        (entry) => getCartItemKey(entry) === `bracelet:${braceletId}`,
      );
      if (existing) {
        return ownedItems.map((entry) =>
          entry === existing
            ? { ...entry, quantity: Math.min(20, entry.quantity + 1) }
            : entry,
        );
      }

      return [
        ...ownedItems,
        {
          kind: "bracelet",
          braceletId,
          bracelet: {
            ...bracelet,
            charmNames: item.bracelet.charmNames || [],
          },
          name: item.name,
          image: item.image || "",
          price: item.price,
          quantity: 1,
          selectedColor: "",
          selectedSize: "",
        },
      ];
    });
  }

  function updateQuantity(item, quantity) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
      return;
    }
    const targetKey = getCartItemKey(item);
    setCartOwnerId(userId);
    setItems((current) =>
      current.map((item) =>
        getCartItemKey(item) === targetKey ? { ...item, quantity } : item,
      ),
    );
  }

  function removeItem(item) {
    const targetKey = getCartItemKey(item);
    setCartOwnerId(userId);
    setItems((current) =>
      current.filter((entry) => getCartItemKey(entry) !== targetKey),
    );
  }

  function clearCart() {
    setCartOwnerId(userId);
    setItems([]);
  }

  const itemCount = visibleItems.reduce((total, item) => total + item.quantity, 0);
  const subtotal = visibleItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  return (
    <CartContext.Provider
      value={{
        items: visibleItems,
        itemCount,
        subtotal,
        isReady,
        addItem,
        addBraceletItem,
        updateQuantity,
        removeItem,
        clearCart,
        syncError,
        retryCartSync,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) {
    throw new Error("useCart must be used inside CartProvider.");
  }
  return cart;
}
