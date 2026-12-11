import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatRupiah, SITE } from "../data.js";
import { resolveMenuImage } from "../hooks/useMenus.js";

function formatCountdown(ms) {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function loadSnapScript(scriptUrl, clientKey) {
  return new Promise((resolve, reject) => {
    if (window.snap) {
      resolve(window.snap);
      return;
    }
    const existing = document.querySelector(`script[src="${scriptUrl}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.snap));
      existing.addEventListener("error", reject);
      return;
    }
    const script = document.createElement("script");
    script.src = scriptUrl;
    script.setAttribute("data-client-key", clientKey);
    script.async = true;
    script.onload = () => resolve(window.snap);
    script.onerror = () => reject(new Error("Gagal memuat layanan pembayaran. Silakan muat ulang halaman."));
    document.body.appendChild(script);
  });
}

export default function Payment() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { customerSession, refreshOrderCounts } = useCart();

  const [order, setOrder] = useState(null);
  const [gatewayConfig, setGatewayConfig] = useState({ configured: false, clientKey: "", snapScriptUrl: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [remainingMs, setRemainingMs] = useState(0);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [openingSnap, setOpeningSnap] = useState(false);
  const pollingRef = useRef(null);

  const loadOrder = useCallback(async () => {
    try {
      const [ordRes, cfgRes] = await Promise.all([
        fetch(`/api/orders/${encodeURIComponent(orderId)}?session=${encodeURIComponent(customerSession)}`),
        fetch("/api/payment/config"),
      ]);
      const ordData = await ordRes.json().catch(() => ({}));
      const cfgData = await cfgRes.json().catch(() => ({}));
      if (!ordRes.ok) throw new Error(ordData?.error || "Pesanan tidak ditemukan.");
      setOrder(ordData.order);
      if (cfgRes.ok) setGatewayConfig(cfgData);
      if (ordData.order?.expiresAt) {
        const diff = new Date(ordData.order.expiresAt).getTime() - Date.now();
        setRemainingMs(Math.max(0, diff));
      }
      refreshOrderCounts();
    } catch (err) {
      setError(err?.message || "Gagal memuat detail pembayaran.");
    } finally {
      setLoading(false);
    }
  }, [orderId, customerSession, refreshOrderCounts]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Countdown timer live setiap detik
  useEffect(() => {
    if (!order || order.status !== "unpaid" || !order.expiresAt) return;
    const target = new Date(order.expiresAt).getTime();

    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        setRemainingMs(0);
        loadOrder();
      } else {
        setRemainingMs(diff);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [order, loadOrder]);

  // Cek status pembayaran RESMI ke server -> Midtrans API (tanpa duga-dugaan)
  const verifyWithServer = useCallback(
    async ({ silent = false } = {}) => {
      if (!order) return;
      if (!silent) {
        setError("");
        setInfoMsg("");
        setCheckingStatus(true);
      }
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(order.id)}/verify-payment?session=${encodeURIComponent(
            customerSession
          )}`,
          {
            method: "POST",
          }
        );
        const data = await res.json().catch(() => ({}));
        if (data?.order) {
          setOrder(data.order);
          refreshOrderCounts();
        }
        if (data?.verified) {
          setInfoMsg("Pembayaran berhasil terverifikasi.");
        } else if (!res.ok) {
          if (!silent) setError(data?.error || "Pembayaran belum ditemukan. Selesaikan pembayaran terlebih dahulu.");
        } else if (data?.message && !silent) {
          setInfoMsg(data.message);
        }
      } catch (err) {
        if (!silent) setError(err?.message || "Gagal memeriksa status pembayaran.");
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [order, customerSession, refreshOrderCounts]
  );

  // Auto-poll status Midtrans setiap 7 detik saat pesanan unpaid & Midtrans aktif
  useEffect(() => {
    if (!order || order.status !== "unpaid" || !gatewayConfig.configured || !order.snapToken) {
      return;
    }
    pollingRef.current = setInterval(() => {
      verifyWithServer({ silent: true });
    }, 7000);
    return () => clearInterval(pollingRef.current);
  }, [order, gatewayConfig.configured, verifyWithServer]);

  const handleOpenMidtrans = async () => {
    if (!order?.snapToken && !order?.paymentUrl) return;
    setError("");
    setInfoMsg("");
    setOpeningSnap(true);
    try {
      // Jika MIDTRANS_CLIENT_KEY tersedia, buka popup Snap; jika hanya SERVER_KEY, buka halaman bayar resmi Midtrans
      if (gatewayConfig.clientKey && order.snapToken) {
        const snap = await loadSnapScript(gatewayConfig.snapScriptUrl, gatewayConfig.clientKey);
        snap.pay(order.snapToken, {
          onSuccess: () => {
            verifyWithServer({ silent: false });
          },
          onPending: () => {
            setInfoMsg("Instruksi pembayaran sudah dibuat. Selesaikan pembayaran lalu klik Cek Status Pembayaran.");
            verifyWithServer({ silent: true });
          },
          onError: () => {
            setError("Terjadi kendala saat memproses pembayaran. Silakan coba lagi.");
          },
          onClose: () => {
            verifyWithServer({ silent: true });
          },
        });
      } else if (order.paymentUrl) {
        window.open(order.paymentUrl, "_blank", "noopener,noreferrer");
        setInfoMsg("Halaman pembayaran dibuka di tab baru. Setelah selesai bayar, status pesanan otomatis diperbarui.");
      } else {
        setError("Tautan pembayaran belum tersedia. Coba muat ulang halaman.");
      }
    } catch {
      if (order.paymentUrl) {
        window.open(order.paymentUrl, "_blank", "noopener,noreferrer");
        setInfoMsg("Halaman pembayaran dibuka di tab baru. Setelah selesai bayar, klik Cek Status Pembayaran.");
      } else {
        setError("Gagal membuka jendela pembayaran. Silakan coba lagi.");
      }
    } finally {
      setOpeningSnap(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Pembayaran"
        title="Selesaikan *Pembayaran*"
        subtitle="Selesaikan pembayaran sebelum batas waktu berakhir agar pesanan segera kami siapkan."
      />

      <section className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-20">
        {loading ? (
          <div className="rounded-3xl bg-white p-12 text-center text-sm text-cuko/65 shadow-sm">
            Memuat rincian pembayaran...
          </div>
        ) : !order ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-sm">
            <p className="font-bold text-gofood">{error || "Pesanan tidak ditemukan."}</p>
            <button
              type="button"
              onClick={() => navigate("/pesanan")}
              className="mt-5 rounded-full bg-cuko px-6 py-3 text-sm font-bold text-cream"
            >
              Lihat Pesanan Saya
            </button>
          </div>
        ) : order.status === "packed" || order.status === "shipped" || order.status === "completed" ? (
          /* STEP 5: PEMBAYARAN BENAR-BENAR TERVERIFIKASI -> DIKEMAS */
          <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-lg sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl font-black text-emerald-700">
              ✓
            </div>
            <span className="mt-5 inline-block rounded-full bg-emerald-600 px-4 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Pembayaran Berhasil · Sedang Dikemas
            </span>
            <h2 className="mt-4 font-display text-3xl font-black text-cuko sm:text-4xl">
              Terima kasih, {order.customerName}!
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-cuko/70">
              Pembayaran untuk pesanan <strong className="text-cuko">{order.id}</strong> sudah kami terima.
              Dapur {SITE.name} sedang menyiapkan pesananmu.
            </p>

            <div className="mt-6 rounded-2xl bg-cream/70 p-4 text-left text-sm">
              <div className="flex justify-between py-1">
                <span className="text-cuko/65">Total Dibayar</span>
                <span className="font-black text-cuko">{formatRupiah(order.total)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-cuko/65">Metode Pembayaran</span>
                <span className="font-bold text-cuko">{order.paymentMethod}</span>
              </div>
              {order.paymentRef && (
                <div className="flex justify-between py-1">
                  <span className="text-cuko/65">Nomor Referensi</span>
                  <span className="font-mono text-xs font-bold text-cuko">{order.paymentRef}</span>
                </div>
              )}
              <div className="flex justify-between py-1">
                <span className="text-cuko/65">Pengambilan</span>
                <span className="font-bold text-cuko">
                  {order.deliveryType === "delivery" ? "Kirim ke Alamat" : "Ambil di Tempat"}
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/pesanan?tab=packed")}
                className="rounded-full bg-gofood px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-gofood/25 transition hover:bg-gofood-dark"
              >
                Lihat Pesanan Saya
              </button>
              <button
                type="button"
                onClick={() => navigate("/menu")}
                className="rounded-full border border-cuko/20 px-6 py-3.5 text-sm font-bold text-cuko transition hover:border-cuko"
              >
                Pesan Menu Lain
              </button>
            </div>
          </div>
        ) : order.status === "cancelled" ? (
          /* DIBATALKAN OTOMATIS KARENA BATAS WAKTU HABIS */
          <div className="rounded-3xl border border-gofood/25 bg-white p-8 text-center shadow-lg sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gofood/10 font-display text-2xl font-black text-gofood">
              !
            </div>
            <span className="mt-5 inline-block rounded-full bg-gofood px-4 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Pesanan Dibatalkan
            </span>
            <h2 className="mt-4 font-display text-3xl font-black text-cuko">
              Batas Waktu Pembayaran Habis
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-cuko/65">
              Batas waktu pembayaran untuk pesanan <strong>{order.id}</strong> telah berakhir sehingga pesanan dibatalkan.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/pesanan?tab=cancelled")}
                className="rounded-full bg-cuko px-7 py-3.5 text-sm font-bold text-cream"
              >
                Lihat Pesanan Saya
              </button>
              <button
                type="button"
                onClick={() => navigate("/menu")}
                className="rounded-full bg-gofood px-7 py-3.5 text-sm font-bold text-white"
              >
                Beli Ulang di Menu
              </button>
            </div>
          </div>
        ) : (
          /* STEP 3 & 4: MENUNGGU PEMBAYARAN + VERIFIKASI OTOMATIS MIDTRANS */
          <div className="space-y-6">
            <div className="rounded-3xl border border-amber/50 bg-cuko p-6 text-cream shadow-xl sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-amber px-3.5 py-1 text-xs font-black uppercase tracking-wider text-cuko">
                    MENUNGGU PEMBAYARAN
                  </span>
                  <p className="mt-3 text-xs text-cream/70">Kode Pesanan</p>
                  <p className="font-display text-2xl font-black tracking-tight">{order.id}</p>
                </div>

                <div className="rounded-2xl bg-cream/10 px-5 py-3 text-center backdrop-blur">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber">
                    Batas Waktu Bayar
                  </p>
                  <p className="mt-1 font-mono text-3xl font-black text-cream">
                    {formatCountdown(remainingMs)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-baseline justify-between border-t border-cream/15 pt-4">
                <span className="text-sm text-cream/75">Total Tagihan ({order.paymentMethod})</span>
                <span className="font-display text-3xl font-black text-amber">
                  {formatRupiah(order.total)}
                </span>
              </div>
            </div>

            <div className="rounded-3xl border border-cuko/10 bg-white p-6 shadow-sm sm:p-8">
              <h3 className="font-display text-xl font-black text-cuko">
                Instruksi Pembayaran
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-cuko/70">
                Klik tombol di bawah untuk membayar melalui QRIS, Virtual Account BCA, GoPay, atau DANA.
                Status pesanan akan diperbarui otomatis setelah pembayaran berhasil.
              </p>

              {!gatewayConfig.configured || (!order.snapToken && !order.paymentUrl) ? (
                <div className="mt-5 rounded-2xl border border-amber/60 bg-amber/15 p-5 text-sm text-cuko">
                  <p className="font-bold">Layanan pembayaran online sedang tidak tersedia</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-cuko/80">
                    Mohon muat ulang halaman beberapa saat lagi atau hubungi WhatsApp {SITE.name} di{" "}
                    <a
                      href={`https://wa.me/${SITE.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-gofood underline"
                    >
                      {SITE.phone}
                    </a>{" "}
                    untuk bantuan pembayaran pesanan <span className="font-mono font-bold">{order.id}</span>.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={handleOpenMidtrans}
                    disabled={openingSnap || remainingMs <= 0}
                    className="btn-shine flex w-full items-center justify-center gap-2 rounded-full bg-gofood px-6 py-4 text-sm font-bold text-white shadow-lg shadow-gofood/25 transition hover:bg-gofood-dark disabled:opacity-50"
                  >
                    {openingSnap ? "Membuka pembayaran..." : `Bayar Sekarang (${order.paymentMethod})`}
                  </button>

                  <button
                    type="button"
                    onClick={() => verifyWithServer({ silent: false })}
                    disabled={checkingStatus || remainingMs <= 0}
                    className="flex w-full items-center justify-center gap-2 rounded-full border border-cuko/20 bg-cream/60 px-6 py-3.5 text-sm font-bold text-cuko transition hover:border-cuko hover:bg-cream disabled:opacity-50"
                  >
                    {checkingStatus ? "Memeriksa status..." : "Cek Status Pembayaran"}
                  </button>
                </div>
              )}

              {infoMsg && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                  {infoMsg}
                </div>
              )}

              {error && (
                <div className="mt-4 rounded-xl border border-gofood/30 bg-gofood/10 px-4 py-2.5 text-xs font-semibold text-gofood-dark">
                  {error}
                </div>
              )}

              {/* Rincian Produk */}
              <div className="mt-6 border-t border-cuko/10 pt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-cuko/60">
                  Rincian Pesanan
                </p>
                <ul className="mt-3 space-y-2.5">
                  {order.items.map((it) => (
                    <li key={it.id} className="flex items-center justify-between gap-3 text-sm">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveMenuImage(it.imgKey)}
                          alt={it.menuName}
                          className="h-10 w-10 rounded-lg object-cover"
                        />
                        <span>
                          <strong className="text-cuko">{it.menuName}</strong>{" "}
                          <span className="text-cuko/60">x {it.qty}</span>
                        </span>
                      </div>
                      <span className="font-bold text-cuko">{formatRupiah(it.subtotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => navigate("/pesanan?tab=unpaid")}
                  className="w-full rounded-full border border-cuko/20 px-6 py-3 text-sm font-bold text-cuko transition hover:border-cuko hover:bg-cuko/5"
                >
                  Bayar Nanti
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
