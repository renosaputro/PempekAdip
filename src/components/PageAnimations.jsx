import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useTransition } from "../transition.jsx";

gsap.registerPlugin(ScrollTrigger);

const hiddenState = (v) => {
  switch (v) {
    case "left":
      return { opacity: 0, x: -70 };
    case "right":
      return { opacity: 0, x: 70 };
    case "scale":
      return { opacity: 0, scale: 0.88 };
    case "fade":
      return { opacity: 0 };
    default:
      return { opacity: 0, y: 55 };
  }
};

/**
 * Animasi konten tiap halaman (dijalankan setelah panel transisi mulai terbuka):
 *  [data-reveal="up|left|right|scale|fade"]  → muncul saat di-scroll (batch + stagger)
 *  [data-split]                               → kata naik dari mask
 *  [data-clip]                                → gambar terbuka dengan clip-path
 *  [data-parallax="8"]                        → parallax saat scroll
 *  [data-hero]                                → muncul berurutan saat halaman dibuka
 */
export default function PageAnimations({ children }) {
  const { pathname } = useLocation();
  const { busy } = useTransition();
  const root = useRef(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    const el = root.current;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let started = false;
    let timer;

    const ctx = gsap.context(() => {
      // 1. sembunyikan elemen sebelum dianimasikan
      gsap.utils.toArray("[data-reveal]").forEach((n) => gsap.set(n, hiddenState(n.dataset.reveal)));
      gsap.set(".split-inner", { yPercent: 115 });
      gsap.utils.toArray("[data-clip]").forEach((n) => gsap.set(n, { clipPath: "inset(0% 0% 100% 0%)" }));
      gsap.set("[data-hero]", { opacity: 0, y: 24 });
    }, el);

    const play = () => {
      if (started) return;
      started = true;
      ctx.add(() => {
        // hero: berurutan
        gsap.to("[data-hero]", {
          opacity: 1,
          y: 0,
          duration: 0.55,
          ease: "power3.out",
          stagger: 0.08,
          clearProps: "transform",
        });

        // reveal saat scroll
        const items = gsap.utils.toArray("[data-reveal]");
        if (items.length) {
          ScrollTrigger.batch(items, {
            start: "top 96%",
            once: true,
            onEnter: (batch) =>
              gsap.to(batch, {
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                duration: 0.55,
                ease: "power3.out",
                stagger: 0.08,
                overwrite: true,
                clearProps: "transform",
              }),
          });
        }

        // split words
        gsap.utils.toArray("[data-split]").forEach((n) => {
          gsap.to(n.querySelectorAll(".split-inner"), {
            yPercent: 0,
            duration: 0.65,
            ease: "power4.out",
            stagger: 0.04,
            scrollTrigger: { trigger: n, start: "top 96%", once: true },
          });
        });

        // clip reveal
        gsap.utils.toArray("[data-clip]").forEach((n) => {
          gsap.to(n, {
            clipPath: "inset(0% 0% 0% 0%)",
            duration: 0.75,
            ease: "power4.inOut",
            scrollTrigger: { trigger: n, start: "top 94%", once: true },
          });
        });

        // parallax
        gsap.utils.toArray("[data-parallax]").forEach((n) => {
          const v = parseFloat(n.dataset.parallax) || 8;
          gsap.fromTo(
            n,
            { yPercent: -v },
            {
              yPercent: v,
              ease: "none",
              scrollTrigger: {
                trigger: n.parentElement,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            }
          );
        });
      });
      ScrollTrigger.refresh();
    };

    if (!busy.current) {
      timer = setTimeout(play, 50);
    } else {
      window.addEventListener("page:enter", play, { once: true });
      timer = setTimeout(play, 5000); // pengaman
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener("page:enter", play);
      ctx.revert();
    };
  }, [pathname, busy]);

  return (
    <div ref={root} key={pathname}>
      {children}
    </div>
  );
}
