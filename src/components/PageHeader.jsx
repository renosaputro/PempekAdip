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
    <section ref={blobs} className="grain relative overflow-hidden bg-cuko pb-12 pt-24 text-cream sm:pb-16 sm:pt-28 lg:pb-24 lg:pt-40">
      <div data-blob className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-gofood/30 blur-3xl" />
      <div data-blob className="absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-amber/20 blur-3xl" />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div data-hero className="flex items-center gap-2 text-xs font-semibold text-cream/65 sm:text-sm">
          <TLink to="/" className="transition-colors hover:text-amber">
            Beranda
          </TLink>
          <span>/</span>
          <span className="text-amber">{eyebrow}</span>
        </div>
        <SplitWords
          as="h1"
          text={title}
          className="mt-3 max-w-4xl font-display text-3xl font-black leading-[1.08] sm:mt-4 sm:text-5xl lg:text-6xl"
        />
        {subtitle && (
          <p data-hero className="mt-3 max-w-xl text-sm leading-relaxed text-cream/75 sm:mt-5 sm:text-base lg:text-lg">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
