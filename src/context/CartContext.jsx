import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { resolveMenuImage } from "../hooks/useMenus.js";

const CART_STORAGE_KEY = "pempek_adip_cart_v1";
const SESSION_STORAGE_KEY = "pempek_adip_customer_session_v1";

const CartContext = createContext(null);

function getOrCreateCustomerSession() {
  try {
    let id = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!id) {
      id = `cust-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(SESSION_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `cust-temp-${Date.now()}`;
  }
}

export function CartProvider({ children }) {
  const [customerSession] = useState(() => getOrCreateCustomerSession());
  const [items, setItems] = useState(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [unpaidCount, setUnpaidCount] = useState(0);
  const [cartToast, setCartToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const refreshOrderCounts = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders?session=${encodeURIComponent(customerSession)}`);
      if (!res.ok) return;
      const data = await res.json();
      const orders = Array.isArray(data?.orders) ? data.orders : [];
      setUnpaidCount(orders.filter((o) => o.status === "unpaid").length);
    } catch {
      // ignore offline
    }
  }, [customerSession]);

  useEffect(() => {
    refreshOrderCounts();
  }, [refreshOrderCounts]);

  const notifyCart = useCallback((message) => {
    setCartToast(message);
    setTimeout(() => {
      setCartToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  const addToCart = useCallback(
    (menu, qty = 1) => {
      const maxStock = typeof menu.stock === "number" ? menu.stock : 99;
      if (maxStock <= 0) return;

      setItems((prev) => {
        const idx = prev.findIndex((i) => i.id === menu.id);
        if (idx >= 0) {
          const next = [...prev];
          const newQty = Math.min(maxStock, next[idx].qty + qty);
          next[idx] = {
            ...next[idx],
            name: menu.name,
            price: Number(menu.price),
            stock: maxStock,
            imgKey: menu.imgKey || next[idx].imgKey || "hero",
            img: menu.img || resolveMenuImage(menu.imgKey),
            qty: newQty,
            selected: true,
          };
          return next;
        }
        return [
          ...prev,
          {
            id: menu.id,
            name: menu.name,
            price: Number(menu.price),
            stock: maxStock,
            imgKey: menu.imgKey || "hero",
            img: menu.img || resolveMenuImage(menu.imgKey),
            qty: Math.min(maxStock, qty),
            selected: true,
          },
        ];
      });
      notifyCart(`${menu.name} ditambahkan ke keranjang`);
    },
    [notifyCart]
  );

  const updateQty = useCallback((id, nextQty) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const clamped = Math.max(0, Math.min(item.stock || 99, nextQty));
          return { ...item, qty: clamped };
        })
        .filter((item) => item.qty > 0)
    );
  }, []);

  const toggleSelect = useCallback((id) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  }, []);

  const toggleSelectAll = useCallback((checked) => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: checked })));
  }, []);

  const removeItem = useCallback((id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Dipanggil HANYA ketika user klik "Buat Pesanan" dan pesanan berhasil terbuat di server
  const removeSelectedItems = useCallback(() => {
    setItems((prev) => prev.filter((item) => !item.selected));
  }, []);

  const totalCount = useMemo(() => items.reduce((sum, i) => sum + i.qty, 0), [items]);
  const selectedItems = useMemo(() => items.filter((i) => i.selected), [items]);
  const selectedCount = useMemo(
    () => selectedItems.reduce((sum, i) => sum + i.qty, 0),
    [selectedItems]
  );
  const selectedSubtotal = useMemo(
    () => selectedItems.reduce((sum, i) => sum + i.price * i.qty, 0),
    [selectedItems]
  );

  const value = {
    customerSession,
    items,
    selectedItems,
    totalCount,
    selectedCount,
    selectedSubtotal,
    unpaidCount,
    refreshOrderCounts,
    addToCart,
    updateQty,
    toggleSelect,
    toggleSelectAll,
    removeItem,
    removeSelectedItems,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
      {cartToast && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-[85] -translate-x-1/2 rounded-full bg-cuko/95 px-5 py-2.5 text-xs font-bold text-cream shadow-xl ring-1 ring-amber/40 backdrop-blur-md">
          ✓ {cartToast}
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
