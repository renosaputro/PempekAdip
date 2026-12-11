import { useCallback, useEffect, useState } from "react";
import { images, MENU as FALLBACK_MENU } from "../data.js";

const IMAGE_MAP = {
  hero: images.hero,
  lenjer: images.lenjer,
  tekwan: images.tekwan,
  kitchen: images.kitchen,
};

export function resolveMenuImage(imgKey) {
  if (!imgKey) return images.hero;
  if (IMAGE_MAP[imgKey]) return IMAGE_MAP[imgKey];
  if (imgKey.startsWith("http://") || imgKey.startsWith("https://") || imgKey.startsWith("/") || imgKey.startsWith("data:")) {
    return imgKey;
  }
  return images.hero;
}

function normalizeMenu(item) {
  return {
    ...item,
    img: item.img || resolveMenuImage(item.imgKey),
    stock: typeof item.stock === "number" ? item.stock : 25,
  };
}

/**
 * Hook untuk mengambil daftar menu LIVE dari Express + MySQL (/api/menus).
 * Jika server/MySQL belum dinyalakan, otomatis fallback ke data statis agar halaman publik tetap tampil rapi.
 */
export function useMenus() {
  const [menus, setMenus] = useState(() => FALLBACK_MENU.map(normalizeMenu));
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState("fallback"); // "database" | "fallback"

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/menus");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data?.menus)) {
        setMenus(data.menus.map(normalizeMenu));
        setSource("database");
      }
    } catch {
      setSource("fallback");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { menus, loading, source, refresh };
}
