import { useState } from "react";
import PageHeader from "../components/PageHeader.jsx";
import TLink from "../components/TLink.jsx";
import { formatRupiah } from "../data.js";
import { resolveMenuImage } from "../hooks/useMenus.js";
import { validateIndonesianPhone } from "../utils/validators.js";

const STATUS_INFO = {
  unpaid: { label: "Menunggu Pembayaran", cls: "bg-amber text-cuko" },
  packed: { label: "Dikemas", cls: "bg-emerald-600 text-white" },
  shipped: { label: "Dikirim / Siap Diambil", cls: "bg-sky-600 text-white" },
  completed: { label: "Selesai", cls: "bg-cuko text-cream" },
  cancelled: { label: "Dibatalkan", cls: "bg-gofood text-white" },
};

export default function TrackOrder() {
  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);

  const handleTrack = async (e) => {
    e.preventDefault();
    setError("");
    setOrder(null);

    if (!orderId.trim()) {
      setError("Masukkan Kode Pesanan (contoh: PA-261211-A1B2C3).");
      return;
    }
    const phoneCheck = validateIndonesianPhone(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderId.trim().toUpperCase(),
          phone: phoneCheck.normalized,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Pesanan tidak ditemukan.");
      }
      setOrder(data.order);
    } catch (err) {
      setError(err?.message || "Gagal melacak pesanan.");
    } finally {
      setLoading(false);
    }
  };

  const badge = order ? STATUS_INFO[order.status] || STATUS_INFO.unpaid : null;

  return (
    <>
      <PageHeader
        eyebrow="Lacak Pesanan"
        title="Cek status *pesananmu*"
        subtitle="Masukkan Kode Pesanan dan Nomor HP pemesan. Data biodata tetap terlindungi dan tidak ditampilkan ke pihak lain."
      />

      <section className="mx-auto max-w-2xl px-5 py-14 sm:px-8 sm:py-20">
        <form
          onSubmit={handleTrack}
          className="space-y-4 rounded-3xl border border-cuko/10 bg-white p-6 shadow-sm sm:p-8"
        >
          <div>
            <label htmlFor="track-id" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
              Kode Pesanan
            </label>
            <input
              id="track-id"
              type="text"
              required
              value={orderId}
              onChange={(e) => setOrderId(e.target.value.toUpperCase())}
              placeholder="Contoh: PA-261211-A1B2C3"
              className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-cream/40 px-4 py-3 font-mono text-sm uppercase focus:border-gofood focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="track-phone" className="block text-xs font-bold uppercase tracking-wider text-cuko/70">
              Nomor HP / WhatsApp Pemesan
            </label>
            <input
              id="track-phone"
              type="tel"
              inputMode="numeric"
              required
              value={phone}
              onChange={(e) => {
                const raw = e.target.value;
                setPhone(raw.startsWith("+") ? "+" + raw.slice(1).replace(/\D/g, "") : raw.replace(/\D/g, ""));
              }}
              placeholder="0858xxxxxxxx"
              className="mt-1.5 w-full rounded-xl border border-cuko/20 bg-cream/40 px-4 py-3 text-sm focus:border-gofood focus:bg-white"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-gofood/30 bg-gofood/10 px-4 py-3 text-xs font-semibold text-gofood-dark">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-shine w-full rounded-full bg-gofood px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-gofood-dark disabled:opacity-50"
          >
            {loading ? "Mencari Pesanan..." : "Lacak Pesanan"}
          </button>
        </form>

        {order && (
          <div className="mt-8 overflow-hidden rounded-3xl border border-cuko/10 bg-white shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cuko/10 bg-cream/60 px-6 py-4">
              <div>
                <p className="font-mono text-sm font-black text-cuko">{order.id}</p>
                <p className="text-xs text-cuko/60">
                  {new Date(order.createdAt).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>
              <span className={`rounded-full px-3.5 py-1 text-xs font-bold ${badge.cls}`}>
                {badge.label}
              </span>
            </div>

            <div className="space-y-4 p-6">
              <div className="grid gap-3 rounded-2xl bg-cream/50 p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-cuko/55">Pemesan</p>
                  <p className="mt-0.5 font-bold text-cuko">
                    {order.customerName} ({order.customerPhoneMasked})
                  </p>
                </div>
                <div>
                  <p className="text-cuko/55">Pengambilan</p>
                  <p className="mt-0.5 font-bold text-cuko">
                    {order.deliveryType === "delivery"
                      ? `Kirim (${order.distanceKm ?? "-"} km) · ${order.addressMasked}`
                      : "Ambil di Tempat"}
                  </p>
                </div>
              </div>

              <ul className="divide-y divide-cuko/10">
                {order.items.map((it) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveMenuImage(it.imgKey)}
                        alt={it.menuName}
                        className="h-11 w-11 rounded-xl object-cover"
                      />
                      <div>
                        <p className="font-bold text-cuko">{it.menuName}</p>
                        <p className="text-xs text-cuko/60">
                          {it.qty} × {formatRupiah(it.price)}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-cuko">{formatRupiah(it.subtotal)}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-baseline justify-between border-t border-cuko/10 pt-4">
                <span className="text-sm font-bold text-cuko">Total ({order.paymentMethod})</span>
                <span className="font-display text-2xl font-black text-gofood">
                  {formatRupiah(order.total)}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 text-center">
          <TLink to="/pesanan" className="text-sm font-bold text-cuko hover:text-gofood">
            Kembali ke Pesanan Saya
          </TLink>
        </div>
      </section>
    </>
  );
}
