import { useCallback, useEffect, useState } from "react";
import { images, MENU as FALLBACK_MENU } from "../data.js";

const CACHE_KEY = "pempek_adip_menus_cache_v1";

const IMAGE_MAP = {
  hero: images.hero,
  lenjer: images.lenjer,
  tekwan: images.tekwan,
  kitchen: images.kitchen,
};

export function resolveMenuImage(imgKey) {
  if (!imgKey) return images.hero;
  if (IMAGE_MAP[imgKey]) return IMAGE_MAP[imgKey];
  if (
    imgKey.startsWith("http://") ||
    imgKey.startsWith("https://") ||
    imgKey.startsWith("/") ||
    imgKey.startsWith("data:")
  ) {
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

let memoryMenusCache = null;

function readInitialMenus() {
  if (Array.isArray(memoryMenusCache) && memoryMenusCache.length > 0) {
    return memoryMenusCache;
  }
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryMenusCache = parsed.map(normalizeMenu);
        return memoryMenusCache;
      }
    }
  } catch {
    // ignore storage errors
  }
  return FALLBACK_MENU.map(normalizeMenu);
}

/**
 * Mengambil daftar menu dari server dengan cache instan (stale-while-revalidate)
 * agar halaman Menu langsung tampil tanpa menunggu atau blank.
 */
export function useMenus() {
  const [menus, setMenus] = useState(readInitialMenus);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState(() => (memoryMenusCache ? "database" : "fallback"));

  const refresh = useCallback(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    setLoading(true);
    try {
      const res = await fetch("/api/menus", { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data?.menus) && data.menus.length > 0) {
        const normalized = data.menus.map(normalizeMenu);
        memoryMenusCache = normalized;
        setMenus(normalized);
        setSource("database");
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(data.menus));
        } catch {
          // ignore quota errors
        }
      }
    } catch {
      // Tetap gunakan cache / fallback agar daftar menu selalu tampil
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { menus, loading, source, refresh };
}
