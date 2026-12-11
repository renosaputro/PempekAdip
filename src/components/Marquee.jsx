import { useEffect, useRef } from "react";
import gsap from "gsap";

/** Teks berjalan tanpa henti (GSAP). */
export default function Marquee({ items, className = "" }) {
  const track = useRef(null);

  useEffect(() => {
    const tween = gsap.to(track.current, { xPercent: -50, duration: 28, ease: "none", repeat: -1 });
    const el = track.current.parentElement;
    const slow = () => gsap.to(tween, { timeScale: 0.25, duration: 0.5 });
    const fast = () => gsap.to(tween, { timeScale: 1, duration: 0.5 });
    el.addEventListener("mouseenter", slow);
    el.addEventListener("mouseleave", fast);
    return () => {
      el.removeEventListener("mouseenter", slow);
      el.removeEventListener("mouseleave", fast);
      tween.kill();
    };
  }, []);

  const row = [...items, ...items];
  return (
    <div className={`overflow-hidden whitespace-nowrap ${className}`}>
      <div ref={track} className="flex w-max will-change-transform">
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 items-center">
            {row.map((t, i) => (
              <span key={i} className="flex items-center">
                <span className="px-6 font-display text-3xl font-black sm:text-5xl">{t}</span>
                <span className="text-amber">✦</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
