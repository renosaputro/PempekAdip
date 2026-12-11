import { useEffect, useRef } from "react";
import gsap from "gsap";
import { SITE } from "../data.js";

/** Notifikasi kecil saat pengguna diarahkan ke GoFood. */
export default function GoFoodToast() {
  const ref = useRef(null);
  const tween = useRef(null);

  useEffect(() => {
    const el = ref.current;
    gsap.set(el, { yPercent: 150, opacity: 0, visibility: "hidden" });

    const show = () => {
      tween.current?.kill();
      const tl = gsap.timeline();
      tl.set(el, { visibility: "visible" })
        .to(el, { yPercent: 0, opacity: 1, duration: 0.6, ease: "back.out(1.6)" })
        .fromTo(
          el.querySelector("[data-bar]"),
          { scaleX: 1 },
          { scaleX: 0, duration: 5, ease: "none", transformOrigin: "0 50%" },
          "<0.3"
        )
        .to(el, { yPercent: 150, opacity: 0, duration: 0.5, ease: "power3.in" })
        .set(el, { visibility: "hidden" });
      tween.current = tl;
    };

    window.addEventListener("gofood:open", show);
    return () => window.removeEventListener("gofood:open", show);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex justify-center px-5">
      <div ref={ref} role="status" className="pointer-events-auto w-full max-w-sm">
      <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-2xl shadow-cuko/30 ring-1 ring-cuko/10">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gofood text-white">
            <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <path d="M21 12a9 9 0 1 1-6.2-8.56" />
            </svg>
          </div>
          <div className="text-sm">
            <div className="font-bold text-cuko">Mengarahkan ke GoFood…</div>
            <div className="text-cuko/60">
              Belum terbuka?{" "}
              <a href={SITE.gofoodUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-gofood underline">
                Klik di sini
              </a>
            </div>
          </div>
        </div>
        <div data-bar className="absolute inset-x-0 bottom-0 h-1 bg-gofood" />
      </div>
      </div>
    </div>
  );
}
