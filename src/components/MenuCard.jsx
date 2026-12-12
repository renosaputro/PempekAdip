import { useState } from "react";
import { formatRupiah } from "../data.js";
import { useCart } from "../context/CartContext.jsx";

export default function MenuCard({ item, reveal = false }) {
  const { addToCart, items } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const hasStockInfo = typeof item.stock === "number";
  const isOutOfStock = hasStockInfo && item.stock <= 0;
  const inCart = items.find((i) => i.id === item.id);

  const handleAdd = () => {
    if (isOutOfStock) return;
    addToCart(item, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1100);
  };

  return (
    <article
      data-reveal={reveal ? "up" : undefined}
      data-menu-card
      className={`group flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm shadow-cuko/5 ring-1 ring-cuko/5 transition-all duration-500 ${
        isOutOfStock ? "opacity-80" : "hover:-translate-y-2 hover:shadow-2xl hover:shadow-cuko/15"
      }`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-sand">
        <img
          src={item.img}
          alt={item.name}
          loading="lazy"
          style={{ objectPosition: item.pos || "50% 50%" }}
          className={`h-full w-full scale-125 object-cover transition-transform duration-700 ease-out ${
            isOutOfStock ? "grayscale" : "group-hover:scale-[1.4]"
          }`}
        />
        {item.tag && !isOutOfStock && (
          <span className="absolute left-4 top-4 rounded-full bg-amber px-3 py-1 text-xs font-bold text-cuko shadow">
            {item.tag}
          </span>
        )}
        {hasStockInfo && (
          <span
            className={`absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-bold shadow backdrop-blur ${
              isOutOfStock
                ? "bg-gofood text-white"
                : item.stock <= 5
                ? "bg-amber/95 text-cuko"
                : "bg-emerald-600/90 text-white"
            }`}
          >
            {isOutOfStock ? "Stok Habis" : `Stok: ${item.stock}`}
          </span>
        )}
        <span className="absolute bottom-4 right-4 rounded-full bg-cuko/85 px-3.5 py-1.5 text-sm font-bold text-cream backdrop-blur">
          {formatRupiah(item.price)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5 lg:p-6">
        <h3 className="font-display text-xl font-black sm:text-2xl">{item.name}</h3>
        <p className="mt-1.5 flex-1 text-sm leading-relaxed text-cuko/65 sm:mt-2">{item.desc}</p>
        <div className="mt-4 sm:mt-5">
          {isOutOfStock ? (
            <button
              type="button"
              disabled
              className="min-h-[44px] w-full cursor-not-allowed rounded-full bg-cuko/15 px-5 py-2.5 text-sm font-bold text-cuko/45"
            >
              Sementara Habis
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className={`btn-shine inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold shadow-md transition-all duration-300 active:scale-95 ${
                justAdded
                  ? "bg-emerald-600 text-white shadow-emerald-600/25"
                  : "bg-gofood text-white shadow-gofood/25 hover:-translate-y-0.5 hover:bg-gofood-dark"
              }`}
            >
              {justAdded ? (
                <>✓ Ditambahkan ke Keranjang</>
              ) : (
                <>
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="9" cy="21" r="1" />
                    <circle cx="20" cy="21" r="1" />
                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                  </svg>
                  <span>
                    Tambah ke Keranjang{inCart ? ` (${inCart.qty})` : ""}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
