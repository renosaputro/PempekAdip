import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import CheckoutMap from "../components/CheckoutMap.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatRupiah, SITE } from "../data.js";
import { resolveMenuImage } from "../hooks/useMenus.js";
import { validateCustomerName, validateIndonesianPhone } from "../utils/validators.js";

const DEFAULT_SHIPPING_FEE = 10000;

const PAYMENT_METHODS = [
  { id: "QRIS", label: "QRIS (Scan Instan)", desc: "Bebas biaya admin, otomatis terverifikasi" },
  { id: "Transfer Bank BCA", label: "Transfer Bank BCA", desc: "Virtual Account / Transfer cepat" },
  { id: "GoPay", label: "GoPay", desc: "Bayar langsung dari saldo GoPay" },
  { id: "DANA", label: "DANA", desc: "Bayar mudah dari dompet DANA" },
];

export default function Checkout() {
  const navigate = useNavigate();
  const {
    customerSession,
    selectedItems,
    selectedSubtotal,
    removeSelectedItems,
    refreshOrderCounts,
  } = useCart();

  const [deliveryType, setDeliveryType] = useState("pickup"); // "pickup" | "delivery"
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("QRIS");

  const nameValidation = validateCustomerName(customerName);
  const phoneValidation = validateIndonesianPhone(customerPhone);

  // State ongkir otomatis & WebGIS berdasarkan jarak (tanpa tombol hitung manual)
  const [distanceKm, setDistanceKm] = useState(null);
  const [destCoords, setDestCoords] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [matchedLocation, setMatchedLocation] = useState("");
  const [addressSuggestions, setAddressSuggestions] = useState([]);
  const [shippingFee, setShippingFee] = useState(0);
  const [estimating, setEstimating] = useState(false);
  const [estimateStatus, setEstimateStatus] = useState(""); // "" | "found" | "fallback"
  const [locatingGps, setLocatingGps] = useState(false);
  const skipNextAddressFetch = useRef(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Hitung jarak & ongkir OTOMATIS saat alamat diketik (debounce 800ms)
  useEffect(() => {
    if (deliveryType !== "delivery") {
      setDistanceKm(null);
      setDestCoords(null);
      setRouteCoords([]);
      setMatchedLocation("");
      setShippingFee(0);
      setEstimating(false);
      setEstimateStatus("");
      return;
    }

    if (skipNextAddressFetch.current) {
      skipNextAddressFetch.current = false;
      return;
    }

    const trimmed = address.trim();
    if (trimmed.length < 3) {
      setDistanceKm(null);
      setDestCoords(null);
      setRouteCoords([]);
      setMatchedLocation("");
      setShippingFee(DEFAULT_SHIPPING_FEE);
      setEstimating(false);
      setEstimateStatus("");
      return;
    }

    let cancelled = false;
    setEstimating(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/shipping/estimate?address=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        if (cancelled) return;
        if (data?.found && typeof data.distanceKm === "number") {
          setDistanceKm(data.distanceKm);
          setShippingFee(Number(data.shippingFee));
          setMatchedLocation(data.matchedAddress || "");
          setAddressSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
          if (typeof data.destLat === "number" && typeof data.destLng === "number") {
            setDestCoords({ lat: data.destLat, lng: data.destLng });
          }
          setRouteCoords(Array.isArray(data.routeCoords) ? data.routeCoords : []);
          setEstimateStatus("found");
        } else {
          setDistanceKm(null);
          setDestCoords(null);
          setRouteCoords([]);
          setMatchedLocation("");
          setAddressSuggestions([]);
          setShippingFee(Number(data?.shippingFee || DEFAULT_SHIPPING_FEE));
          setEstimateStatus("fallback");
        }
      } catch {
        if (!cancelled) {
          setDistanceKm(null);
          setDestCoords(null);
          setRouteCoords([]);
          setMatchedLocation("");
          setShippingFee(DEFAULT_SHIPPING_FEE);
          setEstimateStatus("fallback");
        }
      } finally {
        if (!cancelled) setEstimating(false);
      }
    }, 650);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [deliveryType, address]);

  const estimateByCoords = async (latitude, longitude) => {
    setError("");
    setEstimating(true);
    setDestCoords({ lat: latitude, lng: longitude });
    try {
      const res = await fetch(
        `/api/shipping/estimate?lat=${latitude}&lng=${longitude}&reverse=1`
      );
      const data = await res.json();
      if (data?.matchedAddress) {
        skipNextAddressFetch.current = true;
        setAddress(data.matchedAddress);
      } else {
        skipNextAddressFetch.current = true;
        setAddress(`Koordinat (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`);
      }
      if (typeof data?.distanceKm === "number") {
        setDistanceKm(data.distanceKm);
        setShippingFee(Number(data.shippingFee));
        setRouteCoords(Array.isArray(data.routeCoords) ? data.routeCoords : []);
        setEstimateStatus("found");
      }
    } catch {
      setEstimateStatus("fallback");
      setShippingFee(DEFAULT_SHIPPING_FEE);
    } finally {
      setEstimating(false);
    }
  };

  const handlePickSuggestion = async (sug) => {
    skipNextAddressFetch.current = true;
    setAddress(sug.displayName);
    setAddressSuggestions([]);
    setMatchedLocation(sug.displayName);
    setDestCoords({ lat: sug.lat, lng: sug.lng });
    setEstimating(true);
    try {
      const res = await fetch(`/api/shipping/estimate?lat=${sug.lat}&lng=${sug.lng}`);
      const data = await res.json();
      if (typeof data?.distanceKm === "number") {
        setDistanceKm(data.distanceKm);
        setShippingFee(Number(data.shippingFee));
        setRouteCoords(Array.isArray(data.routeCoords) ? data.routeCoords : []);
        setEstimateStatus("found");
      }
    } catch {
      setEstimateStatus("fallback");
      setShippingFee(DEFAULT_SHIPPING_FEE);
    } finally {
      setEstimating(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung deteksi lokasi GPS.");
      return;
    }
    setError("");
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await estimateByCoords(pos.coords.latitude, pos.coords.longitude);
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setError("Izin lokasi GPS ditolak. Kamu bisa klik langsung di peta atau ketik alamat secara manual.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const activeShippingFee = deliveryType === "delivery" ? shippingFee || DEFAULT_SHIPPING_FEE : 0;
  const total = selectedSubtotal + activeShippingFee;

  if (selectedItems.length === 0) {
    return (
      <>
        <PageHeader
          eyebrow="Checkout"
          title="Belum ada produk *dipilih*"
          subtitle="Pilih minimal satu produk di Keranjang Saya sebelum melanjutkan ke Checkout."
        />
        <section className="mx-auto max-w-xl px-5 py-16 text-center">
          <button
            type="button"
            onClick={() => navigate("/keranjang")}
            className="rounded-full bg-gofood px-7 py-3.5 text-sm font-bold text-white shadow-lg"
          >
            Kembali ke Keranjang
          </button>
        </section>
      </>
    );
  }

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setError("");
    setNameTouched(true);
    setPhoneTouched(true);

    if (!nameValidation.valid) {
      setError(nameValidation.error);
      return;
    }
    if (!phoneValidation.valid) {
      setError(phoneValidation.error);
      return;
    }
    if (deliveryType === "delivery" && address.trim().length < 10) {
      setError("Masukkan alamat pengiriman lengkap (minimal 10 karakter).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerSession,
          customerName: nameValidation.value,
          customerPhone: phoneValidation.normalized,
          deliveryType,
          address: deliveryType === "delivery" ? address.trim() : "",
          notes: notes.trim(),
          paymentMethod,
          distanceKm: deliveryType === "delivery" ? distanceKm : null,
          destLat: deliveryType === "delivery" ? destCoords?.lat ?? null : null,
          destLng: deliveryType === "delivery" ? destCoords?.lng ?? null : null,
          items: selectedItems.map((i) => ({ id: i.id, name: i.name, qty: i.qty })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Gagal membuat pesanan. Silakan coba beberapa saat lagi.");
      }

      // Sesuai alur: setelah klik "Buat Pesanan" & pesanan terbuat -> produk OTOMATIS KELUAR dari keranjang
      removeSelectedItems();
      refreshOrderCounts();

      // Langsung masuk ke Halaman Pembayaran (Step 3)
      navigate(`/pembayaran/${encodeURIComponent(data.order.id)}`, { replace: true });
    } catch (err) {
      setError(err?.message || "Gagal membuat pesanan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Checkout"
        title="Konfirmasi *Pesanan*"
        subtitle="Pilih ambil di tempat atau kirim ke alamatmu. Ongkos kirim otomatis menyesuaikan jarak dari toko."
      />

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <form onSubmit={handleSubmitOrder} className="grid gap-8 lg:grid-cols-[1.45fr_1fr] lg:items-start">
          {/* Kolom Kiri: Metode Pengiriman, Alamat, Kontak & Metode Bayar */}
          <div className="space-y-6">
            {/* 1. Pilih Ambil di Tempat atau Kirim */}
            <div className="rounded-3xl border border-cuko/10 bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl font-black text-cuko">1. Metode Pengambilan</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDeliveryType("pickup")}
                  className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition ${
                    deliveryType === "pickup"
                      ? "border-gofood bg-gofood/5"
                      : "border-cuko/10 hover:border-cuko/25"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-bold text-cuko">Ambil di Tempat</span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      Gratis
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-cuko/65">
                    Ambil langsung di dapur {SITE.name} ({SITE.address}).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryType("delivery")}
                  className={`flex flex-col items-start rounded-2xl border-2 p-4 text-left transition ${
                    deliveryType === "delivery"
                      ? "border-gofood bg-gofood/5"
                      : "border-cuko/10 hover:border-cuko/25"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-bold text-cuko">Kirim ke Alamat</span>
                    <span className="rounded-full bg-amber/35 px-2.5 py-0.5 text-xs font-bold text-cuko">
                      Sesuai Jarak
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-cuko/65">
                    Ongkir otomatis dihitung dari jarak toko ({SITE.address}).
                  </p>
                </button>
              </div>
            </div>

            {/* 2. Data Pemesan & Alamat (jika kirim) */}
            <div className="rounded-3xl border border-cuko/10 bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl font-black text-cuko">
                2. Data Penerima {deliveryType === "delivery" ? "& Alamat Pengiriman" : ""}
              </h2>
              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="chk-name" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                      Nama Lengkap
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      value={customerName}
                      onBlur={() => setNameTouched(true)}
                      onChange={(e) => {
                        // Cegah angka masuk ke kolom nama
                        const cleaned = e.target.value.replace(/[0-9]/g, "");
                        setCustomerName(cleaned);
                      }}
                      placeholder="Nama asli pemesan"
                      className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm outline-none focus:bg-white ${
                        nameTouched && !nameValidation.valid
                          ? "border-gofood focus:border-gofood"
                          : "border-cuko/20 focus:border-gofood"
                      }`}
                    />
                    {nameTouched && !nameValidation.valid ? (
                      <p className="mt-1 text-xs font-semibold text-gofood">{nameValidation.error}</p>
                    ) : customerName.trim() && nameValidation.valid ? (
                      <p className="mt-1 text-xs font-semibold text-emerald-700">Nama valid</p>
                    ) : null}
                  </div>
                  <div>
                    <label htmlFor="chk-phone" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                      No. WhatsApp / HP Aktif
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={15}
                      value={customerPhone}
                      onBlur={() => setPhoneTouched(true)}
                      onChange={(e) => {
                        // Hanya izinkan angka dan opsional tanda '+' di awal
                        const raw = e.target.value;
                        const sanitized = raw.startsWith("+")
                          ? "+" + raw.slice(1).replace(/\D/g, "")
                          : raw.replace(/\D/g, "");
                        setCustomerPhone(sanitized);
                      }}
                      placeholder="0858xxxxxxxx"
                      className={`mt-1.5 w-full rounded-xl border bg-cream/40 px-4 py-3 text-sm outline-none focus:bg-white ${
                        phoneTouched && !phoneValidation.valid
                          ? "border-gofood focus:border-gofood"
                          : "border-cuko/20 focus:border-gofood"
                      }`}
                    />
                    {phoneTouched && !phoneValidation.valid ? (
                      <p className="mt-1 text-xs font-semibold text-gofood">{phoneValidation.error}</p>
                    ) : customerPhone.trim() && phoneValidation.valid ? (
                      <p className="mt-1 text-xs font-semibold text-emerald-700">
                        Nomor WhatsApp/HP Indonesia valid ({phoneValidation.normalized})
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-cuko/55">
                        Masukkan nomor aktif 10-13 digit (hanya angka, awalan 08 atau +628).
                      </p>
                    )}
                  </div>
                </div>

                {deliveryType === "delivery" && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                        Alamat Lengkap Pengiriman
                      </label>
                      <button
                        type="button"
                        onClick={handleUseGps}
                        disabled={locatingGps}
                        className="inline-flex items-center gap-1.5 rounded-full bg-sand/80 px-3 py-1 text-xs font-bold text-cuko transition hover:bg-amber hover:text-cuko disabled:opacity-50"
                      >
                        {locatingGps ? "Mendeteksi GPS..." : "Gunakan Lokasi Saya"}
                      </button>
                    </div>
                    <textarea
                      rows="3"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Contoh: Bandar Lampung, Mesuji, Kotabumi, Palembang, atau nama desa/jalan..."
                      className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-cream/40 px-4 py-3 text-sm outline-none focus:border-gofood focus:bg-white"
                    />

                    {/* Pilihan lokasi persis saat ada beberapa kecocokan (misal Mesuji Lampung vs Mesuji OKI) */}
                    {addressSuggestions.length > 1 && (
                      <div className="mt-2 rounded-xl border border-cuko/15 bg-white p-2 shadow-sm">
                        <p className="px-2 pb-1 text-[11px] font-bold text-cuko/55">
                          Pilih titik lokasi yang paling sesuai:
                        </p>
                        <ul className="space-y-1">
                          {addressSuggestions.map((sug, idx) => (
                            <li key={`${sug.lat}-${sug.lng}-${idx}`}>
                              <button
                                type="button"
                                onClick={() => handlePickSuggestion(sug)}
                                className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-cuko transition hover:bg-cream"
                              >
                                {sug.displayName}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Status estimasi jarak & ongkir otomatis */}
                    <div className="mt-2 min-h-[20px] text-xs">
                      {estimating ? (
                        <span className="inline-flex items-center gap-2 font-medium text-cuko/65">
                          <span className="h-3 w-3 animate-spin rounded-full border-2 border-gofood border-t-transparent" />
                          Menghitung jarak & ongkir otomatis...
                        </span>
                      ) : estimateStatus === "found" && distanceKm !== null ? (
                        <span className="font-semibold text-emerald-700">
                          ✓ Jarak terdeteksi ~{distanceKm.toLocaleString("id-ID")} km dari toko · Ongkir otomatis{" "}
                          {formatRupiah(activeShippingFee)}
                          {matchedLocation ? ` (${matchedLocation.split(",").slice(0, 3).join(",")})` : ""}
                        </span>
                      ) : estimateStatus === "fallback" ? (
                        <span className="text-cuko/60">
                          Menggunakan tarif kirim standar ({formatRupiah(activeShippingFee)}). Klik titik di peta atau cantumkan nama jalan/kecamatan untuk estimasi jarak akurat.
                        </span>
                      ) : (
                        <span className="text-cuko/55">
                          Tarif kirim: Rp 5.000 (sampai 2 km), tambah Rp 2.500/km berikutnya. Ongkir dihitung otomatis saat mengetik alamat atau klik peta.
                        </span>
                      )}
                    </div>

                    {/* Peta WebGIS Interaktif Leaflet (Pin Lokasi + Rute Jalan) */}
                    <CheckoutMap
                      destCoords={destCoords}
                      routeCoords={routeCoords}
                      onSelectCoords={estimateByCoords}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
                    Catatan Pesanan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Cuko dipisah, goreng agak garing..."
                    className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-cream/40 px-4 py-3 text-sm outline-none focus:border-gofood focus:bg-white"
                  />
                </div>
              </div>
            </div>

            {/* 3. Metode Pembayaran */}
            <div className="rounded-3xl border border-cuko/10 bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl font-black text-cuko">3. Metode Pembayaran</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {PAYMENT_METHODS.map((pm) => (
                  <label
                    key={pm.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition ${
                      paymentMethod === pm.id
                        ? "border-gofood bg-gofood/5"
                        : "border-cuko/10 hover:border-cuko/25"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={pm.id}
                      checked={paymentMethod === pm.id}
                      onChange={() => setPaymentMethod(pm.id)}
                      className="mt-1 h-4 w-4 accent-gofood"
                    />
                    <div>
                      <div className="text-sm font-bold text-cuko">{pm.label}</div>
                      <div className="mt-0.5 text-xs text-cuko/60">{pm.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Ringkasan Pesanan & Tombol Aksi */}
          <aside className="sticky top-28 rounded-3xl border border-cuko/10 bg-white p-6 shadow-md shadow-cuko/5">
            <h2 className="font-display text-2xl font-black text-cuko">Ringkasan Pesanan</h2>

            <ul className="mt-4 max-h-60 divide-y divide-cuko/10 overflow-y-auto pr-1">
              {selectedItems.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <img
                    src={item.img || resolveMenuImage(item.imgKey)}
                    alt={item.name}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-cuko">{item.name}</p>
                    <p className="text-xs text-cuko/60">
                      {item.qty} × {formatRupiah(item.price)}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-cuko">
                    {formatRupiah(item.price * item.qty)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-cuko/10 pt-4 text-sm">
              <div className="flex justify-between text-cuko/70">
                <span>Subtotal Produk</span>
                <span className="font-semibold text-cuko">{formatRupiah(selectedSubtotal)}</span>
              </div>
              <div className="flex justify-between text-cuko/70">
                <span>
                  Ongkos Kirim
                  {deliveryType === "delivery" && distanceKm !== null
                    ? ` (${distanceKm.toLocaleString("id-ID")} km)`
                    : ""}
                </span>
                <span className="font-semibold text-cuko">
                  {deliveryType === "pickup"
                    ? "Gratis (Ambil di Tempat)"
                    : estimating
                    ? "Menghitung..."
                    : formatRupiah(activeShippingFee)}
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-cuko/10 pt-3">
                <span className="font-bold text-cuko">Total Pembayaran</span>
                <span className="font-display text-2xl font-black text-gofood">
                  {formatRupiah(total)}
                </span>
              </div>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-gofood/30 bg-gofood/10 px-3.5 py-2.5 text-xs font-semibold text-gofood-dark">
                {error}
              </div>
            )}

            <div className="mt-6 space-y-2.5">
              <button
                type="submit"
                disabled={submitting || estimating}
                className="btn-shine w-full rounded-full bg-gofood px-6 py-4 text-sm font-bold text-white shadow-lg shadow-gofood/25 transition hover:bg-gofood-dark disabled:opacity-50"
              >
                {submitting ? "Membuat Pesanan..." : "Buat Pesanan"}
              </button>

              <button
                type="button"
                onClick={() => navigate("/keranjang")}
                disabled={submitting}
                className="w-full rounded-full border border-cuko/20 px-6 py-3 text-sm font-bold text-cuko transition hover:border-cuko hover:bg-cuko/5"
              >
                Kembali ke Keranjang
              </button>
            </div>
          </aside>
        </form>
      </section>
    </>
  );
}
