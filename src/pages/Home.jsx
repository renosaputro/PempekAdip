import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import TLink from "../components/TLink.jsx";
import CateringBanner from "../components/CateringBanner.jsx";
import { formatRupiah, images } from "../data.js";
import { useMenus } from "../hooks/useMenus.js";
import { useCart } from "../context/CartContext.jsx";

gsap.registerPlugin(ScrollTrigger);

export default function Home() {
  const { menus } = useMenus();
  const { addToCart } = useCart();

  // 5 menu unggulan untuk Hero Orbital Carousel
  const showcaseMenus = useMemo(() => {
    const preferredIds = ["kapal-selam-besar", "lenjer", "adaan", "tekwan", "paket-keluarga"];
    const picked = preferredIds.map((id) => menus.find((m) => m.id === id)).filter(Boolean);
    return picked.length >= 4 ? picked : menus.slice(0, 5);
  }, [menus]);

  // 4 menu populer untuk kartu piring melingkar
  const popularMenus = useMemo(() => {
    const preferredIds = ["kapal-selam-besar", "lenjer", "tekwan", "paket-keluarga"];
    const picked = preferredIds.map((id) => menus.find((m) => m.id === id)).filter(Boolean);
    return picked.length >= 4 ? picked : menus.slice(0, 4);
  }, [menus]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [heroQty, setHeroQty] = useState(1);
  const [addedHero, setAddedHero] = useState(false);

  const heroInfoRef = useRef(null);
  const mainPlateRef = useRef(null);
  const orbitRingRef = useRef(null);
  const storySectionRef = useRef(null);
  const storyPlateRef = useRef(null);
  const popularSectionRef = useRef(null);

  const safeIdx = showcaseMenus.length ? activeIdx % showcaseMenus.length : 0;
  const activeDish = showcaseMenus[safeIdx] || showcaseMenus[0];

  // Reset qty saat ganti menu di hero
  useEffect(() => {
    setHeroQty(1);
    setAddedHero(false);
  }, [safeIdx]);

  // Animasi rotasi piring utama, orbit satelit, dan teks saat menu aktif berubah (seperti detik 00:00 - 00:06 di video)
  useEffect(() => {
    if (!activeDish) return;
    const stepDeg = 360 / Math.max(1, showcaseMenus.length);
    const targetRot = -safeIdx * stepDeg;

    if (orbitRingRef.current) {
      gsap.to(orbitRingRef.current, {
        rotation: targetRot,
        duration: 0.85,
        ease: "power3.inOut",
      });
      const thumbs = orbitRingRef.current.querySelectorAll("[data-orbit-thumb]");
      gsap.to(thumbs, {
        rotation: -targetRot,
        duration: 0.85,
        ease: "power3.inOut",
      });
    }

    if (mainPlateRef.current) {
      gsap.fromTo(
        mainPlateRef.current,
        { rotation: -38, scale: 0.84, opacity: 0.5 },
        { rotation: 0, scale: 1, opacity: 1, duration: 0.8, ease: "power3.out" }
      );
    }

    if (heroInfoRef.current) {
      gsap.fromTo(
        heroInfoRef.current.children,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, stagger: 0.06, ease: "power3.out" }
      );
    }
  }, [safeIdx, activeDish, showcaseMenus.length]);

  // Auto-rotate halus setiap 6 detik (berhenti jika user sedang interaksi manual)
  const pauseAutoRef = useRef(false);
  useEffect(() => {
    if (showcaseMenus.length < 2) return;
    const timer = setInterval(() => {
      if (!pauseAutoRef.current) {
        setActiveIdx((i) => (i + 1) % showcaseMenus.length);
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [showcaseMenus.length]);

  // Scroll-triggered animations untuk Section 2 (Story Plate Glide) & Section 3 (Menu Populer Stagger)
  useEffect(() => {
    const ctx = gsap.context(() => {
      if (storyPlateRef.current && storySectionRef.current) {
        gsap.fromTo(
          storyPlateRef.current,
          { x: 90, rotation: 24, scale: 0.88, opacity: 0.4 },
          {
            x: 0,
            rotation: 0,
            scale: 1,
            opacity: 1,
            ease: "power2.out",
            scrollTrigger: {
              trigger: storySectionRef.current,
              start: "top 80%",
              end: "top 25%",
              scrub: 0.8,
            },
          }
        );
      }

      if (popularSectionRef.current) {
        const cards = popularSectionRef.current.querySelectorAll("[data-pop-card]");
        gsap.fromTo(
          cards,
          { y: 50, opacity: 0, scale: 0.93 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.7,
            stagger: 0.1,
            ease: "power3.out",
            scrollTrigger: {
              trigger: popularSectionRef.current,
              start: "top 75%",
              once: true,
            },
          }
        );
      }
    });

    const t = setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => {
      clearTimeout(t);
      ctx.revert();
    };
  }, []);

  const goPrev = () => {
    pauseAutoRef.current = true;
    setActiveIdx((i) => (i - 1 + showcaseMenus.length) % showcaseMenus.length);
  };

  const goNext = () => {
    pauseAutoRef.current = true;
    setActiveIdx((i) => (i + 1) % showcaseMenus.length);
  };

  const handleHeroAddToCart = () => {
    if (!activeDish || activeDish.stock <= 0) return;
    addToCart(activeDish, heroQty);
    setAddedHero(true);
    setTimeout(() => setAddedHero(false), 1400);
  };

  return (
    <div className="overflow-x-hidden bg-cream text-cuko">
      {/* =========================================================
          SECTION 1: HERO ORBITAL DISH CAROUSEL (00:00 - 00:06)
          ========================================================= */}
      <section
        onMouseEnter={() => {
          pauseAutoRef.current = true;
        }}
        onMouseLeave={() => {
          pauseAutoRef.current = false;
        }}
        className="relative flex items-center overflow-hidden bg-cream pb-12 pt-24 sm:pb-16 sm:pt-28 lg:min-h-[88vh] lg:py-28"
      >
        {/* Dekorasi lingkaran latar lembut di sisi kanan seperti wireframe referensi */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 top-1/2 h-[640px] w-[640px] -translate-y-1/2 rounded-full bg-sand/70 sm:h-[760px] sm:w-[760px] lg:-right-28 lg:h-[820px] lg:w-[820px]"
        />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.15fr]">
          {/* Kiri: Info Menu Aktif, Harga, Qty Selector, CTA & Navigasi Prev/Next */}
          <div className="max-w-lg">
            <div ref={heroInfoRef} className="space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-gofood">
                Pempek Asli Palembang
              </p>

              <h1 className="font-display text-4xl font-black leading-[1.06] text-cuko sm:text-6xl">
                {activeDish?.name || "Kapal Selam Besar"}
              </h1>

              <p className="font-display text-3xl font-black text-gofood sm:text-4xl">
                {formatRupiah(activeDish?.price || 22000)}
              </p>

              <p className="text-sm leading-relaxed text-cuko/70 sm:text-base">
                {activeDish?.desc}
              </p>

              {/* Qty Selector + Tombol Pesan Sekarang */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-cuko/15 bg-white p-1.5 shadow-xs">
                  <button
                    type="button"
                    aria-label="Kurangi jumlah"
                    onClick={() => setHeroQty((q) => Math.max(1, q - 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-cream font-bold text-cuko transition hover:bg-cuko hover:text-cream"
                  >
                    −
                  </button>
                  <span className="min-w-[2rem] text-center text-sm font-black text-cuko">
                    {heroQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Tambah jumlah"
                    onClick={() =>
                      setHeroQty((q) => Math.min(activeDish?.stock || 99, q + 1))
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-cream font-bold text-cuko transition hover:bg-cuko hover:text-cream"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!activeDish || activeDish.stock <= 0}
                  onClick={handleHeroAddToCart}
                  className={`btn-shine rounded-full px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 disabled:opacity-45 ${
                    addedHero
                      ? "bg-emerald-600 shadow-emerald-600/25"
                      : "bg-gofood shadow-gofood/25 hover:bg-gofood-dark"
                  }`}
                >
                  {activeDish?.stock <= 0
                    ? "Stok Habis"
                    : addedHero
                    ? "Ditambahkan ke Keranjang"
                    : "Pesan Sekarang"}
                </button>
              </div>
            </div>

            {/* Kontrol Navigasi Carousel (Previous / Next + indikator menu) */}
            <div className="mt-10 flex items-center gap-5 border-t border-cuko/10 pt-6">
              <button
                type="button"
                onClick={goPrev}
                className="text-xs font-bold uppercase tracking-wider text-cuko/60 transition hover:text-gofood"
              >
                Sebelumnya
              </button>
              <div className="flex items-center gap-1.5">
                {showcaseMenus.map((m, idx) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-label={`Pilih ${m.name}`}
                    onClick={() => {
                      pauseAutoRef.current = true;
                      setActiveIdx(idx);
                    }}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx === safeIdx ? "w-7 bg-gofood" : "w-2 bg-cuko/20 hover:bg-cuko/40"
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={goNext}
                className="text-xs font-bold uppercase tracking-wider text-cuko transition hover:text-gofood"
              >
                Berikutnya
              </button>
            </div>
          </div>

          {/* Kanan: Piring Utama Melingkar + Orbit Satelit Berputar */}
          <div className="relative mx-auto flex h-[300px] w-[300px] items-center justify-center sm:h-[440px] sm:w-[440px] lg:h-[520px] lg:w-[520px]">
            {/* Cincin Orbit Putus-Putus + Thumbnail Satelit */}
            <div
              ref={orbitRingRef}
              className="absolute inset-0 rounded-full border-2 border-dashed border-cuko/20"
            >
              {showcaseMenus.map((dish, idx) => {
                const angleDeg = (360 / showcaseMenus.length) * idx + 180;
                const rad = (angleDeg * Math.PI) / 180;
                const radiusPct = 50;
                const left = 50 + radiusPct * Math.cos(rad);
                const top = 50 + radiusPct * Math.sin(rad);
                const isActive = idx === safeIdx;

                return (
                  <button
                    key={dish.id}
                    type="button"
                    onClick={() => {
                      pauseAutoRef.current = true;
                      setActiveIdx(idx);
                    }}
                    aria-label={`Tampilkan ${dish.name}`}
                    style={{
                      left: `${left}%`,
                      top: `${top}%`,
                      transform: "translate(-50%, -50%)",
                    }}
                    className="absolute z-20"
                  >
                    <div
                      data-orbit-thumb
                      className={`overflow-hidden rounded-full bg-white p-1 shadow-lg transition-all duration-300 ${
                        isActive
                          ? "h-16 w-16 scale-110 ring-3 ring-gofood sm:h-20 sm:w-20"
                          : "h-12 w-12 opacity-85 ring-2 ring-white hover:scale-110 hover:opacity-100 sm:h-16 sm:w-16"
                      }`}
                    >
                      <img
                        src={dish.img}
                        alt={dish.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Piring Utama di Tengah Orbit */}
            <div
              ref={mainPlateRef}
              className="relative z-10 h-56 w-56 rounded-full bg-white p-2.5 shadow-[0_28px_60px_-14px_rgba(43,20,8,0.32)] ring-4 ring-white sm:h-80 sm:w-80 lg:h-[340px] lg:w-[340px]"
            >
              {activeDish && (
                <img
                  src={activeDish.img}
                  alt={activeDish.name}
                  fetchPriority="high"
                  className="h-full w-full rounded-full object-cover"
                />
              )}
              {activeDish?.tag && (
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber px-4 py-1 text-xs font-black text-cuko shadow-md">
                  {activeDish.tag}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          SECTION 2: EDITORIAL STORY + PIRING BERGESER SAAT SCROLL (00:07 - 00:10)
          ========================================================= */}
      <section
        ref={storySectionRef}
        className="relative overflow-hidden bg-white py-20 sm:py-28"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/2 h-[480px] w-[480px] -translate-y-1/2 rounded-full bg-sand/60"
        />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-widest text-gofood">
              Racikan Dapur Pempek Adip
            </p>
            <h2 className="mt-3 font-display text-4xl font-black leading-tight text-cuko sm:text-5xl">
              Ikan Tenggiri Segar dengan Cuko Asli Palembang
            </h2>
            <p className="mt-5 text-base leading-relaxed text-cuko/70">
              Setiap adonan digiling dan dibentuk manual setiap pagi tanpa pengawet, lalu digoreng hangat saat pesanan
              masuk. Kamu bisa mengambil langsung di toko atau diantar ke alamatmu dengan ongkos kirim otomatis sesuai
              jarak.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <TLink
                to="/menu"
                className="rounded-full bg-cuko px-7 py-3.5 text-sm font-bold text-cream transition hover:bg-cuko-soft"
              >
                Pesan Sekarang
              </TLink>
              <TLink
                to="/cerita"
                className="rounded-full border border-cuko/20 px-7 py-3.5 text-sm font-bold text-cuko transition hover:border-cuko"
              >
                Tentang Dapur Kami
              </TLink>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <div
              ref={storyPlateRef}
              className="relative h-72 w-72 rounded-full bg-white p-3 shadow-[0_26px_55px_-12px_rgba(43,20,8,0.28)] ring-8 ring-cream sm:h-96 sm:w-96"
            >
              <img
                src={images.kitchen}
                alt="Proses membuat pempek di dapur Pempek Adip"
                className="h-full w-full rounded-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          SECTION 3: MENU POPULER — KARTU PIRING MELINGKAR TIMBUL (00:11 - 00:15)
          ========================================================= */}
      <section ref={popularSectionRef} className="mx-auto max-w-7xl px-5 py-24 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-4xl font-black text-cuko sm:text-5xl">
            Menu <span className="text-gofood">Populer</span> Kami
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-cuko/65 sm:text-base">
            Pilihan pempek dan kuah hangat yang paling sering dipesan pelanggan. Klik tombol keranjang untuk langsung
            memesan.
          </p>
        </div>

        <div className="mt-20 grid gap-x-6 gap-y-20 sm:grid-cols-2 lg:grid-cols-4">
          {popularMenus.map((dish) => {
            const outOfStock = typeof dish.stock === "number" && dish.stock <= 0;
            return (
              <article
                key={dish.id}
                data-pop-card
                className="group relative flex flex-col rounded-[28px] bg-white px-5 pb-6 pt-24 text-center shadow-[0_12px_32px_-10px_rgba(43,20,8,0.1)] ring-1 ring-cuko/5 transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_20px_42px_-12px_rgba(43,20,8,0.18)]"
              >
                {/* Piring melingkar menonjol di atas kartu + berputar halus saat hover */}
                <div className="absolute -top-14 left-1/2 h-32 w-32 -translate-x-1/2 rounded-full bg-white p-1.5 shadow-lg ring-4 ring-cream transition-transform duration-500 ease-out group-hover:-translate-y-1 group-hover:rotate-12">
                  <img
                    src={dish.img}
                    alt={dish.name}
                    loading="lazy"
                    className={`h-full w-full rounded-full object-cover ${
                      outOfStock ? "grayscale opacity-60" : ""
                    }`}
                  />
                </div>

                <h3 className="font-display text-xl font-black text-cuko">{dish.name}</h3>
                <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-cuko/65">
                  {dish.desc}
                </p>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-cuko/10 pt-4">
                  <span className="font-display text-lg font-black text-cuko">
                    {formatRupiah(dish.price)}
                  </span>
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(dish, 1)}
                    className="rounded-full bg-gofood px-4 py-2 text-xs font-bold text-white transition hover:bg-gofood-dark disabled:bg-cuko/20 disabled:text-cuko/45"
                  >
                    {outOfStock ? "Habis" : "+ Keranjang"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-14 text-center">
          <TLink
            to="/menu"
            className="inline-flex items-center rounded-full bg-cuko px-8 py-3.5 text-sm font-bold text-cream shadow-md transition hover:bg-cuko-soft"
          >
            Lihat Semua Menu
          </TLink>
        </div>
      </section>

      {/* =========================================================
          SECTION 4: PESANAN SKALA BESAR / RESEPSI VIA WHATSAPP
          ========================================================= */}
      <div className="pb-16">
        <CateringBanner />
      </div>
    </div>
  );
}
