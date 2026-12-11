import PageHeader from "../components/PageHeader.jsx";
import TLink from "../components/TLink.jsx";
import { SITE } from "../data.js";

const Pin = () => (
  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
const Clock = () => (
  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
);
const Phone = () => (
  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" />
  </svg>
);
const Insta = () => (
  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
  </svg>
);

export default function Contact() {
  const cards = [
    { icon: <Pin />, t: "Alamat", c: <p>{SITE.address}</p> },
    {
      icon: <Clock />,
      t: "Jam Buka",
      c: (
        <ul className="space-y-1">
          {SITE.hours.map((h) => (
            <li key={h.day}>
              {h.day}: <b>{h.time}</b>
            </li>
          ))}
        </ul>
      ),
    },
    {
      icon: <Phone />,
      t: "WhatsApp",
      c: (
        <a
          href={`https://wa.me/${SITE.whatsapp}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline underline-offset-2 hover:text-amber"
        >
          {SITE.phone}
        </a>
      ),
    },
    { icon: <Insta />, t: "Instagram", c: <p>{SITE.instagram}</p> },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Kontak"
        title="Mampir ke toko atau *pesan* dari rumah"
        subtitle="Datang langsung ke dapur kami, pesan lewat website, atau hubungi kami di WhatsApp."
      />

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[1fr_1.2fr]">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {cards.map((c) => (
            <div
              key={c.t}
              data-reveal
              className="group rounded-3xl bg-white p-7 ring-1 ring-cuko/10 transition-all duration-300 hover:-translate-y-1 hover:bg-cuko hover:text-cream hover:shadow-xl"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/30 text-cuko transition-colors group-hover:bg-amber">
                {c.icon}
              </div>
              <h3 className="mt-5 font-display text-xl font-black">{c.t}</h3>
              <div className="mt-2 text-sm leading-relaxed text-cuko/70 transition-colors group-hover:text-cream/80">{c.c}</div>
            </div>
          ))}
        </div>

        <div data-reveal="right" className="flex flex-col gap-6">
          <div className="min-h-[360px] flex-1 overflow-hidden rounded-[2rem] bg-sand ring-1 ring-cuko/10">
            <iframe
              title="Lokasi Pempek Adip"
              src={`https://www.google.com/maps?q=${encodeURIComponent(SITE.mapQuery)}&output=embed`}
              className="h-full min-h-[360px] w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-cuko p-6 text-cream">
            <div>
              <div className="font-display text-2xl font-black">Ingin pesan sekarang?</div>
              <div className="mt-1 text-sm text-cream/75">
                Pilih menu langsung di website atau chat kami untuk pesanan acara.
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <TLink
                to="/menu"
                className="rounded-full bg-gofood px-5 py-2.5 text-sm font-bold text-white transition hover:bg-gofood-dark"
              >
                Lihat Menu
              </TLink>
              <a
                href={`https://wa.me/${SITE.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#1ebe5d]"
              >
                Chat WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
