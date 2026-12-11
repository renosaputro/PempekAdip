import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import PageHeader from "../components/PageHeader.jsx";
import MenuCard from "../components/MenuCard.jsx";
import CateringBanner from "../components/CateringBanner.jsx";
import SplitWords from "../components/SplitWords.jsx";
import TLink from "../components/TLink.jsx";
import { CATEGORIES } from "../data.js";
import { useMenus } from "../hooks/useMenus.js";

export default function Menu() {
  const { menus } = useMenus();
  const [cat, setCat] = useState("Semua");
  const grid = useRef(null);
  const first = useRef(true);

  const items = cat === "Semua" ? menus : menus.filter((m) => m.cat === cat);

  // animasi saat filter kategori berubah
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const cards = grid.current.querySelectorAll("[data-menu-card]");
    const tween = gsap.fromTo(
      cards,
      { opacity: 0, y: 40, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: "power3.out", stagger: 0.07, clearProps: "transform" }
    );
    return () => tween.kill();
  }, [cat]);

  return (
    <>
      <PageHeader
        eyebrow="Menu"
        title="Pilih *pempek* favoritmu"
        subtitle="Semua menu dibuat segar setiap hari. Tambahkan ke keranjang lalu checkout langsung di website."
      />

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
        <div data-reveal className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`shrink-0 rounded-full px-6 py-3 text-sm font-bold transition-all duration-300 ${
                cat === c
                  ? "bg-cuko text-cream shadow-lg shadow-cuko/20"
                  : "bg-sand/70 text-cuko/70 hover:bg-sand hover:text-cuko"
              }`}
            >
              {c}
              <span className={`ml-2 text-xs ${cat === c ? "text-amber" : "text-cuko/40"}`}>
                {c === "Semua" ? menus.length : menus.filter((m) => m.cat === c).length}
              </span>
            </button>
          ))}
        </div>

        <div ref={grid} className="mt-10 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <MenuCard key={m.id} item={m} />
          ))}
        </div>
      </section>

      <CateringBanner />

      <section className="px-5 pb-24 pt-6 sm:px-8">
        <div
          data-reveal="scale"
          className="grain relative mx-auto max-w-5xl overflow-hidden rounded-[2.5rem] bg-cuko px-8 py-14 text-center text-cream"
        >
          <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-gofood/40 blur-3xl" />
          <SplitWords
            text="Sudah tahu mau pesan *apa*?"
            className="relative font-display text-3xl font-black sm:text-5xl"
          />
          <p className="relative mx-auto mt-4 max-w-md text-cream/70">
            Cek keranjang belanjamu, pilih ambil di tempat atau kirim ke alamat, lalu selesaikan pembayaran dengan mudah.
          </p>
          <div className="relative mt-8">
            <TLink
              to="/keranjang"
              className="btn-shine inline-flex items-center gap-2 rounded-full bg-gofood px-8 py-4 text-base font-bold text-white shadow-xl shadow-gofood/30 transition hover:-translate-y-0.5 hover:bg-gofood-dark"
            >
              Buka Keranjang Saya
            </TLink>
          </div>
        </div>
      </section>
    </>
  );
}
