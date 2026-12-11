/**
 * Memecah teks menjadi kata-kata yang dianimasikan (mask reveal) oleh GSAP.
 * Gunakan *kata* untuk memberi warna aksen pada satu kata tanpa menampilkan tanda bintang.
 */
export default function SplitWords({ text, as: Tag = "h2", className = "", accentClass = "text-amber italic" }) {
  const words = text.split(" ");
  return (
    <Tag data-split className={className} aria-label={text.replace(/\*/g, "")}>
      {words.map((w, i) => {
        const parts = w.split(/(\*[^*]+\*)/g).filter(Boolean);
        return (
          <span key={i} aria-hidden="true">
            <span className="split-word">
              <span className="split-inner">
                {parts.map((part, j) => {
                  const isAccent = part.startsWith("*") && part.endsWith("*") && part.length > 2;
                  const clean = isAccent ? part.slice(1, -1) : part.replace(/\*/g, "");
                  return isAccent ? (
                    <span key={j} className={accentClass}>
                      {clean}
                    </span>
                  ) : (
                    clean
                  );
                })}
              </span>
            </span>
            {i < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </Tag>
  );
}
