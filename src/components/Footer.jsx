import TLink from "./TLink.jsx";
import { NAV, SITE } from "../data.js";
import brandLogo from "../assets/logo-pempek-adip.png";

export default function Footer() {
  return (
    <footer className="grain relative overflow-hidden bg-cuko pb-24 text-cream lg:pb-0">
      <div className="relative z-10 mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.45fr_1fr_1fr]">
        <div>
          <img
            src={brandLogo}
            alt={SITE.name}
            className="h-24 w-auto object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)] sm:h-28"
          />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/75">
            Pempek asli Palembang dengan ikan tenggiri segar dan cuko racikan sendiri. Pesan langsung di website atau lewat aplikasi pesan-antar berikut.
          </p>

          {/* Icon-only GoFood & ShopeeFood */}
          <div className="mt-6">
            <p className="text-xs font-bold uppercase tracking-wider text-amber/90">
              Tersedia juga di
            </p>
            <div className="mt-3 flex items-center gap-3">
              <a
                href={SITE.gofoodUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Pesan Pempek Adip di GoFood"
                title="Pesan di GoFood"
                onClick={() => window.dispatchEvent(new CustomEvent("gofood:open"))}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-gofood text-white shadow-md transition hover:-translate-y-0.5 hover:bg-gofood-dark"
              >
                {/* Ikon Garpu & Sendok GoFood */}
                <svg
                  className="h-5 w-5"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M0 0h24v24H0z" fill="none" />
                  <path
                    fill="currentColor"
                    d="M12.072.713a15 15 0 0 0-.643.011C5.317.998.344 5.835.017 11.818c-.266 4.913 2.548 9.21 6.723 11.204c1.557.744 3.405-.19 3.706-1.861c.203-1.126-.382-2.241-1.429-2.742c-2.373-1.139-3.966-3.602-3.778-6.406c.22-3.28 2.931-5.945 6.279-6.171c3.959-.267 7.257 2.797 7.257 6.619c0 2.623-1.553 4.888-3.809 5.965a2.51 2.51 0 0 0-1.395 2.706l.011.056c.295 1.644 2.111 2.578 3.643 1.852C21.233 21.139 24 17.117 24 12.461C23.996 5.995 18.664.749 12.072.711zm-.061 7.614c-2.331 0-4.225 1.856-4.225 4.139c0 2.282 1.894 4.137 4.225 4.137s4.225-1.855 4.225-4.137c0-2.283-1.895-4.139-4.225-4.139"
                  />
                </svg>
              </a>

              <a
                href={SITE.shopeefoodUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Pesan Pempek Adip di ShopeeFood"
                title="Pesan di ShopeeFood"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#ee4d2d] text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#d73d1e]"
              >
              <svg
                className="h-5 w-5"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                fill="none"
                aria-hidden="true"
              >
                <path d="M0 0h48v48H0z" fill="none" />
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M20.193 18.092v8.198c0 .389-.383.702-.859.702s-.859-.313-.859-.702v-8.198m-2.017 0v8.198c0 .389-.383.702-.859.702s-.859-.313-.859-.702v-8.198m5.226 24.407v-9.15c0-.963.006-1.397 1.223-2.616c1.218-1.218 1.223-1.694 1.223-2.615v-8.704c0-.732-.589-1.32-1.32-1.32h-.898m-5.452 0h-.9c-.732 0-1.32.588-1.32 1.32l.003 8.704c.004.921.01 1.397 1.227 2.615s1.224 1.653 1.22 2.615l-.005 9.151m3.51-24.405H16.46m17.025 24.405V30.577c1.667-1.185 2.705-3.456 2.708-5.925c0-3.736-2.33-6.765-5.205-6.766h-.003c-2.875 0-5.205 3.03-5.205 6.766c.003 2.469 1.04 4.74 2.706 5.925v11.922M16.451 12.724v-2.99c0-.731.589-1.32 1.32-1.32h12.456c.732 0 1.321.589 1.321 1.32v2.99zM33.485 42.5h3.278c2.195 0 3.884-1.768 3.962-3.96l.924-25.917L36.873 5.5H11.129l-4.778 7.123l.924 25.917c.078 2.192 1.767 3.96 3.962 3.96h3.73m4.998 0h8.52"
                />
              </svg>
              </a>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber">Jelajahi</h4>
          <ul className="mt-5 space-y-3 text-sm">
            {NAV.map((n) => (
              <li key={n.to}>
                <TLink to={n.to} className="text-cream/75 transition-colors hover:text-amber">
                  {n.label}
                </TLink>
              </li>
            ))}
            <li>
              <TLink to="/keranjang" className="text-cream/75 transition-colors hover:text-amber">
                Keranjang Saya
              </TLink>
            </li>
            <li>
              <TLink to="/pesanan" className="text-cream/75 transition-colors hover:text-amber">
                Pesanan Saya
              </TLink>
            </li>
            <li>
              <TLink to="/lacak" className="text-cream/75 transition-colors hover:text-amber">
                Lacak Pesanan
              </TLink>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-amber">Kunjungi Kami</h4>
          <p className="mt-5 text-sm leading-relaxed text-cream/75">{SITE.address}</p>
          <ul className="mt-4 space-y-1 text-sm text-cream/75">
            {SITE.hours.map((h) => (
              <li key={h.day}>
                {h.day}: <span className="font-semibold text-cream">{h.time}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-cream/75">
            WhatsApp:{" "}
            <a
              href={`https://wa.me/${SITE.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-cream underline decoration-cream/30 hover:text-amber"
            >
              {SITE.phone}
            </a>
          </p>
          <p className="mt-1 text-sm text-cream/75">{SITE.instagram}</p>
        </div>
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-cream/10 px-5 py-5 text-center text-sm text-cream/55">
        <span>© {new Date().getFullYear()} {SITE.name}. Semua hak dilindungi.</span>
        <TLink to="/admin" className="font-semibold text-cream/55 transition-colors hover:text-amber">
          Admin Panel
        </TLink>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 select-none whitespace-nowrap font-display text-[22vw] font-black leading-none text-cream/[0.03]"
      >
        PEMPEK
      </div>
    </footer>
  );
}
