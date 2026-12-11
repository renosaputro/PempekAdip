import { useEffect, useState } from "react";
import { SITE } from "../data.js";

const EVENT_TYPES = [
  "Resepsi Pernikahan",
  "Syukuran / Pengajian",
  "Acara Kantor / Seminar",
  "Arisan / Ulang Tahun",
  "Lainnya",
];

const PORTION_PRESETS = ["50 porsi", "100 porsi", "250 porsi", "500+ porsi"];

export default function CateringBanner() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [eventType, setEventType] = useState("Resepsi Pernikahan");
  const [eventDate, setEventDate] = useState("");
  const [portions, setPortions] = useState("100 porsi");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const handleWhatsApp = (e) => {
    e.preventDefault();
    const lines = [
      `Halo Admin ${SITE.name}, saya ingin konsultasi pesanan skala besar / catering:`,
      "",
      `- Nama: ${name.trim() || "-"}`,
      `- Jenis Acara: ${eventType}`,
      `- Tanggal Acara: ${eventDate || "Belum ditentukan"}`,
      `- Perkiraan Jumlah: ${portions.trim() || "-"}`,
      notes.trim() ? `- Catatan / Menu Diminati: ${notes.trim()}` : null,
      "",
      "Mohon info paket dan penawaran harganya. Terima kasih.",
    ].filter((l) => l !== null);

    const waUrl = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    setOpen(false);
  };

  return (
    <>
      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="grain relative overflow-hidden rounded-[2rem] border border-amber/30 bg-cuko px-6 py-10 text-cream shadow-lg sm:px-12 sm:py-12">
          <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-amber">
                Pesanan Skala Besar dan Resepsi
              </p>
              <h2 className="mt-3 font-display text-3xl font-black leading-tight sm:text-4xl">
                Butuh pempek untuk <span className="text-amber italic">resepsi</span>, syukuran, atau acara kantor?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-cream/75 sm:text-base">
                Kami melayani pesanan jumlah banyak (mulai 50 hingga 1.000 porsi) dengan harga paket khusus. Diskusikan
                menu, tanggal acara, dan pengantaran langsung lewat WhatsApp.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="btn-shine inline-flex items-center gap-2.5 rounded-full bg-[#25D366] px-7 py-4 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#1ebe5d]"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.87 11.87 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42Zm-8.46 18.3h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.24c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.87-9.89 9.87Zm5.42-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
                </svg>
                Pesan Skala Besar via WhatsApp
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Modal Form Konsultasi Resepsi / Catering */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="catering-modal-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-cuko/70 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-6 text-cuko shadow-2xl sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gofood">
                  Catering dan Resepsi
                </p>
                <h3 id="catering-modal-title" className="font-display text-2xl font-black">
                  Konsultasi via WhatsApp
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup form"
                onClick={() => setOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-cuko/10 text-cuko hover:bg-cuko hover:text-cream"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleWhatsApp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="catering-name" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                  Nama Pemesan
                </label>
                <input
                  id="catering-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap kamu"
                  className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-white px-4 py-2.5 text-sm focus:border-gofood"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="catering-event" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                    Jenis Acara
                  </label>
                  <select
                    id="catering-event"
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-white px-3.5 py-2.5 text-sm focus:border-gofood"
                  >
                    {EVENT_TYPES.map((ev) => (
                      <option key={ev} value={ev}>
                        {ev}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="catering-date" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                    Tanggal Acara
                  </label>
                  <input
                    id="catering-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-white px-3.5 py-2.5 text-sm focus:border-gofood"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="catering-portions" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                  Perkiraan Jumlah Porsi
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {PORTION_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPortions(p)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        portions === p
                          ? "bg-cuko text-cream"
                          : "bg-sand/80 text-cuko/75 hover:bg-sand"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  id="catering-portions"
                  type="text"
                  required
                  value={portions}
                  onChange={(e) => setPortions(e.target.value)}
                  placeholder="Contoh: 300 porsi atau 50 kotak"
                  className="mt-2 w-full rounded-xl border border-cuko/20 bg-white px-4 py-2.5 text-sm focus:border-gofood"
                />
              </div>

              <div>
                <label htmlFor="catering-notes" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                  Menu yang Diminati / Catatan (Opsional)
                </label>
                <textarea
                  id="catering-notes"
                  rows="3"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tulis pilihan menu, lokasi acara, atau permintaan khusus..."
                  className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-white px-4 py-2.5 text-sm focus:border-gofood"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full px-5 py-2.5 text-sm font-bold text-cuko/70 hover:bg-cuko/10"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#1ebe5d]"
                >
                  Lanjut Chat di WhatsApp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
