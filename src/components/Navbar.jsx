import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import TLink from "./TLink.jsx";
import { NAV, SITE } from "../data.js";
import { useCart } from "../context/CartContext.jsx";
import brandLogo from "../assets/logo-pempek-adip.png";

export default function Navbar() {
  const { totalCount, unpaidCount } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);

  // Deteksi scroll untuk mengecilkan navbar menjadi logo saja
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Animasi menu mobile
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const links = panel.querySelectorAll("[data-mlink]");
    if (open) {
      document.body.style.overflow = "hidden";
      gsap.set(panel, { visibility: "visible" });
      gsap.fromTo(
        panel,
        { clipPath: "circle(0% at 50% 36px)" },
        { clipPath: "circle(150% at 50% 36px)", duration: 0.75, ease: "power3.inOut" }
      );
      gsap.fromTo(
        links,
        { y: 60, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.65, ease: "power3.out", stagger: 0.06, delay: 0.25 }
      );
    } else {
      document.body.style.overflow = "";
      gsap.to(panel, {
        clipPath: "circle(0% at 50% 36px)",
        duration: 0.45,
        ease: "power3.inOut",
        onComplete: () => gsap.set(panel, { visibility: "hidden" }),
      });
    }
  }, [open]);

  // Saat di-scroll dan tidak di-hover (dan menu mobile tidak terbuka), navbar mengecil hanya menampilkan logo
  const isCompact = scrolled && !hovered && !open;

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
        <div
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) {
              setHovered(false);
            }
          }}
          className={`pointer-events-auto flex items-center rounded-full border border-cream/25 bg-cuko/55 backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isCompact
              ? "gap-0 px-7 py-2.5 shadow-[0_12px_34px_-4px_rgba(43,20,8,0.48),0_0_24px_rgba(242,169,59,0.2),inset_0_1px_0_rgba(255,247,234,0.28)]"
              : "gap-4 px-6 py-2.5 shadow-[0_16px_44px_-6px_rgba(43,20,8,0.52),0_0_30px_rgba(242,169,59,0.16),inset_0_1px_0_rgba(255,247,234,0.3)] sm:px-8 lg:gap-7"
          }`}
        >
          {/* Logo Pempek Adip — selalu tampil */}
          <TLink
            to="/"
            aria-label={SITE.name}
            onClick={(e) => {
              if (isCompact && window.innerWidth < 1024) {
                e.preventDefault();
                setHovered(true);
                return;
              }
              setOpen(false);
            }}
            className="relative z-60 flex shrink-0 items-center transition-transform duration-300 hover:scale-105"
          >
            <img
              src={brandLogo}
              alt={SITE.name}
              className="h-14 w-auto object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.4)] sm:h-16"
            />
          </TLink>

          {/* Menu Navigasi Desktop — menyusut halus saat scroll, melebar saat hover */}
          <nav
            aria-label="Navigasi utama"
            className={`hidden items-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex ${
              isCompact
                ? "pointer-events-none max-w-0 scale-95 gap-0 opacity-0"
                : "max-w-[600px] scale-100 gap-1.5 opacity-100"
            }`}
          >
            {NAV.map((n) => (
              <TLink
                key={n.to}
                to={n.to}
                className="group relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[15px] font-semibold text-cream/85 transition-colors hover:bg-cream/10 hover:text-cream"
                activeClassName="!text-amber"
              >
                {n.label}
                <span className="absolute inset-x-3.5 bottom-1 h-0.5 origin-left scale-x-0 rounded bg-amber transition-transform duration-300 group-hover:scale-x-100 group-aria-[current=page]:scale-x-100" />
              </TLink>
            ))}
          </nav>

          {/* Aksi Keranjang, Pesanan Saya & Hamburger Mobile — ikut menyusut saat scroll */}
          <div
            className={`flex items-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isCompact
                ? "pointer-events-none max-w-0 scale-95 gap-0 opacity-0"
                : "max-w-[300px] scale-100 gap-2 opacity-100"
            }`}
          >
            {/* Pesanan Saya */}
            <TLink
              to="/pesanan"
              onClick={() => setOpen(false)}
              className="relative hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-cream/25 bg-cream/10 px-3.5 py-2 text-xs font-bold text-cream transition hover:border-amber hover:text-amber sm:inline-flex"
              activeClassName="!border-amber !text-amber"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <path d="M9 12h6M9 16h4" />
              </svg>
              <span>Pesanan</span>
              {unpaidCount > 0 && (
                <span className="flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-amber px-1 text-[10px] font-black text-cuko">
                  {unpaidCount}
                </span>
              )}
            </TLink>

            {/* Keranjang Saya */}
            <TLink
              to="/keranjang"
              onClick={() => setOpen(false)}
              className="relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-gofood px-4 py-2 text-xs font-bold text-white shadow-md shadow-gofood/30 transition hover:bg-gofood-dark"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span className="hidden sm:inline">Keranjang</span>
              {totalCount > 0 && (
                <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-amber px-1.5 text-[11px] font-black text-cuko">
                  {totalCount}
                </span>
              )}
            </TLink>

            {/* Hamburger Mobile */}
            <button
              type="button"
              aria-label={open ? "Tutup menu" : "Buka menu"}
              onClick={() => setOpen((o) => !o)}
              className="relative z-[60] flex h-10 w-10 shrink-0 flex-col items-center justify-center gap-1.5 rounded-full text-cream transition-colors hover:bg-cream/10 lg:hidden"
            >
              <span
                className={`h-0.5 w-5 rounded bg-cream transition-all duration-300 ${
                  open ? "translate-y-2 rotate-45" : ""
                }`}
              />
              <span
                className={`h-0.5 w-5 rounded bg-cream transition-all duration-300 ${
                  open ? "opacity-0" : ""
                }`}
              />
              <span
                className={`h-0.5 w-5 rounded bg-cream transition-all duration-300 ${
                  open ? "-translate-y-2 -rotate-45" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Menu Mobile */}
      <div
        ref={panelRef}
        className="grain fixed inset-0 z-40 flex flex-col justify-center bg-cuko px-8 lg:hidden"
        style={{ visibility: "hidden", clipPath: "circle(0% at 50% 36px)" }}
      >
        <nav className="flex flex-col gap-2">
          {NAV.map((n, i) => (
            <TLink
              key={n.to}
              to={n.to}
              data-mlink
              onClick={() => setOpen(false)}
              className="flex items-baseline gap-4 font-display text-4xl font-black text-cream sm:text-5xl"
              activeClassName="!text-amber"
            >
              <span className="font-sans text-sm font-semibold text-amber/70">0{i + 1}</span>
              {n.label}
            </TLink>
          ))}
        </nav>
        <div data-mlink className="mt-8 flex flex-col gap-3">
          <TLink
            to="/keranjang"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-2 rounded-full bg-gofood px-6 py-4 text-base font-bold text-white"
          >
            Keranjang Saya {totalCount > 0 ? `(${totalCount})` : ""}
          </TLink>
          <TLink
            to="/pesanan"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-2 rounded-full border border-cream/25 px-6 py-3.5 text-base font-bold text-cream"
          >
            Pesanan Saya {unpaidCount > 0 ? `(${unpaidCount} Belum Bayar)` : ""}
          </TLink>
        </div>
      </div>
    </>
  );
}
