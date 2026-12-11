import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import TLink from "../components/TLink.jsx";
import { useCart } from "../context/CartContext.jsx";
import { formatRupiah } from "../data.js";
import { resolveMenuImage } from "../hooks/useMenus.js";

export default function Cart() {
  const navigate = useNavigate();
  const {
    items,
    selectedItems,
    selectedCount,
    selectedSubtotal,
    toggleSelect,
    toggleSelectAll,
    updateQty,
    removeItem,
  } = useCart();

  const allSelected = items.length > 0 && items.every((i) => i.selected);

  return (
    <>
      <PageHeader
        eyebrow="Keranjang"
        title="Keranjang *Saya*"
        subtitle="Periksa kembali pilihan menu dan jumlah porsi sebelum checkout."
      />

      <section className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
        {items.length === 0 ? (
          <div className="rounded-3xl border border-cuko/10 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sand text-cuko">
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </svg>
            </div>
            <h2 className="mt-5 font-display text-3xl font-black text-cuko">
              Keranjang masih kosong
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-cuko/65">
              Yuk pilih pempek, tekwan, atau paket keluarga favoritmu dulu dari halaman Menu.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <TLink
                to="/menu"
                className="rounded-full bg-gofood px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-gofood/25 transition hover:bg-gofood-dark"
              >
                Lihat Daftar Menu
              </TLink>
              <TLink
                to="/pesanan"
                className="rounded-full border border-cuko/20 px-6 py-3.5 text-sm font-bold text-cuko transition hover:border-cuko"
              >
                Lihat Pesanan Saya
              </TLink>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
            {/* Daftar Produk di Keranjang */}
            <div className="space-y-4">
              {/* Bar Pilih Semua */}
              <div className="flex items-center justify-between rounded-2xl border border-cuko/10 bg-white px-5 py-3.5 shadow-sm">
                <label className="flex cursor-pointer items-center gap-3 text-sm font-bold text-cuko">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="h-5 w-5 accent-gofood"
                  />
                  <span>Pilih Semua ({items.length} produk)</span>
                </label>
                <TLink to="/menu" className="text-xs font-bold text-gofood hover:underline">
                  + Tambah Menu Lain
                </TLink>
              </div>

              {items.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-col gap-4 rounded-3xl border bg-white p-4 shadow-sm transition sm:flex-row sm:items-center sm:p-5 ${
                    item.selected ? "border-gofood/35 ring-1 ring-gofood/15" : "border-cuko/10 opacity-80"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <input
                      type="checkbox"
                      checked={Boolean(item.selected)}
                      onChange={() => toggleSelect(item.id)}
                      aria-label={`Pilih ${item.name}`}
                      className="h-5 w-5 shrink-0 cursor-pointer accent-gofood"
                    />
                    <img
                      src={item.img || resolveMenuImage(item.imgKey)}
                      alt={item.name}
                      className="h-20 w-20 shrink-0 rounded-2xl object-cover ring-1 ring-cuko/10"
                    />
                    <div className="sm:hidden">
                      <h3 className="font-display text-lg font-black text-cuko">{item.name}</h3>
                      <p className="text-sm font-bold text-gofood">{formatRupiah(item.price)}</p>
                    </div>
                  </div>

                  <div className="hidden flex-1 sm:block">
                    <h3 className="font-display text-xl font-black text-cuko">{item.name}</h3>
                    <p className="mt-0.5 text-sm font-bold text-gofood">{formatRupiah(item.price)}</p>
                    <p className="mt-0.5 text-xs text-cuko/55">Stok tersedia: {item.stock ?? 25}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <div className="inline-flex items-center gap-2 rounded-full border border-cuko/15 bg-cream/70 p-1">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.qty - 1)}
                        aria-label="Kurangi jumlah"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-cuko shadow-sm transition hover:bg-gofood hover:text-white"
                      >
                        −
                      </button>
                      <span className="min-w-[2rem] text-center text-sm font-extrabold text-cuko">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, item.qty + 1)}
                        disabled={item.qty >= (item.stock || 99)}
                        aria-label="Tambah jumlah"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-bold text-cuko shadow-sm transition hover:bg-emerald-600 hover:text-white disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-black text-cuko">
                        {formatRupiah(item.price * item.qty)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        title="Hapus dari keranjang"
                        className="rounded-full p-1.5 text-cuko/45 transition hover:bg-gofood/10 hover:text-gofood"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Ringkasan Checkout */}
            <aside className="sticky top-28 rounded-3xl border border-cuko/10 bg-white p-6 shadow-md shadow-cuko/5">
              <h2 className="font-display text-2xl font-black text-cuko">Ringkasan Belanja</h2>
              <div className="mt-5 space-y-3 border-b border-cuko/10 pb-5 text-sm">
                <div className="flex justify-between text-cuko/70">
                  <span>Produk dipilih</span>
                  <span className="font-bold text-cuko">{selectedCount} item</span>
                </div>
                <div className="flex justify-between text-cuko/70">
                  <span>Subtotal</span>
                  <span className="font-bold text-cuko">{formatRupiah(selectedSubtotal)}</span>
                </div>
              </div>
              <div className="mt-4 flex items-baseline justify-between">
                <span className="text-sm font-bold text-cuko">Total Sementara</span>
                <span className="font-display text-2xl font-black text-gofood">
                  {formatRupiah(selectedSubtotal)}
                </span>
              </div>
              <p className="mt-2 text-xs text-cuko/55">
                Ongkos kirim dihitung di halaman Checkout.
              </p>

              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => navigate("/checkout")}
                className="btn-shine mt-6 w-full rounded-full bg-gofood px-6 py-4 text-sm font-bold text-white shadow-lg shadow-gofood/25 transition hover:bg-gofood-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                Checkout ({selectedCount})
              </button>
            </aside>
          </div>
        )}
      </section>
    </>
  );
}
