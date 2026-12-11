import { useEffect, useRef } from "react";
import gsap from "gsap";
import SplitWords from "./SplitWords.jsx";
import TLink from "./TLink.jsx";

/** Header gelap untuk halaman dalam. */
export default function PageHeader({ eyebrow, title, subtitle }) {
  const blobs = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.to("[data-blob]", {
        y: "random(-30, 30)",
        x: "random(-30, 30)",
        duration: "random(3, 5)",
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
        stagger: 0.4,
      });
    }, blobs);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={blobs} className="grain relative overflow-hidden bg-cuko pb-20 pt-36 text-cream sm:pb-28 sm:pt-44">
      <div data-blob className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-gofood/30 blur-3xl" />
      <div data-blob className="absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-amber/20 blur-3xl" />
      <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
        <div data-hero className="flex items-center gap-2 text-sm font-semibold text-cream/60">
          <TLink to="/" className="transition-colors hover:text-amber">
            Beranda
          </TLink>
          <span>/</span>
          <span className="text-amber">{eyebrow}</span>
        </div>
        <SplitWords
          as="h1"
          text={title}
          className="mt-5 max-w-4xl font-display text-5xl font-black leading-[1.05] sm:text-7xl"
        />
        {subtitle && (
          <p data-hero className="mt-6 max-w-xl text-lg text-cream/70">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
