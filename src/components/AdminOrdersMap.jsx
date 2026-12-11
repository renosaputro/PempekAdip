import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatRupiah, SITE } from "../data.js";

const STATUS_COLORS = {
  unpaid: "#d97706",
  packed: "#059669",
  shipped: "#0284c7",
  completed: "#171717",
  cancelled: "#dc2626",
};

const STATUS_LABELS = {
  unpaid: "Belum Bayar",
  packed: "Dikemas",
  shipped: "Dikirim / Siap",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

function createDotIcon(color, size = 14) {
  return L.divIcon({
    className: "pempek-gis-order-dot",
    html: `<div style="width:${size}px;height:${size}px;background:${color};border:2.5px solid #fff;border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,0.3);transform:translate(-50%,-50%);"></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createStoreIcon() {
  return L.divIcon({
    className: "pempek-gis-store",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:#2b1408;color:#fff;font-size:11px;font-weight:700;padding:3px 9px;border-radius:999px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);border:2px solid #fff;">Toko Pempek Adip</div>
      <div style="width:12px;height:12px;background:#2b1408;border:2.5px solid #fff;border-radius:999px;margin-top:3px;"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

/**
 * Peta WebGIS Sebaran Pesanan & Zona Pengantaran di Dashboard Admin:
 * - Menampilkan lokasi Toko Pempek Adip + radius 2 km, 5 km, dan 10 km
 * - Menampilkan titik lokasi setiap pesanan kirim yang memiliki koordinat di MySQL
 */
export default function AdminOrdersMap({ orders = [] }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const geoOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.deliveryType === "delivery" &&
          typeof o.destLat === "number" &&
          typeof o.destLng === "number"
      ),
    [orders]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const storeLatLng = [SITE.storeCoords.lat, SITE.storeCoords.lng];
    const map = L.map(containerRef.current, {
      center: storeLatLng,
      zoom: 12,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    // Zona radius 10 km, 5 km, 2 km
    L.circle(storeLatLng, {
      radius: 10000,
      color: "#737373",
      weight: 1,
      dashArray: "4 6",
      fillOpacity: 0.03,
    }).addTo(map);

    L.circle(storeLatLng, {
      radius: 5000,
      color: "#d97706",
      weight: 1.3,
      dashArray: "5 5",
      fillColor: "#d97706",
      fillOpacity: 0.04,
    }).addTo(map);

    L.circle(storeLatLng, {
      radius: 2000,
      color: "#5A786B",
      weight: 1.8,
      dashArray: "6 5",
      fillColor: "#5A786B",
      fillOpacity: 0.08,
    }).addTo(map);

    L.marker(storeLatLng, { icon: createStoreIcon() })
      .addTo(map)
      .bindPopup(`<strong>${SITE.name}</strong><br/>${SITE.address}`);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 200);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const storeLatLng = [SITE.storeCoords.lat, SITE.storeCoords.lng];
    const points = [storeLatLng];

    for (const ord of geoOrders) {
      const pt = [ord.destLat, ord.destLng];
      points.push(pt);
      const color = STATUS_COLORS[ord.status] || "#5A786B";
      const label = STATUS_LABELS[ord.status] || ord.status;

      L.marker(pt, { icon: createDotIcon(color, 15) })
        .addTo(group)
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:180px;">
            <div style="font-weight:800;font-family:monospace;">${ord.id}</div>
            <div style="margin-top:3px;"><strong>${ord.customerName}</strong> (${ord.customerPhone})</div>
            <div style="color:#555;margin-top:2px;">${ord.address || "-"}</div>
            <div style="margin-top:5px;display:flex;justify-content:space-between;gap:8px;">
              <span>Jarak: <strong>${ord.distanceKm ?? "-"} km</strong></span>
              <span><strong>${formatRupiah(ord.total)}</strong></span>
            </div>
            <div style="margin-top:4px;font-weight:700;color:${color};">Status: ${label}</div>
          </div>`
        );
    }

    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 14 });
    } else {
      map.setView(storeLatLng, 12);
    }
  }, [geoOrders]);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
        <div
          ref={containerRef}
          aria-label="Peta sebaran pesanan dan zona pengantaran Pempek Adip"
          className="h-[420px] w-full sm:h-[480px]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 bg-[#FAF9F6] px-5 py-3 text-xs text-neutral-600">
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#5A786B]" />
              Radius 2 km (Rp 5.000)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
              Radius 5 km
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-500" />
              Radius 10 km
            </span>
          </div>
          <span className="font-bold text-neutral-800">
            {geoOrders.length} titik pengantaran tercatat
          </span>
        </div>
      </div>

      {geoOrders.length === 0 && (
        <div className="rounded-2xl bg-white p-5 text-xs text-neutral-500 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          Belum ada pesanan kirim yang memiliki koordinat peta. Titik pelanggan akan muncul otomatis di peta saat pembeli memilih metode Kirim ke Alamat di halaman Checkout.
        </div>
      )}
    </div>
  );
}
