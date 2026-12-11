import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import PageHeader from "../components/PageHeader.jsx";
import SplitWords from "../components/SplitWords.jsx";
import CateringBanner from "../components/CateringBanner.jsx";
import TLink from "../components/TLink.jsx";

const STEPS = [
  {
    num: "01",
    t: "Pilih Menu ke Keranjang",
    d: "Buka halaman Menu, tambahkan pempek atau paket yang diinginkan, lalu centang produk dan atur jumlahnya di Keranjang Saya.",
  },
  {
    num: "02",
    t: "Atur Ambil atau Kirim",
    d: "Di halaman Checkout, pilih Ambil di Tempat (gratis ongkir) atau Kirim ke Alamat. Jika dikirim, ongkir otomatis dihitung sesuai jarak dari toko.",
  },
  {
    num: "03",
    t: "Buat Pesanan dan Bayar",
    d: "Klik Buat Pesanan untuk mendapatkan rincian pembayaran (QRIS, Transfer BCA, GoPay, atau DANA) dengan batas waktu 15 menit.",
  },
  {
    num: "04",
    t: "Pantau di Pesanan Saya",
    d: "Setelah pembayaran terverifikasi, status otomatis berubah menjadi Dikemas dan bisa kamu pantau langsung di halaman Pesanan Saya.",
  },
];

const FAQ = [
  {
    q: "Bagaimana ongkos kirim dihitung?",
    a: "Ongkos kirim dihitung otomatis sesuai jarak dari dapur kami di Karang Melati: Rp 5.000 untuk jarak sampai 2 km, dan tambah Rp 2.500 per kilometer berikutnya. Jika memilih Ambil di Tempat, tidak ada biaya pengiriman.",
  },
  {
    q: "Berapa lama batas waktu pembayaran pesanan?",
    a: "Batas waktu pembayaran adalah 15 menit sejak pesanan dibuat. Kamu bisa melanjutkan pembayaran kapan saja sebelum waktu habis melalui halaman Pesanan Saya.",
  },
  {
    q: "Apakah bisa pesan skala besar untuk resepsi atau acara kantor?",
    a: "Bisa. Gunakan tombol Pesan Skala Besar via WhatsApp di bawah untuk mendiskusikan jumlah porsi, pilihan menu, dan jadwal pengantaran langsung dengan tim kami.",
  },
];

function FaqItem({ item, open, onToggle }) {
  const body = useRef(null);
  const icon = useRef(null);
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    gsap.to(body.current, { height: open ? "auto" : 0, duration: 0.35, ease: "power2.out" });
    gsap.to(icon.current, { rotation: open ? 45 : 0, duration: 0.3 });
  }, [open]);

  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-cuko/10">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 p-6 text-left"
        aria-expanded={open}
      >
        <span className="font-display text-lg font-bold sm:text-xl">{item.q}</span>
        <span
          ref={icon}
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber text-xl font-bold text-cuko"
        >
          +
        </span>
      </button>
      <div ref={body} style={{ height: 0 }} className="overflow-hidden">
        <p className="px-6 pb-6 text-sm leading-relaxed text-cuko/70">{item.a}</p>
      </div>
    </div>
  );
}

export default function Order() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <>
      <PageHeader
        eyebrow="Cara Pesan"
        title="Alur pesan langsung di *website*"
        subtitle="Dari pilih menu di keranjang hingga pembayaran terverifikasi dan pesanan dikemas."
      />

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div
              key={s.num}
              data-reveal
              className="rounded-3xl bg-white p-7 ring-1 ring-cuko/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="font-display text-3xl font-black text-gofood">{s.num}</div>
              <h3 className="mt-5 font-display text-xl font-black">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-cuko/70">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <TLink
            to="/menu"
            className="btn-shine inline-flex items-center rounded-full bg-gofood px-8 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-gofood-dark"
          >
            Mulai Pilih Menu
          </TLink>
          <TLink
            to="/pesanan"
            className="inline-flex items-center rounded-full border border-cuko/20 bg-white px-7 py-3.5 text-sm font-bold text-cuko transition hover:border-cuko"
          >
            Buka Pesanan Saya
          </TLink>
        </div>
      </section>

      {/* Banner Pesanan Resepsi / Skala Besar -> WhatsApp */}
      <CateringBanner />

      <section className="mx-auto max-w-3xl px-5 pb-24 pt-12 sm:px-8">
        <div className="text-center">
          <p data-reveal className="text-xs font-bold uppercase tracking-widest text-gofood">
            Pertanyaan Umum
          </p>
          <SplitWords
            text="Hal yang sering *ditanyakan*"
            className="mt-3 font-display text-4xl font-black leading-tight sm:text-5xl"
            accentClass="text-gofood italic"
          />
        </div>
        <div className="mt-10 space-y-4">
          {FAQ.map((f, i) => (
            <div key={f.q} data-reveal>
              <FaqItem item={f} open={openIdx === i} onToggle={() => setOpenIdx(openIdx === i ? -1 : i)} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
