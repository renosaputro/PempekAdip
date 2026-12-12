import { useMemo, useState } from "react";
import PageHeader from "../components/PageHeader.jsx";
import MenuCard from "../components/MenuCard.jsx";
import CateringBanner from "../components/CateringBanner.jsx";
import SplitWords from "../components/SplitWords.jsx";
import TLink from "../components/TLink.jsx";
import { CATEGORIES } from "../data.js";
import { useMenus } from "../hooks/useMenus.js";

export default function Menu() {
  const { menus, loading, refresh } = useMenus();
  const [cat, setCat] = useState("Semua");
  const [search, setSearch] = useState("");

  const trimmedQuery = search.trim().toLowerCase();

  const items = useMemo(() => {
    return menus.filter((m) => {
      const matchCat = cat === "Semua" || m.cat === cat;
      if (!matchCat) return false;
      if (!trimmedQuery) return true;
      const haystack = `${m.name} ${m.desc || ""} ${m.cat || ""} ${m.tag || ""}`.toLowerCase();
      return haystack.includes(trimmedQuery);
    });
  }, [menus, cat, trimmedQuery]);

  return (
    <>
      <PageHeader
        eyebrow="Menu"
        title="Pilih *pempek* favoritmu"
        subtitle="Semua menu dibuat segar setiap hari. Tambahkan ke keranjang lalu checkout langsung di website."
      />

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
        {/* Bilah Pencarian Menu */}
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md lg:max-w-lg">
            <label htmlFor="menu-search" className="sr-only">
              Cari menu pempek
            </label>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-cuko/45"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </span>
            <input
              id="menu-search"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pempek, tekwan, paket..."
              className="min-h-[48px] w-full rounded-full border border-cuko/15 bg-white py-3 pl-12 pr-12 text-sm text-cuko shadow-xs outline-none transition placeholder:text-cuko/45 focus:border-gofood focus:ring-2 focus:ring-gofood/15"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-cuko/55 transition hover:bg-sand hover:text-cuko"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-cuko/60 sm:justify-end">
            <span>
              Menampilkan <strong className="text-cuko">{items.length}</strong> menu
              {trimmedQuery ? ` untuk "${search.trim()}"` : ""}
            </span>
            {loading && (
              <span className="inline-flex items-center gap-1.5 text-cuko/55">
                <span className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-gofood border-t-transparent" />
                Memperbarui...
              </span>
            )}
          </div>
        </div>

        {/* Filter Kategori */}
        <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:gap-3 sm:px-0">
          {CATEGORIES.map((c) => {
            const count = c === "Semua" ? menus.length : menus.filter((m) => m.cat === c).length;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`min-h-[44px] shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition-all duration-200 ${
                  cat === c
                    ? "bg-cuko text-cream shadow-md shadow-cuko/20"
                    : "bg-sand/80 text-cuko/75 hover:bg-sand hover:text-cuko"
                }`}
              >
                {c}
                <span className={`ml-2 text-xs ${cat === c ? "text-amber" : "text-cuko/45"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Grid Produk (tampil langsung tanpa tertahan animasi scroll) */}
        {items.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-cuko/10 bg-white px-6 py-14 text-center shadow-xs">
            <h2 className="font-display text-2xl font-black text-cuko">
              Menu tidak ditemukan
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-cuko/65">
              {trimmedQuery
                ? `Belum ada menu yang cocok dengan kata "${search.trim()}". Coba kata kunci lain atau lihat semua kategori.`
                : "Daftar menu di kategori ini sedang kosong."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {(trimmedQuery || cat !== "Semua") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCat("Semua");
                  }}
                  className="min-h-[44px] rounded-full bg-gofood px-6 py-2.5 text-sm font-bold text-white transition hover:bg-gofood-dark"
                >
                  Tampilkan Semua Menu
                </button>
              )}
              <button
                type="button"
                onClick={refresh}
                className="min-h-[44px] rounded-full border border-cuko/20 bg-white px-6 py-2.5 text-sm font-bold text-cuko transition hover:border-cuko"
              >
                Muat Ulang Menu
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:mt-8 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7">
            {items.map((m) => (
              <MenuCard key={m.id} item={m} reveal={false} />
            ))}
          </div>
        )}
      </section>

      <CateringBanner />

      <section className="px-4 pb-16 pt-4 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
        <div
          data-reveal="scale"
          className="grain relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-cuko px-6 py-10 text-center text-cream sm:rounded-[2.5rem] sm:px-8 sm:py-14"
        >
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-gofood/40 blur-3xl" />
          <SplitWords
            text="Sudah tahu mau pesan *apa*?"
            className="relative font-display text-3xl font-black sm:text-5xl"
          />
          <p className="relative mx-auto mt-4 max-w-md text-sm text-cream/70 sm:text-base">
            Cek keranjang belanjamu, pilih ambil di tempat atau kirim ke alamat, lalu selesaikan pembayaran dengan mudah.
          </p>
          <div className="relative mt-7 sm:mt-8">
            <TLink
              to="/keranjang"
              className="btn-shine inline-flex min-h-[48px] items-center gap-2 rounded-full bg-gofood px-8 py-3.5 text-base font-bold text-white shadow-xl shadow-gofood/30 transition hover:-translate-y-0.5 hover:bg-gofood-dark"
            >
              Buka Keranjang Saya
            </TLink>
          </div>
        </div>
      </section>
    </>
  );
}
