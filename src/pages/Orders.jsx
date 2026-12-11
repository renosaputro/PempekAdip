import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import TLink from "../components/TLink.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatRupiah } from "../data.js";
import { resolveMenuImage } from "../hooks/useMenus.js";

const TABS = [
  { key: "unpaid", label: "Belum Bayar" },
  { key: "packed", label: "Dikemas" },
  { key: "shipped", label: "Dikirim / Siap" },
  { key: "completed", label: "Selesai" },
  { key: "cancelled", label: "Dibatalkan" },
];

const STATUS_BADGE = {
  unpaid: { text: "Menunggu Pembayaran", cls: "bg-amber text-cuko" },
  packed: { text: "Dikemas", cls: "bg-emerald-600 text-white" },
  shipped: { text: "Dikirim / Siap Diambil", cls: "bg-sky-600 text-white" },
  completed: { text: "Selesai", cls: "bg-cuko text-cream" },
  cancelled: { text: "Dibatalkan", cls: "bg-gofood text-white" },
};

function CountdownBadge({ expiresAt, onExpire }) {
  const [ms, setMs] = useState(() => Math.max(0, new Date(expiresAt).getTime() - Date.now()));

  useEffect(() => {
    const target = new Date(expiresAt).getTime();
    let expiredFired = false;

    const timer = setInterval(() => {
      const diff = target - Date.now();
      if (diff <= 0) {
        setMs(0);
        if (!expiredFired) {
          expiredFired = true;
          onExpire?.();
        }
      } else {
        setMs(diff);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt, onExpire]);

  const totalSec = Math.floor(ms / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-gofood/10 px-3 py-1 font-mono text-xs font-extrabold text-gofood">
      Sisa {mins}:{secs}
    </span>
  );
}

export default function Orders() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { customerSession, addToCart, refreshOrderCounts } = useCart();

  const activeTab = TABS.some((t) => t.key === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "unpaid";

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders?session=${encodeURIComponent(customerSession)}`);
      if (!res.ok) throw new Error("Gagal memuat pesanan");
      const data = await res.json();
      setOrders(Array.isArray(data?.orders) ? data.orders : []);
      refreshOrderCounts();
    } catch {
      // ignore if offline
    } finally {
      setLoading(false);
    }
  }, [customerSession, refreshOrderCounts]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const setTab = (key) => {
    setSearchParams({ tab: key });
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm("Batalkan pesanan ini?")) return;
    setBusyId(orderId);
    try {
      await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/cancel?session=${encodeURIComponent(
          customerSession
        )}`,
        { method: "POST" }
      );
      await loadOrders();
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyAgain = (order) => {
    for (const it of order.items) {
      addToCart(
        {
          id: it.menuId,
          name: it.menuName,
          price: it.price,
          imgKey: it.imgKey,
          stock: 99,
        },
        it.qty
      );
    }
    navigate("/keranjang");
  };

  const counts = useMemo(() => {
    const map = {};
    for (const t of TABS) map[t.key] = 0;
    for (const o of orders) {
      if (map[o.status] !== undefined) map[o.status] += 1;
    }
    return map;
  }, [orders]);

  const filtered = useMemo(
    () => orders.filter((o) => o.status === activeTab),
    [orders, activeTab]
  );

  return (
    <>
      <PageHeader
        eyebrow="Riwayat & Status"
        title="Pesanan *Saya*"
        subtitle="Pantau status pembayaran, pengemasan, pengiriman, atau lanjutkan pembayaran yang tertunda."
      />

      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        {/* Banner Lacak Pesanan dari Perangkat Lain */}
        <div className="relative z-10 mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cuko/10 bg-white px-5 py-4 shadow-xs">
          <div>
            <p className="text-sm font-bold text-cuko">Pesan dari HP atau browser lain?</p>
            <p className="text-xs text-cuko/65">
              Lacak pesananmu dengan Kode Pesanan dan Nomor HP
            </p>
          </div>
          <TLink
            to="/lacak"
            className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-cuko px-5 py-2.5 text-xs font-bold text-cream transition hover:bg-cuko-soft"
          >
            Lacak Pesanan
          </TLink>
        </div>

        {/* Tabs Status */}
        <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition ${
                  active
                    ? "bg-cuko text-cream shadow-lg shadow-cuko/20"
                    : "bg-sand/70 text-cuko/75 hover:bg-sand hover:text-cuko"
                }`}
              >
                {t.label}
                {counts[t.key] > 0 && (
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-xs font-black ${
                      active ? "bg-amber text-cuko" : "bg-cuko/10 text-cuko"
                    }`}
                  >
                    {counts[t.key]}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Daftar Kartu Pesanan */}
        <div className="mt-8 space-y-5">
          {loading ? (
            <div className="rounded-3xl bg-white p-12 text-center text-sm text-cuko/60 shadow-sm">
              Memuat pesananmu...
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-cuko/10 bg-white p-12 text-center shadow-sm">
              <p className="font-display text-2xl font-black text-cuko">
                Belum ada pesanan di tab "{TABS.find((t) => t.key === activeTab)?.label}"
              </p>
              <p className="mt-2 text-sm text-cuko/60">
                Yuk jelajahi menu pempek hangat dan tambahkan ke keranjang!
              </p>
              <TLink
                to="/menu"
                className="mt-6 inline-flex rounded-full bg-gofood px-7 py-3 text-sm font-bold text-white shadow-md hover:bg-gofood-dark"
              >
                Lihat Menu
              </TLink>
            </div>
          ) : (
            filtered.map((order) => {
              const badge = STATUS_BADGE[order.status] || STATUS_BADGE.unpaid;
              return (
                <article
                  key={order.id}
                  className="overflow-hidden rounded-3xl border border-cuko/10 bg-white shadow-sm"
                >
                  {/* Header Kartu */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cuko/10 bg-cream/50 px-5 py-3.5 sm:px-6">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-sm font-black text-cuko">{order.id}</span>
                      <span className="text-xs text-cuko/55">
                        {new Date(order.createdAt).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.status === "unpaid" && order.expiresAt && (
                        <CountdownBadge expiresAt={order.expiresAt} onExpire={loadOrders} />
                      )}
                      <span className={`rounded-full px-3.5 py-1 text-xs font-bold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </div>
                  </div>

                  {/* Daftar Item */}
                  <div className="divide-y divide-cuko/10 px-5 py-2 sm:px-6">
                    {order.items.map((it) => (
                      <div key={it.id} className="flex items-center gap-3.5 py-3">
                        <img
                          src={resolveMenuImage(it.imgKey)}
                          alt={it.menuName}
                          className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-cuko/10"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-base font-black text-cuko">
                            {it.menuName}
                          </p>
                          <p className="text-xs text-cuko/60">
                            {it.qty} × {formatRupiah(it.price)}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-cuko">
                          {formatRupiah(it.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Info Pengiriman & Aksi */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-cuko/10 bg-sand/25 px-5 py-4 sm:px-6">
                    <div className="text-xs text-cuko/70">
                      <p>
                        <strong>{order.customerName}</strong> ({order.customerPhone}) ·{" "}
                        <strong>
                          {order.deliveryType === "delivery" ? "Kirim ke Alamat" : "Ambil di Tempat"}
                        </strong>{" "}
                        · {order.paymentMethod}
                      </p>
                      {order.deliveryType === "delivery" && order.address && (
                        <p className="mt-0.5 text-cuko/60">Alamat: {order.address}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-right">
                        <p className="text-[11px] text-cuko/60">Total Pesanan</p>
                        <p className="font-display text-xl font-black text-gofood">
                          {formatRupiah(order.total)}
                        </p>
                      </div>

                      {order.status === "unpaid" && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(order.id)}
                            disabled={busyId === order.id}
                            className="rounded-full border border-cuko/20 px-4 py-2 text-xs font-bold text-cuko/75 transition hover:border-gofood hover:text-gofood"
                          >
                            Batalkan
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/pembayaran/${encodeURIComponent(order.id)}`)}
                            className="rounded-full bg-gofood px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-gofood/25 transition hover:bg-gofood-dark"
                          >
                            Bayar Sekarang
                          </button>
                        </div>
                      )}

                      {order.status === "cancelled" && (
                        <button
                          type="button"
                          onClick={() => handleBuyAgain(order)}
                          className="rounded-full bg-cuko px-5 py-2.5 text-xs font-bold text-cream transition hover:bg-cuko-soft"
                        >
                          Beli Lagi
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </>
  );
}
