import { useEffect } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import PageHeader from "../components/PageHeader.jsx";
import SplitWords from "../components/SplitWords.jsx";
import TLink from "../components/TLink.jsx";
import { images } from "../data.js";
import { useMenus } from "../hooks/useMenus.js";

const VALUES = [
  {
    num: "01",
    t: "Ikan Tenggiri Pilihan",
    d: "Kami hanya memakai ikan tenggiri segar untuk adonan, tanpa campuran bahan murah atau pengawet.",
  },
  {
    num: "02",
    t: "Dibentuk Manual",
    d: "Setiap adonan diuleni dan dibentuk dengan tangan agar teksturnya kenyal, padat, dan pas di gigitan.",
  },
  {
    num: "03",
    t: "Cuko Masak Perlahan",
    d: "Cuko diracik dari gula aren, cabai rawit, dan bawang putih lalu dimasak sampai kental dan harum.",
  },
  {
    num: "04",
    t: "Dikemas Masih Hangat",
    d: "Pempek baru digoreng saat pesanan masuk sehingga tetap garing saat tiba di rumah atau diambil di toko.",
  },
];

export default function About() {
  const { menus } = useMenus();

  useEffect(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Cerita Kami"
        title="Dari dapur keluarga, untuk *meja* makanmu"
        subtitle="Kenali bahan, proses memasak, dan cara kami menjaga rasa pempek setiap hari."
      />

      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-2">
        <div>
          <SplitWords
            text="Resep keluarga yang dijaga *rasa*-nya"
            className="font-display text-4xl font-black leading-tight sm:text-5xl"
            accentClass="text-gofood italic"
          />
          <div className="mt-8 space-y-5 text-base leading-relaxed text-cuko/75">
            <p data-reveal>
              Di Pempek Adip, kami menjaga cara tradisional: ikan tenggiri digiling halus, dicampur tepung sagu, lalu
              dibentuk dengan tangan sebelum direbus dan digoreng.
            </p>
            <p data-reveal>
              Hasilnya adalah pempek yang kenyal, gurih, dan beraroma ikan segar, dipadukan dengan cuko pedas manis
              racikan sendiri. Sekarang kamu bisa memesan langsung lewat website untuk diambil di toko atau diantar ke rumah.
            </p>
          </div>
          <div data-reveal className="mt-8 flex flex-wrap gap-3">
            <TLink
              to="/menu"
              className="btn-shine inline-flex items-center rounded-full bg-gofood px-7 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-gofood-dark"
            >
              Lihat Daftar Menu
            </TLink>
            <TLink
              to="/kontak"
              className="inline-flex items-center rounded-full border border-cuko/20 px-7 py-3.5 text-sm font-bold text-cuko transition hover:border-cuko"
            >
              Lokasi & Kontak
            </TLink>
          </div>
        </div>
        <div className="relative">
          <div data-clip className="relative aspect-[4/5] overflow-hidden rounded-[2rem]">
            <img
              data-parallax="8"
              src={images.kitchen}
              alt="Dapur Pempek Adip"
              className="absolute inset-x-0 -top-[10%] h-[120%] w-full object-cover"
            />
          </div>
          <div className="absolute -bottom-6 -left-4 rounded-2xl bg-amber px-6 py-4 text-cuko shadow-lg sm:-left-8">
            <div className="font-display text-3xl font-black">100%</div>
            <div className="text-sm font-semibold">Buatan tangan</div>
          </div>
        </div>
      </section>

      {/* RINGKASAN DAPUR */}
      <section className="grain relative overflow-hidden bg-cuko py-16 text-cream">
        <div className="relative z-10 mx-auto grid max-w-5xl gap-8 px-5 text-center sm:grid-cols-3 sm:px-8">
          <div>
            <div className="font-display text-5xl font-black text-amber">{menus.length}</div>
            <div className="mt-2 text-xs font-semibold uppercase tracking-widest text-cream/70">Pilihan menu</div>
          </div>
          <div>
            <div className="font-display text-5xl font-black text-amber">Setiap hari</div>
            <div className="mt-2 text-xs font-semibold uppercase tracking-widest text-cream/70">Digiling segar</div>
          </div>
          <div>
            <div className="font-display text-5xl font-black text-amber">7 Hari</div>
            <div className="mt-2 text-xs font-semibold uppercase tracking-widest text-cream/70">Buka tiap minggu</div>
          </div>
        </div>
      </section>

      {/* NILAI */}
      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="max-w-2xl">
          <p data-reveal className="text-xs font-bold uppercase tracking-widest text-gofood">
            Prinsip Dapur
          </p>
          <SplitWords
            text="Empat hal yang selalu kami *jaga*"
            className="mt-3 font-display text-4xl font-black leading-tight sm:text-5xl"
            accentClass="text-gofood italic"
          />
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {VALUES.map((v) => (
            <div
              key={v.t}
              data-reveal
              className="flex gap-5 rounded-3xl bg-white p-7 ring-1 ring-cuko/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sand font-display text-lg font-black text-cuko">
                {v.num}
              </div>
              <div>
                <h3 className="font-display text-2xl font-black">{v.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-cuko/70">{v.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 pb-24 sm:px-8">
        <div data-clip className="relative mx-auto h-72 max-w-7xl overflow-hidden rounded-[2.5rem] sm:h-96">
          <img data-parallax="12" src={images.lenjer} alt="Pempek goreng Pempek Adip" className="absolute inset-x-0 -top-[15%] h-[130%] w-full object-cover" />
          <div className="absolute inset-0 bg-cuko/45" />
          <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
            <p className="max-w-2xl font-display text-3xl font-black text-cream sm:text-5xl">
              "Sekali gigit, langsung terasa khas Palembang."
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
