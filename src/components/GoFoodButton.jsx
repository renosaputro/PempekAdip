import { SITE } from "../data.js";

export function BagIcon({ className = "h-5 w-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

/**
 * Tombol pemesanan — mengarahkan pengguna ke GoFood (tab baru).
 * Memicu toast "Membuka GoFood" lewat custom event.
 */
export default function GoFoodButton({
  children = "Pesan di GoFood",
  href = SITE.gofoodUrl,
  variant = "red",
  size = "md",
  className = "",
  full = false,
}) {
  const variants = {
    red: "bg-gofood text-white hover:bg-gofood-dark shadow-lg shadow-gofood/30",
    light: "bg-cream text-cuko hover:bg-white",
    dark: "bg-cuko text-cream hover:bg-cuko-soft",
  };
  const sizes = {
    sm: "px-4 py-2 text-sm",
    md: "px-6 py-3.5 text-sm sm:text-base",
    lg: "px-8 py-4 text-base sm:text-lg",
  };
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => window.dispatchEvent(new Event("gofood:open"))}
      className={`btn-shine group inline-flex items-center justify-center gap-2.5 rounded-full font-bold transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 ${variants[variant]} ${sizes[size]} ${full ? "w-full" : ""} ${className}`}
    >
      <BagIcon className="h-5 w-5 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
      {children}
    </a>
  );
}
