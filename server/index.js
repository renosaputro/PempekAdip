import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getPool, initDatabase } from "./db.js";
import { streamGeminiChat } from "../api/chat.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || "pempek-adip-rahasia-jwt-2026";
const SHIPPING_FEE_DEFAULT = 10000;
const SHIPPING_BASE_FEE = 5000;
const SHIPPING_BASE_KM = 2;
const SHIPPING_PER_KM = 2500;
const STORE_COORDS = { lat: -2.9838, lng: 104.7605 }; // Jl. Kolonel Atmo No. 21, Palembang
const PAYMENT_WINDOW_MINUTES = 15;

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateShippingFee(distanceKm) {
  const km = Math.max(0.1, Number(distanceKm) || 0);
  if (km <= SHIPPING_BASE_KM) return SHIPPING_BASE_FEE;
  const extra = (km - SHIPPING_BASE_KM) * SHIPPING_PER_KM;
  return SHIPPING_BASE_FEE + Math.ceil(extra / 500) * 500;
}

async function fetchRoadDistanceKm(destLat, destLng) {
  // Coba hitung rute jalan asli via OSRM publik (timeout 3 detik), fallback ke Haversine x 1.25
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const url = `https://router.project-osrm.org/route/v1/driving/${STORE_COORDS.lng},${STORE_COORDS.lat};${destLng},${destLat}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const meters = data?.routes?.[0]?.distance;
      if (typeof meters === "number" && meters > 0) {
        return Math.round((meters / 1000) * 10) / 10;
      }
    }
  } catch {
    // fallback ke Haversine
  }
  const straight = haversineKm(STORE_COORDS.lat, STORE_COORDS.lng, destLat, destLng);
  return Math.round(straight * 1.25 * 10) / 10;
}

app.use(cors());
app.use(express.json({ limit: "2mb" }));

let dbReady = false;
let dbError = null;

function formatMenuRow(row) {
  return {
    id: row.id,
    name: row.name,
    desc: row.description,
    price: Number(row.price),
    stock: Number(row.stock),
    cat: row.category,
    imgKey: row.img_key,
    pos: row.pos || "50% 50%",
    tag: row.tag || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatOrderRow(row, items = []) {
  return {
    id: row.id,
    customerSession: row.customer_session,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    deliveryType: row.delivery_type,
    address: row.address || "",
    notes: row.notes || "",
    paymentMethod: row.payment_method,
    subtotal: Number(row.subtotal),
    distanceKm: row.distance_km !== null && row.distance_km !== undefined ? Number(row.distance_km) : null,
    shippingFee: Number(row.shipping_fee),
    total: Number(row.total),
    status: row.status,
    expiresAt: row.expires_at,
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((it) => ({
      id: it.id,
      menuId: it.menu_id,
      menuName: it.menu_name,
      imgKey: it.img_key,
      price: Number(it.price),
      qty: Number(it.qty),
      subtotal: Number(it.subtotal),
    })),
  };
}

function generateOrderId() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PA-${yy}${mm}${dd}-${rand}`;
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) {
    return res.status(401).json({ error: "Akses ditolak. Silakan login sebagai admin." });
  }
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: "Sesi login berakhir atau tidak valid. Silakan login ulang." });
  }
}

function ensureDb(req, res, next) {
  if (!dbReady) {
    return res.status(503).json({
      error: `Database MySQL belum terhubung (${dbError || "pastikan service MySQL/XAMPP sudah aktif"}).`,
    });
  }
  return next();
}

/**
 * Otomatis membatalkan pesanan berstatus 'unpaid' yang melewati batas waktu (expires_at <= NOW())
 * dan mengembalikan stok produknya ke tabel menus secara atomik.
 */
async function cancelExpiredOrders() {
  if (!dbReady) return 0;
  const db = getPool();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [expired] = await conn.query(
      "SELECT id FROM orders WHERE status = 'unpaid' AND expires_at <= NOW() FOR UPDATE"
    );

    for (const ord of expired) {
      const [items] = await conn.query(
        "SELECT menu_id, qty FROM order_items WHERE order_id = ?",
        [ord.id]
      );
      for (const it of items) {
        await conn.query("UPDATE menus SET stock = stock + ? WHERE id = ?", [it.qty, it.menu_id]);
      }
      await conn.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [ord.id]);
    }

    await conn.commit();
    return expired.length;
  } catch (err) {
    await conn.rollback();
    console.error("[ORDERS] Gagal auto-cancel expired orders:", err?.message);
    return 0;
  } finally {
    conn.release();
  }
}

async function attachOrderItems(db, orderRows) {
  if (!orderRows.length) return [];
  const ids = orderRows.map((o) => o.id);
  const placeholders = ids.map(() => "?").join(",");
  const [itemRows] = await db.query(
    `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
    ids
  );
  const map = new Map();
  for (const it of itemRows) {
    if (!map.has(it.order_id)) map.set(it.order_id, []);
    map.get(it.order_id).push(it);
  }
  return orderRows.map((o) => formatOrderRow(o, map.get(o.id) || []));
}

// ==========================================
// HEALTH CHECK
// ==========================================
app.get("/api/health", async (_req, res) => {
  res.json({
    ok: true,
    db: dbReady ? "connected" : "disconnected",
    dbError: dbReady ? null : dbError,
  });
});

// ==========================================
// AUTH ADMIN
// ==========================================
app.post("/api/auth/login", ensureDb, async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: "Username dan password wajib diisi." });
    }

    const db = getPool();
    const [rows] = await db.query(
      "SELECT id, username, password_hash, name FROM admins WHERE username = ? LIMIT 1",
      [String(username).trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Username atau password salah." });
    }

    const admin = rows[0];
    const valid = await bcrypt.compare(String(password), admin.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Username atau password salah." });
    }

    const token = jwt.sign(
      { id: admin.id, username: admin.username, name: admin.name },
      JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.json({
      token,
      admin: { id: admin.id, username: admin.username, name: admin.name },
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memproses login." });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ admin: req.admin });
});

// ==========================================
// CRUD MENU (PUBLIC READ, ADMIN WRITE)
// ==========================================
app.get("/api/menus", ensureDb, async (_req, res) => {
  try {
    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query("SELECT * FROM menus ORDER BY created_at ASC, name ASC");
    res.json({ menus: rows.map(formatMenuRow) });
  } catch (err) {
    res.status(500).json({ error: err?.message || "Gagal mengambil data menu." });
  }
});

app.post("/api/menus", ensureDb, requireAuth, async (req, res) => {
  try {
    const { name, desc, price, stock, cat, imgKey, pos, tag } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Nama menu wajib diisi." });
    }

    const numPrice = Number(price);
    const numStock = Number(stock ?? 0);
    if (Number.isNaN(numPrice) || numPrice < 0) {
      return res.status(400).json({ error: "Harga harus berupa angka >= 0." });
    }
    if (Number.isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ error: "Stok harus berupa angka >= 0." });
    }

    const db = getPool();
    let id = slugify(name) || `menu-${Date.now()}`;
    const [existing] = await db.query("SELECT id FROM menus WHERE id = ?", [id]);
    if (existing.length > 0) {
      id = `${id}-${Date.now().toString().slice(-4)}`;
    }

    await db.query(
      `INSERT INTO menus (id, name, description, price, stock, category, img_key, pos, tag)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        String(name).trim(),
        String(desc || "").trim() || "Pempek khas Palembang buatan dapur Pempek Adip.",
        Math.round(numPrice),
        Math.round(numStock),
        String(cat || "Pempek").trim(),
        String(imgKey || "hero").trim(),
        String(pos || "50% 50%").trim(),
        tag && String(tag).trim() ? String(tag).trim() : null,
      ]
    );

    const [rows] = await db.query("SELECT * FROM menus WHERE id = ?", [id]);
    return res.status(201).json({ menu: formatMenuRow(rows[0]) });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal menambah menu." });
  }
});

app.put("/api/menus/:id", ensureDb, requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, desc, price, stock, cat, imgKey, pos, tag } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Nama menu wajib diisi." });
    }
    const numPrice = Number(price);
    const numStock = Number(stock);
    if (Number.isNaN(numPrice) || numPrice < 0) {
      return res.status(400).json({ error: "Harga harus berupa angka >= 0." });
    }
    if (Number.isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ error: "Stok harus berupa angka >= 0." });
    }

    const db = getPool();
    const [result] = await db.query(
      `UPDATE menus
       SET name = ?, description = ?, price = ?, stock = ?, category = ?, img_key = ?, pos = ?, tag = ?
       WHERE id = ?`,
      [
        String(name).trim(),
        String(desc || "").trim(),
        Math.round(numPrice),
        Math.round(numStock),
        String(cat || "Pempek").trim(),
        String(imgKey || "hero").trim(),
        String(pos || "50% 50%").trim(),
        tag && String(tag).trim() ? String(tag).trim() : null,
        id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Menu tidak ditemukan." });
    }

    const [rows] = await db.query("SELECT * FROM menus WHERE id = ?", [id]);
    return res.json({ menu: formatMenuRow(rows[0]) });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memperbarui menu." });
  }
});

app.patch("/api/menus/:id/stock", ensureDb, requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const numStock = Number(req.body?.stock);
    if (Number.isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ error: "Stok harus berupa angka >= 0." });
    }

    const db = getPool();
    const [result] = await db.query("UPDATE menus SET stock = ? WHERE id = ?", [
      Math.round(numStock),
      id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Menu tidak ditemukan." });
    }

    const [rows] = await db.query("SELECT * FROM menus WHERE id = ?", [id]);
    return res.json({ menu: formatMenuRow(rows[0]) });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memperbarui stok." });
  }
});

app.delete("/api/menus/:id", ensureDb, requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const db = getPool();
    const [result] = await db.query("DELETE FROM menus WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Menu tidak ditemukan." });
    }
    return res.json({ deleted: true, id });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal menghapus menu." });
  }
});

// ==========================================
// ESTIMASI JARAK & ONGKIR OTOMATIS
// ==========================================
app.get("/api/shipping/estimate", async (req, res) => {
  try {
    const rawLat = req.query.lat;
    const rawLng = req.query.lng;
    const rawAddress = String(req.query.address || "").trim();
    const needReverse = req.query.reverse === "1";

    let destLat = rawLat !== undefined ? Number(rawLat) : NaN;
    let destLng = rawLng !== undefined ? Number(rawLng) : NaN;
    let matchedAddress = "";

    // Mode 1: Koordinat GPS langsung
    if (!Number.isNaN(destLat) && !Number.isNaN(destLng)) {
      if (needReverse) {
        try {
          const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${destLat}&lon=${destLng}&accept-language=id`;
          const revRes = await fetch(revUrl, {
            headers: { "User-Agent": "PempekAdipWeb/1.0 (pempekadip@palembang.local)" },
          });
          if (revRes.ok) {
            const revData = await revRes.json();
            matchedAddress = revData?.display_name || "";
          }
        } catch {
          // abaikan jika reverse geocode gagal
        }
      }
      const distanceKm = await fetchRoadDistanceKm(destLat, destLng);
      const shippingFee = calculateShippingFee(distanceKm);
      return res.json({ found: true, distanceKm, shippingFee, matchedAddress });
    }

    // Mode 2: Geocoding otomatis dari teks alamat pembeli
    if (rawAddress.length < 5) {
      return res.json({
        found: false,
        distanceKm: null,
        shippingFee: SHIPPING_FEE_DEFAULT,
        matchedAddress: "",
      });
    }

    const query = rawAddress.toLowerCase().includes("palembang")
      ? rawAddress
      : `${rawAddress}, Palembang, Sumatera Selatan`;

    const geoUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encodeURIComponent(
      query
    )}`;
    const geoRes = await fetch(geoUrl, {
      headers: { "User-Agent": "PempekAdipWeb/1.0 (pempekadip@palembang.local)" },
    });

    if (geoRes.ok) {
      const results = await geoRes.json();
      if (Array.isArray(results) && results.length > 0) {
        destLat = Number(results[0].lat);
        destLng = Number(results[0].lon);
        matchedAddress = results[0].display_name || "";
        const distanceKm = await fetchRoadDistanceKm(destLat, destLng);
        const shippingFee = calculateShippingFee(distanceKm);
        return res.json({ found: true, distanceKm, shippingFee, matchedAddress });
      }
    }

    return res.json({
      found: false,
      distanceKm: null,
      shippingFee: SHIPPING_FEE_DEFAULT,
      matchedAddress: "",
    });
  } catch {
    return res.json({
      found: false,
      distanceKm: null,
      shippingFee: SHIPPING_FEE_DEFAULT,
      matchedAddress: "",
    });
  }
});

// ==========================================
// ORDERS & CHECKOUT FLOW (PELANGGAN)
// ==========================================
app.post("/api/orders", ensureDb, async (req, res) => {
  const {
    customerSession,
    customerName,
    customerPhone,
    deliveryType,
    address,
    notes,
    paymentMethod,
    distanceKm,
    items,
  } = req.body || {};

  if (!customerSession || !String(customerSession).trim()) {
    return res.status(400).json({ error: "Sesi pelanggan tidak valid." });
  }
  if (!customerName || !String(customerName).trim()) {
    return res.status(400).json({ error: "Nama pemesan wajib diisi." });
  }
  if (!customerPhone || !String(customerPhone).trim()) {
    return res.status(400).json({ error: "Nomor HP/WhatsApp aktif wajib diisi." });
  }
  const safeDelivery = deliveryType === "delivery" ? "delivery" : "pickup";
  if (safeDelivery === "delivery" && (!address || !String(address).trim())) {
    return res.status(400).json({ error: "Alamat pengiriman wajib diisi untuk metode kirim." });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Pilih minimal 1 produk untuk membuat pesanan." });
  }

  await cancelExpiredOrders();
  const db = getPool();
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const verifiedItems = [];
    let subtotal = 0;

    for (const reqItem of items) {
      const qty = Math.max(1, Math.round(Number(reqItem.qty || 1)));
      const [menuRows] = await conn.query(
        "SELECT id, name, price, stock, img_key FROM menus WHERE id = ? FOR UPDATE",
        [reqItem.id]
      );
      if (menuRows.length === 0) {
        throw Object.assign(new Error(`Menu "${reqItem.name || reqItem.id}" tidak ditemukan.`), {
          statusCode: 404,
        });
      }
      const m = menuRows[0];
      if (Number(m.stock) < qty) {
        throw Object.assign(
          new Error(`Stok "${m.name}" tidak mencukupi (tersisa ${m.stock}).`),
          { statusCode: 400 }
        );
      }

      // Potong stok otomatis
      await conn.query("UPDATE menus SET stock = stock - ? WHERE id = ?", [qty, m.id]);

      const lineSubtotal = Number(m.price) * qty;
      subtotal += lineSubtotal;
      verifiedItems.push({
        menuId: m.id,
        menuName: m.name,
        imgKey: m.img_key,
        price: Number(m.price),
        qty,
        subtotal: lineSubtotal,
      });
    }

    const parsedDist =
      safeDelivery === "delivery" && distanceKm !== null && distanceKm !== undefined && !Number.isNaN(Number(distanceKm))
        ? Math.max(0.1, Math.min(200, Math.round(Number(distanceKm) * 10) / 10))
        : null;
    const shippingFee =
      safeDelivery === "delivery"
        ? parsedDist !== null
          ? calculateShippingFee(parsedDist)
          : SHIPPING_FEE_DEFAULT
        : 0;
    const total = subtotal + shippingFee;
    const orderId = generateOrderId();

    await conn.query(
      `INSERT INTO orders (
        id, customer_session, customer_name, customer_phone,
        delivery_type, address, notes, payment_method,
        subtotal, distance_km, shipping_fee, total, status, expires_at
      ) VALUES (
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, 'unpaid', DATE_ADD(NOW(), INTERVAL ? MINUTE)
      )`,
      [
        orderId,
        String(customerSession).trim(),
        String(customerName).trim(),
        String(customerPhone).trim(),
        safeDelivery,
        safeDelivery === "delivery" ? String(address).trim() : null,
        notes && String(notes).trim() ? String(notes).trim() : null,
        String(paymentMethod || "QRIS").trim(),
        subtotal,
        parsedDist,
        shippingFee,
        total,
        PAYMENT_WINDOW_MINUTES,
      ]
    );

    for (const vi of verifiedItems) {
      await conn.query(
        `INSERT INTO order_items (order_id, menu_id, menu_name, img_key, price, qty, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [orderId, vi.menuId, vi.menuName, vi.imgKey, vi.price, vi.qty, vi.subtotal]
      );
    }

    await conn.commit();

    const [createdRows] = await db.query("SELECT * FROM orders WHERE id = ?", [orderId]);
    const [fullOrder] = await attachOrderItems(db, createdRows);
    return res.status(201).json({ order: fullOrder });
  } catch (err) {
    await conn.rollback();
    return res.status(err?.statusCode || 500).json({
      error: err?.message || "Gagal membuat pesanan.",
    });
  } finally {
    conn.release();
  }
});

app.get("/api/orders", ensureDb, async (req, res) => {
  try {
    const session = String(req.query.session || "").trim();
    if (!session) {
      return res.json({ orders: [] });
    }
    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query(
      "SELECT * FROM orders WHERE customer_session = ? ORDER BY created_at DESC",
      [session]
    );
    const orders = await attachOrderItems(db, rows);
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengambil daftar pesanan." });
  }
});

app.get("/api/orders/:id", ensureDb, async (req, res) => {
  try {
    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }
    const [order] = await attachOrderItems(db, rows);
    return res.json({ order });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengambil detail pesanan." });
  }
});

// Verifikasi Pembayaran -> status berubah menjadi "packed" (Dikemas)
app.post("/api/orders/:id/pay", ensureDb, async (req, res) => {
  await cancelExpiredOrders();
  const db = getPool();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query(
      "SELECT * FROM orders WHERE id = ? FOR UPDATE",
      [req.params.id]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const ord = rows[0];
    if (ord.status === "cancelled") {
      await conn.rollback();
      return res.status(400).json({
        error: "Pesanan ini sudah dibatalkan otomatis karena batas waktu pembayaran habis. Silakan pesan ulang.",
      });
    }
    if (ord.status !== "unpaid") {
      await conn.rollback();
      const [existing] = await attachOrderItems(db, rows);
      return res.json({ order: existing });
    }

    // Cek ulang batas waktu
    const [timeCheck] = await conn.query("SELECT (expires_at <= NOW()) AS is_expired FROM orders WHERE id = ?", [
      ord.id,
    ]);
    if (timeCheck[0]?.is_expired) {
      const [items] = await conn.query("SELECT menu_id, qty FROM order_items WHERE order_id = ?", [ord.id]);
      for (const it of items) {
        await conn.query("UPDATE menus SET stock = stock + ? WHERE id = ?", [it.qty, it.menu_id]);
      }
      await conn.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [ord.id]);
      await conn.commit();
      return res.status(400).json({
        error: "Batas waktu pembayaran telah habis. Pesanan dibatalkan otomatis.",
      });
    }

    await conn.query(
      "UPDATE orders SET status = 'packed', paid_at = NOW() WHERE id = ?",
      [ord.id]
    );
    await conn.commit();

    const [updatedRows] = await db.query("SELECT * FROM orders WHERE id = ?", [ord.id]);
    const [order] = await attachOrderItems(db, updatedRows);
    return res.json({ order });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: err?.message || "Gagal memverifikasi pembayaran." });
  } finally {
    conn.release();
  }
});

// Pembatalan manual oleh pelanggan saat masih Belum Bayar (stok dikembalikan)
app.post("/api/orders/:id/cancel", ensureDb, async (req, res) => {
  const db = getPool();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query("SELECT * FROM orders WHERE id = ? FOR UPDATE", [req.params.id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }
    const ord = rows[0];
    if (ord.status !== "unpaid") {
      await conn.rollback();
      return res.status(400).json({ error: "Hanya pesanan yang belum dibayar yang dapat dibatalkan." });
    }

    const [items] = await conn.query("SELECT menu_id, qty FROM order_items WHERE order_id = ?", [ord.id]);
    for (const it of items) {
      await conn.query("UPDATE menus SET stock = stock + ? WHERE id = ?", [it.qty, it.menu_id]);
    }
    await conn.query("UPDATE orders SET status = 'cancelled' WHERE id = ?", [ord.id]);
    await conn.commit();

    const [updatedRows] = await db.query("SELECT * FROM orders WHERE id = ?", [ord.id]);
    const [order] = await attachOrderItems(db, updatedRows);
    return res.json({ order });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: err?.message || "Gagal membatalkan pesanan." });
  } finally {
    conn.release();
  }
});

// ==========================================
// ADMIN KELOLA PESANAN
// ==========================================
app.get("/api/admin/orders", ensureDb, requireAuth, async (_req, res) => {
  try {
    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query("SELECT * FROM orders ORDER BY created_at DESC");
    const orders = await attachOrderItems(db, rows);
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengambil daftar pesanan." });
  }
});

app.patch("/api/admin/orders/:id/status", ensureDb, requireAuth, async (req, res) => {
  const allowed = ["unpaid", "packed", "shipped", "completed", "cancelled"];
  const nextStatus = String(req.body?.status || "").trim();
  if (!allowed.includes(nextStatus)) {
    return res.status(400).json({ error: "Status pesanan tidak valid." });
  }

  const db = getPool();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query("SELECT * FROM orders WHERE id = ? FOR UPDATE", [req.params.id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }
    const prevStatus = rows[0].status;

    // Jika dibatalkan dari status aktif, kembalikan stok
    if (nextStatus === "cancelled" && prevStatus !== "cancelled") {
      const [items] = await conn.query("SELECT menu_id, qty FROM order_items WHERE order_id = ?", [
        req.params.id,
      ]);
      for (const it of items) {
        await conn.query("UPDATE menus SET stock = stock + ? WHERE id = ?", [it.qty, it.menu_id]);
      }
    }

    if (nextStatus === "packed" && !rows[0].paid_at) {
      await conn.query("UPDATE orders SET status = ?, paid_at = NOW() WHERE id = ?", [
        nextStatus,
        req.params.id,
      ]);
    } else {
      await conn.query("UPDATE orders SET status = ? WHERE id = ?", [nextStatus, req.params.id]);
    }
    await conn.commit();

    const [updatedRows] = await db.query("SELECT * FROM orders WHERE id = ?", [req.params.id]);
    const [order] = await attachOrderItems(db, updatedRows);
    return res.json({ order });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: err?.message || "Gagal memperbarui status pesanan." });
  } finally {
    conn.release();
  }
});

// ==========================================
// CHATBOT AI GEMINI (MEMBACA MENU & STOK LIVE DARI MYSQL!)
// ==========================================
app.post("/api/chat", async (req, res) => {
  try {
    let liveMenus = null;
    if (dbReady) {
      try {
        await cancelExpiredOrders();
        const db = getPool();
        const [rows] = await db.query("SELECT * FROM menus ORDER BY created_at ASC, name ASC");
        liveMenus = rows.map(formatMenuRow);
      } catch {
        liveMenus = null;
      }
    }

    await streamGeminiChat({
      apiKey: (process.env.GEMINI_API_KEY || "").trim(),
      history: req.body?.history,
      message: req.body?.message,
      menus: liveMenus,
      res,
    });
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ error: err?.message || "Gagal memproses chat AI." });
    } else {
      res.end();
    }
  }
});

async function start() {
  try {
    await initDatabase();
    dbReady = true;
    // Cek pesanan kadaluarsa otomatis setiap 15 detik
    setInterval(() => {
      cancelExpiredOrders().catch(() => {});
    }, 15000);
  } catch (err) {
    dbReady = false;
    dbError = err?.message || "Gagal terhubung ke MySQL";
    console.warn(`[DB] Peringatan: ${dbError}`);
    console.warn("[DB] Server tetap berjalan. Jalankan MySQL/XAMPP lalu restart server agar CRUD aktif.");
  }

  app.listen(PORT, () => {
    console.log(`[API] Express server aktif di http://localhost:${PORT}`);
  });
}

start();
