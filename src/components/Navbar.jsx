import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import TLink from "./TLink.jsx";
import { NAV, SITE } from "../data.js";
import { useCart } from "../context/CartContext.jsx";
import brandLogo from "../assets/logo-pempek-adip.png";

const BOTTOM_NAV_ITEMS = [
  {
    to: "/",
    label: "Beranda",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
      </svg>
    ),
  },
  {
    to: "/cerita",
    label: "Cerita",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    to: "/menu",
    label: "Menu",
    featured: true,
    icon: (
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    to: "/pesan",
    label: "Cara Pesan",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
        <rect x="9" y="3" width="6" height="4" rx="1" />
        <path d="M9 12h6M9 16h4" />
      </svg>
    ),
  },
  {
    to: "/kontak",
    label: "Kontak",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    ),
  },
];

export default function Navbar() {
  const { totalCount, unpaidCount } = useCart();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Deteksi scroll untuk mengecilkan navbar desktop menjadi logo saja
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isCompact = scrolled && !hovered;

  return (
    <>
      {/* ==================== TOP BAR MOBILE & TABLET (< lg) ==================== */}
      {/* Hanya menampilkan Logo di kiri, Pesanan & Keranjang di kanan */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-cuko/10 bg-cream/95 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:h-[70px] sm:px-6">
          <TLink
            to="/"
            aria-label={SITE.name}
            className="flex shrink-0 items-center"
          >
            <img
              src={brandLogo}
              alt={SITE.name}
              className="h-11 w-auto object-contain sm:h-12"
            />
          </TLink>

          <div className="flex items-center gap-2.5">
            {/* Tombol Pesanan */}
            <TLink
              to="/pesanan"
              aria-label="Pesanan Saya"
              className={`relative flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 shadow-xs transition active:scale-95 ${
                pathname === "/pesanan" || pathname === "/lacak"
                  ? "border-gofood bg-gofood/10 text-gofood"
                  : "border-cuko/10 bg-white text-cuko hover:border-cuko/25"
              }`}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <path d="M9 12h6M9 16h4" />
              </svg>
              <span className="hidden text-xs font-bold sm:inline">Pesanan</span>
              {unpaidCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-gofood px-1 text-[10px] font-black text-white ring-2 ring-cream">
                  {unpaidCount}
                </span>
              )}
            </TLink>

            {/* Tombol Keranjang */}
            <TLink
              to="/keranjang"
              aria-label="Keranjang Saya"
              className={`relative flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 shadow-xs transition active:scale-95 ${
                pathname === "/keranjang" || pathname === "/checkout"
                  ? "border-gofood bg-gofood text-white"
                  : "border-cuko/10 bg-white text-cuko hover:border-cuko/25"
              }`}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span className="hidden text-xs font-bold sm:inline">Keranjang</span>
              {totalCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-gofood px-1 text-[10px] font-black text-white ring-2 ring-cream">
                  {totalCount}
                </span>
              )}
            </TLink>
          </div>
        </div>
      </header>

      {/* ==================== FLOATING NAVBAR DESKTOP (>= lg) ==================== */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-50 hidden justify-center px-4 lg:flex">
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
              : "gap-7 px-8 py-2.5 shadow-[0_16px_44px_-6px_rgba(43,20,8,0.52),0_0_30px_rgba(242,169,59,0.16),inset_0_1px_0_rgba(255,247,234,0.3)]"
          }`}
        >
          {/* Logo Pempek Adip */}
          <TLink
            to="/"
            aria-label={SITE.name}
            className="relative z-60 flex shrink-0 items-center transition-transform duration-300 hover:scale-105"
          >
            <img
              src={brandLogo}
              alt={SITE.name}
              className="h-16 w-auto object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.4)]"
            />
          </TLink>

          {/* Menu Navigasi Desktop */}
          <nav
            aria-label="Navigasi utama"
            className={`flex items-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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

          {/* Aksi Pesanan & Keranjang Desktop */}
          <div
            className={`flex items-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isCompact
                ? "pointer-events-none max-w-0 scale-95 gap-0 opacity-0"
                : "max-w-[300px] scale-100 gap-2 opacity-100"
            }`}
          >
            <TLink
              to="/pesanan"
              className="relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-cream/25 bg-cream/10 px-3.5 py-2 text-xs font-bold text-cream transition hover:border-amber hover:text-amber"
              activeClassName="!border-amber !text-amber"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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

            <TLink
              to="/keranjang"
              className="relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-gofood px-4 py-2 text-xs font-bold text-white shadow-md shadow-gofood/30 transition hover:bg-gofood-dark"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
              <span>Keranjang</span>
              {totalCount > 0 && (
                <span className="flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-amber px-1.5 text-[11px] font-black text-cuko">
                  {totalCount}
                </span>
              )}
            </TLink>
          </div>
        </div>
      </header>

      {/* ==================== BOTTOM NAVBAR MOBILE & TABLET (< lg) ==================== */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-cuko/10 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(43,20,8,0.08)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 items-end px-2 py-1.5">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const isActive = pathname === item.to;
            if (item.featured) {
              return (
                <TLink
                  key={item.to}
                  to={item.to}
                  className="flex flex-col items-center justify-center pb-1"
                >
                  <span
                    className={`-mt-6 flex h-14 w-14 items-center justify-center rounded-full shadow-lg ring-4 ring-white transition active:scale-95 ${
                      isActive
                        ? "bg-gofood-dark text-white shadow-gofood/40"
                        : "bg-gofood text-white shadow-gofood/30"
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`mt-1 text-[11px] font-bold leading-none ${
                      isActive ? "text-gofood" : "text-cuko/70"
                    }`}
                  >
                    {item.label}
                  </span>
                </TLink>
              );
            }

            return (
              <TLink
                key={item.to}
                to={item.to}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition active:scale-95 ${
                  isActive ? "text-gofood" : "text-cuko/60 hover:text-cuko"
                }`}
              >
                {item.icon}
                <span className={`text-[11px] leading-none ${isActive ? "font-bold" : "font-medium"}`}>
                  {item.label}
                </span>
              </TLink>
            );
          })}
        </div>
      </nav>
    </>
  );
}
