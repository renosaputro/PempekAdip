import hero from "./assets/hero.jpg";
import lenjer from "./assets/lenjer.jpg";
import tekwan from "./assets/tekwan.jpg";
import kitchen from "./assets/kitchen.jpg";

/**
 * ⚙️ PENGATURAN UTAMA
 * Ganti `gofoodUrl` dengan link GoFood resmi toko Pempek Adip
 * (contoh: https://gofood.link/a/xxxxxx atau https://gofood.co.id/palembang/restaurant/...).
 * Semua tombol "Pesan" di website otomatis memakai link ini.
 */
export const SITE = {
  name: "Pempek Adip",
  tagline: "Rasa asli Palembang",
  gofoodUrl: "https://gofood.co.id/",
  shopeefoodUrl: "https://shopee.co.id/m/shopeefood",
  // Nomor WhatsApp toko format internasional tanpa '+' (contoh: 6281234567890)
  whatsapp: "6285874106998",
  address: "Karang Melati, Kec. Semendawai Tim., Kabupaten Ogan Komering Ulu Timur, Sumatera Selatan 32185",
  storeCoords: { lat: -3.9461, lng: 104.812 },
  phone: "0858-7410-6998",
  instagram: "@pempekadip",
  hours: [
    { day: "Senin – Jumat", time: "09.00 – 21.00" },
    { day: "Sabtu – Minggu", time: "08.00 – 22.00" },
  ],
  mapQuery: "Karang Melati, Kec. Semendawai Tim., Kabupaten Ogan Komering Ulu Timur, Sumatera Selatan 32185",
};

export const images = { hero, lenjer, tekwan, kitchen };

export const CATEGORIES = ["Semua", "Pempek", "Kuah & Lainnya", "Paket"];

export const MENU = [
  {
    id: "kapal-selam-besar",
    name: "Kapal Selam Besar",
    desc: "Pempek isi telur ayam utuh, kenyal dan gurih, disiram cuko pedas manis.",
    price: 22000,
    cat: "Pempek",
    img: hero,
    pos: "50% 50%",
    tag: "Favorit",
  },
  {
    id: "lenjer",
    name: "Pempek Lenjer",
    desc: "Pempek panjang klasik dari ikan tenggiri pilihan, digoreng garing di luar.",
    price: 13000,
    cat: "Pempek",
    img: lenjer,
    pos: "30% 50%",
  },
  {
    id: "adaan",
    name: "Pempek Adaan",
    desc: "Bulat mungil bertabur bawang goreng, renyah dan harum.",
    price: 10000,
    cat: "Pempek",
    img: lenjer,
    pos: "80% 40%",
  },
  {
    id: "kapal-selam-kecil",
    name: "Kapal Selam Kecil",
    desc: "Versi mini isi telur puyuh-ayam, pas untuk camilan sendiri.",
    price: 15000,
    cat: "Pempek",
    img: hero,
    pos: "20% 60%",
  },
  {
    id: "kulit",
    name: "Pempek Kulit",
    desc: "Dibuat dari kulit ikan, bertekstur chewy dengan rasa gurih khas.",
    price: 12000,
    cat: "Pempek",
    img: lenjer,
    pos: "55% 70%",
    tag: "Unik",
  },
  {
    id: "pistel",
    name: "Pistel",
    desc: "Pempek isi pepaya muda tumis berbumbu, manis gurih dan segar.",
    price: 14000,
    cat: "Pempek",
    img: hero,
    pos: "70% 30%",
  },
  {
    id: "lenggang",
    name: "Lenggang",
    desc: "Telur dadar campur pempek, dipanggang dan disajikan dengan cuko.",
    price: 20000,
    cat: "Pempek",
    img: hero,
    pos: "40% 40%",
  },
  {
    id: "tekwan",
    name: "Tekwan",
    desc: "Kuah udang gurih dengan bakso ikan, jamur, soun, dan bengkoang.",
    price: 25000,
    cat: "Kuah & Lainnya",
    img: tekwan,
    pos: "50% 50%",
    tag: "Hangat",
  },
  {
    id: "model",
    name: "Model",
    desc: "Pempek isi tahu dan bakso ikan dalam kuah cuko encer yang segar.",
    price: 25000,
    cat: "Kuah & Lainnya",
    img: tekwan,
    pos: "30% 60%",
  },
  {
    id: "cuko",
    name: "Cuko Tambahan",
    desc: "Cuko racikan sendiri dari gula aren, cabai, dan bawang putih.",
    price: 5000,
    cat: "Kuah & Lainnya",
    img: hero,
    pos: "5% 45%",
  },
  {
    id: "paket-berdua",
    name: "Paket Berdua",
    desc: "2 Kapal Selam, 2 Lenjer, 2 Adaan, dan cuko ekstra untuk berdua.",
    price: 75000,
    cat: "Paket",
    img: lenjer,
    pos: "50% 50%",
    tag: "Hemat",
  },
  {
    id: "paket-keluarga",
    name: "Paket Keluarga",
    desc: "4 Kapal Selam, 4 Lenjer, 4 Adaan, 2 Pistel, dan cuko untuk 4–5 orang.",
    price: 145000,
    cat: "Paket",
    img: hero,
    pos: "60% 50%",
    tag: "Best Seller",
  },
];

export const formatRupiah = (n) => "Rp " + n.toLocaleString("id-ID");

export const NAV = [
  { to: "/", label: "Beranda" },
  { to: "/menu", label: "Menu" },
  { to: "/cerita", label: "Cerita Kami" },
  { to: "/pesan", label: "Cara Pesan" },
  { to: "/kontak", label: "Kontak" },
];

export const PAGE_NAMES = {
  "/": "Beranda",
  "/menu": "Menu",
  "/cerita": "Cerita Kami",
  "/pesan": "Cara Pesan",
  "/kontak": "Kontak",
  "/keranjang": "Keranjang Saya",
  "/checkout": "Checkout",
  "/pembayaran": "Pembayaran",
  "/pesanan": "Pesanan Saya",
  "/lacak": "Lacak Pesanan",
  "/admin": "Admin Panel",
};
