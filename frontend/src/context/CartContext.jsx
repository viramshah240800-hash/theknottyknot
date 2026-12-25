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

function readSavedCart() {
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return [];
    const items = JSON.parse(saved);
    if (!Array.isArray(items)) return [];
    return items.filter(
      (item) =>
        item &&
        typeof item.productId === "string" &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0 &&
        item.quantity <= 20 &&
        typeof item.name === "string" &&
        typeof item.price === "number" &&
        Number.isFinite(item.price) &&
        item.price >= 0,
    );
  } catch (error) {
    console.error("Could not load the saved shopping bag.", error);
    return [];
  }
}

function mergeCartItems(remoteItems, localItems) {
  const merged = new Map();
  for (const item of remoteItems) {
    merged.set(
      `${item.productId}:${item.selectedColor}:${item.selectedSize}`,
      item,
    );
  }
  for (const item of localItems) {
    const key = `${item.productId}:${item.selectedColor}:${item.selectedSize}`;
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
  const { user } = useAuth();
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
    if (!userId) {
      setLoadedUserId("");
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
  }, [userId, syncAttempt]);

  useEffect(() => {
    if (!userId || loadedUserId !== userId) return undefined;
    const snapshot = items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      selectedColor: item.selectedColor || "",
      selectedSize: item.selectedSize || "",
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

  function retryCartSync() {
    setSyncError("");
    setSyncAttempt((current) => current + 1);
  }

  function addItem(product, selectedColor = "", selectedSize = "") {
    const productId = product._id;
    setCartOwnerId(userId);
    setItems((current) => {
      const existing = current.find(
        (item) =>
          item.productId === productId &&
          item.selectedColor === selectedColor &&
          item.selectedSize === selectedSize,
      );
      if (existing) {
        return current.map((item) =>
          item === existing ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }

      return [
        ...current,
        {
          productId,
          name: product.name,
          image: product.images?.[0] || "",
          price: product.discountPrice ?? product.price,
          quantity: 1,
          selectedColor,
          selectedSize,
          orderMode: product.orderMode || "payment",
        },
      ];
    });
  }

  function updateQuantity(productId, selectedColor, selectedSize, quantity) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) {
      return;
    }
    setCartOwnerId(userId);
    setItems((current) =>
      current.map((item) =>
        item.productId === productId &&
        item.selectedColor === selectedColor &&
        item.selectedSize === selectedSize
          ? { ...item, quantity }
          : item,
      ),
    );
  }

  function removeItem(productId, selectedColor, selectedSize) {
    setCartOwnerId(userId);
    setItems((current) =>
      current.filter(
        (item) =>
          item.productId !== productId ||
          item.selectedColor !== selectedColor ||
          item.selectedSize !== selectedSize,
      ),
    );
  }

  function clearCart() {
    setCartOwnerId(userId);
    setItems([]);
  }

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        addItem,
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
