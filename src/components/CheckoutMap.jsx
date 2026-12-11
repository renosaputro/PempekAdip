import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { SITE } from "../data.js";

function createPinIcon(color, label) {
  return L.divIcon({
    className: "pempek-gis-pin",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      <div style="background:${color};color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.25);border:2px solid #fff;">${label}</div>
      <div style="width:12px;height:12px;background:${color};border:2.5px solid #fff;border-radius:999px;margin-top:3px;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

/**
 * Peta WebGIS Interaktif di halaman Checkout:
 * - Menampilkan lokasi Toko Pempek Adip dan radius zona tarif dasar (2 km)
 * - Pembeli dapat klik peta atau geser pin tujuan untuk menentukan titik pengantaran
 * - Menggambar garis rute jalan asli (OSRM polyline) dari toko ke alamat pembeli
 */
export default function CheckoutMap({ destCoords, routeCoords, onSelectCoords }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const destMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const onSelectRef = useRef(onSelectCoords);
  onSelectRef.current = onSelectCoords;

  // Inisialisasi peta Leaflet sekali
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const storeLatLng = [SITE.storeCoords.lat, SITE.storeCoords.lng];
    const map = L.map(containerRef.current, {
      center: storeLatLng,
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    // Marker Toko Pempek Adip
    L.marker(storeLatLng, { icon: createPinIcon("#2b1408", "Toko Pempek Adip") })
      .addTo(map)
      .bindPopup(`<strong>${SITE.name}</strong><br/>${SITE.address}`);

    // Lingkaran radius 2 km (zona tarif dasar Rp 5.000)
    L.circle(storeLatLng, {
      radius: 2000,
      color: "#5A786B",
      weight: 1.5,
      dashArray: "6 6",
      fillColor: "#5A786B",
      fillOpacity: 0.08,
    }).addTo(map);

    // Klik di peta untuk menaruh/memindah pin tujuan
    map.on("click", (e) => {
      onSelectRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;

    // Pastikan ukuran peta terhitung tepat setelah transisi layout
    const timer = setTimeout(() => map.invalidateSize(), 200);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      destMarkerRef.current = null;
      routeLineRef.current = null;
    };
  }, []);

  // Update marker tujuan & garis rute jalan saat koordinat berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destMarkerRef.current) {
      map.removeLayer(destMarkerRef.current);
      destMarkerRef.current = null;
    }
    if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }

    const storeLatLng = [SITE.storeCoords.lat, SITE.storeCoords.lng];

    if (destCoords && typeof destCoords.lat === "number" && typeof destCoords.lng === "number") {
      const destLatLng = [destCoords.lat, destCoords.lng];
      const marker = L.marker(destLatLng, {
        draggable: true,
        icon: createPinIcon("#ee2737", "Lokasi Antar"),
      }).addTo(map);

      marker.on("dragend", () => {
        const p = marker.getLatLng();
        onSelectRef.current?.(p.lat, p.lng);
      });
      destMarkerRef.current = marker;

      const linePoints =
        Array.isArray(routeCoords) && routeCoords.length >= 2
          ? routeCoords
          : [storeLatLng, destLatLng];

      const polyline = L.polyline(linePoints, {
        color: "#ee2737",
        weight: 4,
        opacity: 0.85,
      }).addTo(map);
      routeLineRef.current = polyline;

      const bounds = L.latLngBounds([storeLatLng, destLatLng, ...linePoints]);
      map.fitBounds(bounds, { padding: [42, 42], maxZoom: 15 });
    } else {
      map.setView(storeLatLng, 13);
    }
  }, [destCoords, routeCoords]);

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-cuko/15 bg-sand/30">
      <div
        ref={containerRef}
        aria-label="Peta interaktif pemilihan lokasi pengantaran"
        className="h-72 w-full sm:h-80"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cuko/10 bg-cream/70 px-3.5 py-2 text-[11px] text-cuko/70">
        <span>Klik peta atau geser pin merah untuk menyesuaikan titik antar.</span>
        <div className="flex items-center gap-3 font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cuko" />
            Toko
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-gofood" />
            Tujuan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#5A786B] bg-[#5A786B]/20" />
            Radius 2 km
          </span>
        </div>
      </div>
    </div>
  );
}
