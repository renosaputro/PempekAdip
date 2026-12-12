import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getPool, initDatabase } from "./db.js";
import { streamGeminiChat } from "./chat.js";
import { validateCustomerName, validateIndonesianPhone } from "../src/utils/validators.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);
const JWT_SECRET = process.env.JWT_SECRET || "pempek-adip-rahasia-jwt-2026";
const MIDTRANS_SERVER_KEY = (process.env.MIDTRANS_SERVER_KEY || "").trim();
const MIDTRANS_CLIENT_KEY = (process.env.MIDTRANS_CLIENT_KEY || "").trim();
const MIDTRANS_IS_PRODUCTION = process.env.MIDTRANS_IS_PRODUCTION === "true";
const MIDTRANS_SNAP_BASE = MIDTRANS_IS_PRODUCTION
  ? "https://app.midtrans.com"
  : "https://app.sandbox.midtrans.com";
const MIDTRANS_API_BASE = MIDTRANS_IS_PRODUCTION
  ? "https://api.midtrans.com"
  : "https://api.sandbox.midtrans.com";
const MIDTRANS_CONFIGURED = Boolean(MIDTRANS_SERVER_KEY);

function getMidtransAuthHeader() {
  return "Basic " + Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString("base64");
}

function mapMidtransEnabledPayments(method) {
  switch (method) {
    case "QRIS":
      return ["other_qris", "gopay", "shopeepay"];
    case "Transfer Bank BCA":
      return ["bca_va"];
    case "GoPay":
      return ["gopay"];
    case "DANA":
      return ["dana", "other_qris"];
    default:
      return undefined;
  }
}

async function createMidtransSnapTransaction(order) {
  if (!MIDTRANS_CONFIGURED) return null;

  const itemDetails = order.items.map((it) => ({
    id: String(it.menuId).slice(0, 50),
    price: Number(it.price),
    quantity: Number(it.qty),
    name: String(it.menuName).slice(0, 50),
  }));

  if (Number(order.shippingFee) > 0) {
    itemDetails.push({
      id: "SHIPPING",
      price: Number(order.shippingFee),
      quantity: 1,
      name: "Ongkos Kirim",
    });
  }

  const enabledPayments = mapMidtransEnabledPayments(order.paymentMethod);

  const payload = {
    transaction_details: {
      order_id: order.id,
      gross_amount: Number(order.total),
    },
    item_details: itemDetails,
    customer_details: {
      first_name: order.customerName,
      phone: order.customerPhone,
      shipping_address: order.address
        ? { first_name: order.customerName, phone: order.customerPhone, address: order.address }
        : undefined,
    },
    expiry: {
      unit: "minutes",
      duration: PAYMENT_WINDOW_MINUTES,
    },
    ...(enabledPayments ? { enabled_payments: enabledPayments } : {}),
  };

  const res = await fetch(`${MIDTRANS_SNAP_BASE}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: getMidtransAuthHeader(),
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(
      data?.error_messages?.join(", ") || data?.status_message || `Midtrans error (HTTP ${res.status})`
    );
  }

  return {
    snapToken: data.token,
    paymentUrl: data.redirect_url || "",
  };
}

async function fetchMidtransTransactionStatus(orderId) {
  const res = await fetch(`${MIDTRANS_API_BASE}/v2/${encodeURIComponent(orderId)}/status`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: getMidtransAuthHeader(),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function isMidtransPaid(txStatus, fraudStatus) {
  if (txStatus === "settlement") return true;
  if (txStatus === "capture" && (!fraudStatus || fraudStatus === "accept")) return true;
  return false;
}

function isMidtransFailed(txStatus) {
  return ["deny", "cancel", "expire", "failure"].includes(txStatus);
}
const SHIPPING_FEE_DEFAULT = 10000;
const SHIPPING_BASE_FEE = 5000;
const SHIPPING_BASE_KM = 2;
const SHIPPING_PER_KM = 2500;
const STORE_COORDS = { lat: -3.9461, lng: 104.812 }; // Karang Melati, Kec. Semendawai Tim., OKU Timur, Sumsel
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

async function fetchRoadRoute(destLat, destLng) {
  // Hitung rute jalan asli via OSRM publik (dengan koordinat polyline GeoJSON), fallback ke Haversine x 1.25
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://router.project-osrm.org/route/v1/driving/${STORE_COORDS.lng},${STORE_COORDS.lat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      const meters = route?.distance;
      const coords = Array.isArray(route?.geometry?.coordinates)
        ? route.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        : [
            [STORE_COORDS.lat, STORE_COORDS.lng],
            [destLat, destLng],
          ];
      if (typeof meters === "number" && meters > 0) {
        return {
          distanceKm: Math.round((meters / 1000) * 10) / 10,
          routeCoords: coords,
        };
      }
    }
  } catch {
    // fallback ke Haversine
  }
  const straight = haversineKm(STORE_COORDS.lat, STORE_COORDS.lng, destLat, destLng);
  return {
    distanceKm: Math.round(straight * 1.25 * 10) / 10,
    routeCoords: [
      [STORE_COORDS.lat, STORE_COORDS.lng],
      [destLat, destLng],
    ],
  };
}

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "menus");

app.use(cors());
app.use(express.json({ limit: "8mb" }));
app.use("/uploads", express.static(path.join(process.cwd(), "public", "uploads")));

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
    destLat: row.dest_lat !== null && row.dest_lat !== undefined ? Number(row.dest_lat) : null,
    destLng: row.dest_lng !== null && row.dest_lng !== undefined ? Number(row.dest_lng) : null,
    shippingFee: Number(row.shipping_fee),
    total: Number(row.total),
    status: row.status,
    snapToken: row.snap_token || "",
    paymentUrl: row.payment_url || "",
    paymentRef: row.payment_ref || "",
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
  // 6 karakter hex acak (16 juta+ kemungkinan) agar tidak bisa ditebak
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PA-${yy}${mm}${dd}-${rand}`;
}

function getRequestSession(req) {
  return String(req.headers["x-customer-session"] || req.query.session || req.body?.customerSession || "").trim();
}

function maskPhone(phone) {
  const s = String(phone || "");
  if (s.length <= 6) return s;
  return `${s.slice(0, 4)}****${s.slice(-3)}`;
}

function maskAddress(addr) {
  const s = String(addr || "").trim();
  if (!s) return "";
  const parts = s.split(",");
  if (parts.length <= 1) return s.length > 18 ? `${s.slice(0, 12)}...` : s;
  return `***, ${parts.slice(-2).join(",").trim()}`;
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
      error: "Layanan server sedang tidak tersedia. Silakan coba beberapa saat lagi.",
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
// HEALTH CHECK & KONFIGURASI PAYMENT GATEWAY
// ==========================================
app.get("/api/health", async (_req, res) => {
  const hasGeminiKey = Boolean(
    (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.VITE_GEMINI_API_KEY || "").trim()
  );
  res.json({
    ok: true,
    db: dbReady ? "connected" : "disconnected",
    dbError: dbReady ? null : dbError,
    midtransConfigured: MIDTRANS_CONFIGURED,
    chatConfigured: hasGeminiKey,
  });
});

app.get("/api/payment/config", (_req, res) => {
  res.json({
    configured: MIDTRANS_CONFIGURED,
    clientKey: MIDTRANS_CLIENT_KEY,
    snapScriptUrl: `${MIDTRANS_SNAP_BASE}/snap/snap.js`,
    isProduction: MIDTRANS_IS_PRODUCTION,
  });
});

async function requireOwner(req, res, next) {
  try {
    const db = getPool();
    const [rows] = await db.query("SELECT role FROM admins WHERE id = ? LIMIT 1", [req.admin?.id]);
    if (rows.length === 0 || rows[0].role !== "owner") {
      return res.status(403).json({
        error: "Akses ditolak. Fitur ini hanya tersedia untuk Admin Utama.",
      });
    }
    return next();
  } catch {
    return res.status(500).json({ error: "Gagal memverifikasi hak akses admin." });
  }
}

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
      "SELECT id, username, password_hash, name, role FROM admins WHERE username = ? LIMIT 1",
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

    const payload = {
      id: admin.id,
      username: admin.username,
      name: admin.name,
      role: admin.role || "staff",
    };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "24h" });

    return res.json({ token, admin: payload });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memproses login." });
  }
});

app.get("/api/auth/me", ensureDb, requireAuth, async (req, res) => {
  try {
    const db = getPool();
    const [rows] = await db.query(
      "SELECT id, username, name, role FROM admins WHERE id = ? LIMIT 1",
      [req.admin.id]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: "Akun admin tidak ditemukan." });
    }
    return res.json({ admin: rows[0] });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memverifikasi sesi." });
  }
});

// Semua admin (utama maupun biasa) dapat mengubah nama profilnya sendiri
app.put("/api/auth/profile", ensureDb, requireAuth, async (req, res) => {
  try {
    const cleanName = String(req.body?.name || "").trim();
    if (!cleanName || cleanName.length < 3) {
      return res.status(400).json({ error: "Nama profil minimal 3 karakter." });
    }
    const db = getPool();
    await db.query("UPDATE admins SET name = ? WHERE id = ?", [cleanName, req.admin.id]);
    const [rows] = await db.query(
      "SELECT id, username, name, role FROM admins WHERE id = ? LIMIT 1",
      [req.admin.id]
    );
    const updatedAdmin = rows[0];
    const token = jwt.sign(updatedAdmin, JWT_SECRET, { expiresIn: "24h" });
    return res.json({ admin: updatedAdmin, token });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memperbarui profil admin." });
  }
});

// ==========================================
// KELOLA ADMIN (KHUSUS ADMIN UTAMA / OWNER)
// ==========================================
app.get("/api/admin/admins", ensureDb, requireAuth, requireOwner, async (_req, res) => {
  try {
    const db = getPool();
    const [rows] = await db.query(
      "SELECT id, username, name, role, created_at FROM admins ORDER BY role ASC, created_at ASC"
    );
    return res.json({ admins: rows });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengambil daftar admin." });
  }
});

app.post("/api/admin/admins", ensureDb, requireAuth, requireOwner, async (req, res) => {
  try {
    const { username, password, name } = req.body || {};
    const cleanUser = String(username || "").trim().toLowerCase();
    const cleanName = String(name || "").trim();
    if (!/^[a-z0-9_]{3,30}$/.test(cleanUser)) {
      return res.status(400).json({
        error: "Username harus 3-30 karakter (huruf kecil, angka, atau garis bawah).",
      });
    }
    if (!cleanName || cleanName.length < 3) {
      return res.status(400).json({ error: "Nama admin minimal 3 karakter." });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: "Password minimal 6 karakter." });
    }

    const db = getPool();
    const [existing] = await db.query("SELECT id FROM admins WHERE username = ? LIMIT 1", [cleanUser]);
    if (existing.length > 0) {
      return res.status(409).json({ error: "Username sudah terdaftar." });
    }

    const hash = await bcrypt.hash(String(password), 10);
    const [result] = await db.query(
      "INSERT INTO admins (username, password_hash, name, role) VALUES (?, ?, ?, 'staff')",
      [cleanUser, hash, cleanName]
    );
    return res.status(201).json({
      admin: { id: result.insertId, username: cleanUser, name: cleanName, role: "staff" },
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal menambah admin baru." });
  }
});

app.put("/api/admin/admins/:id", ensureDb, requireAuth, requireOwner, async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    const cleanName = String(req.body?.name || "").trim();
    const newPassword = String(req.body?.password || "").trim();

    if (!cleanName || cleanName.length < 3) {
      return res.status(400).json({ error: "Nama admin minimal 3 karakter." });
    }
    if (newPassword && newPassword.length < 6) {
      return res.status(400).json({ error: "Password baru minimal 6 karakter." });
    }

    const db = getPool();
    const [rows] = await db.query("SELECT id, username, role FROM admins WHERE id = ? LIMIT 1", [targetId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Akun admin tidak ditemukan." });
    }

    if (newPassword) {
      const hash = await bcrypt.hash(newPassword, 10);
      await db.query("UPDATE admins SET name = ?, password_hash = ? WHERE id = ?", [
        cleanName,
        hash,
        targetId,
      ]);
    } else {
      await db.query("UPDATE admins SET name = ? WHERE id = ?", [cleanName, targetId]);
    }

    const [updated] = await db.query(
      "SELECT id, username, name, role, created_at FROM admins WHERE id = ? LIMIT 1",
      [targetId]
    );
    return res.json({ admin: updated[0] });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memperbarui akun admin." });
  }
});

app.delete("/api/admin/admins/:id", ensureDb, requireAuth, requireOwner, async (req, res) => {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.admin.id) {
      return res.status(400).json({ error: "Admin utama tidak dapat menghapus akunnya sendiri." });
    }

    const db = getPool();
    const [rows] = await db.query("SELECT id, role FROM admins WHERE id = ? LIMIT 1", [targetId]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Akun admin tidak ditemukan." });
    }
    if (rows[0].role === "owner") {
      return res.status(400).json({ error: "Akun Admin Utama tidak dapat dihapus." });
    }

    await db.query("DELETE FROM admins WHERE id = ?", [targetId]);
    return res.json({ deleted: true, id: targetId });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal menghapus akun admin." });
  }
});

// ==========================================
// PENGATURAN TOKO (KHUSUS ADMIN UTAMA / OWNER)
// ==========================================
app.get("/api/admin/settings", ensureDb, requireAuth, requireOwner, async (_req, res) => {
  try {
    const db = getPool();
    const [rows] = await db.query("SELECT setting_key, setting_value FROM store_settings");
    const settings = {};
    for (const r of rows) settings[r.setting_key] = r.setting_value;
    return res.json({ settings });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengambil pengaturan toko." });
  }
});

app.put("/api/admin/settings", ensureDb, requireAuth, requireOwner, async (req, res) => {
  try {
    const allowedKeys = [
      "store_name",
      "store_address",
      "store_whatsapp",
      "store_phone",
      "store_instagram",
      "shipping_base_fee",
      "shipping_base_km",
      "shipping_per_km",
      "payment_window_minutes",
    ];
    const incoming = req.body?.settings || {};
    const db = getPool();
    for (const key of allowedKeys) {
      if (incoming[key] !== undefined) {
        await db.query(
          `INSERT INTO store_settings (setting_key, setting_value) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
          [key, String(incoming[key]).trim()]
        );
      }
    }
    const [rows] = await db.query("SELECT setting_key, setting_value FROM store_settings");
    const settings = {};
    for (const r of rows) settings[r.setting_key] = r.setting_value;
    return res.json({ settings });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal menyimpan pengaturan toko." });
  }
});

app.post("/api/auth/change-password", ensureDb, requireAuth, requireOwner, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Password lama dan password baru wajib diisi." });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: "Password baru minimal 6 karakter." });
    }

    const db = getPool();
    const [rows] = await db.query(
      "SELECT id, password_hash FROM admins WHERE id = ? LIMIT 1",
      [req.admin.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "Akun admin tidak ditemukan." });
    }

    const valid = await bcrypt.compare(String(currentPassword), rows[0].password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Password lama tidak sesuai." });
    }

    const nextHash = await bcrypt.hash(String(newPassword), 10);
    await db.query("UPDATE admins SET password_hash = ? WHERE id = ?", [nextHash, req.admin.id]);
    return res.json({ updated: true });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memperbarui password." });
  }
});

// ==========================================
// UPLOAD FOTO PRODUK MENU (ADMIN)
// ==========================================
app.post("/api/admin/upload", requireAuth, async (req, res) => {
  try {
    const { dataUrl, filename } = req.body || {};
    if (!dataUrl || typeof dataUrl !== "string") {
      return res.status(400).json({ error: "File gambar tidak ditemukan." });
    }

    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
    if (!match) {
      return res.status(400).json({
        error: "Format gambar tidak didukung. Gunakan file PNG, JPG, JPEG, atau WebP.",
      });
    }

    const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: "Ukuran gambar maksimal 5 MB." });
    }

    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    const safeBase = slugify(path.parse(String(filename || "menu")).name) || "menu";
    const outName = `${Date.now()}-${safeBase}.${ext}`;
    const outPath = path.join(UPLOAD_DIR, outName);
    await fs.writeFile(outPath, buffer);

    return res.status(201).json({ url: `/uploads/menus/${outName}` });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengunggah foto produk." });
  }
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

async function searchNominatimList(query, limit = 5) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=${limit}&countrycodes=id&accept-language=id&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "PempekAdipWeb/1.0 (contact@pempekadip.id)" },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const results = await res.json();
    if (!Array.isArray(results)) return [];
    return results.map((r) => ({
      lat: Number(r.lat),
      lng: Number(r.lon),
      displayName: r.display_name || query,
    }));
  } catch {
    return [];
  }
}

async function searchPhotonIndonesiaList(query, limit = 5) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${STORE_COORDS.lat}&lon=${STORE_COORDS.lng}&limit=${limit + 3}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "PempekAdipWeb/1.0" },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    const mapped = [];
    const seen = new Set();
    for (const f of features) {
      const cc = String(f?.properties?.countrycode || "").toUpperCase();
      const country = String(f?.properties?.country || "").toLowerCase();
      if (cc !== "ID" && !country.includes("indonesia")) continue;
      if (!Array.isArray(f.geometry?.coordinates)) continue;
      const [lng, lat] = f.geometry.coordinates;
      const p = f.properties || {};
      const labelParts = [p.name, p.street, p.district, p.city || p.county, p.state].filter(Boolean);
      const displayName = [...new Set(labelParts)].join(", ") || query;
      if (seen.has(displayName.toLowerCase())) continue;
      seen.add(displayName.toLowerCase());
      mapped.push({ lat: Number(lat), lng: Number(lng), displayName });
      if (mapped.length >= limit) break;
    }
    return mapped;
  } catch {
    return [];
  }
}

async function geocodeManualAddressCandidates(rawAddress) {
  const clean = String(rawAddress || "").trim().replace(/\s+/g, " ");
  if (clean.length < 3) return [];

  // 1. Photon terlebih dahulu (cepat, tanpa rate-limit ketat 1 req/detik, bias lokasi dekat toko)
  let hits = await searchPhotonIndonesiaList(clean, 5);

  // Jika 2 kata (misal "kota bumi"), tambahkan juga hasil gabungan ("kotabumi") agar kota seperti Kotabumi Lampung muncul
  const words = clean.split(" ");
  if (words.length === 2) {
    const joinedHits = await searchPhotonIndonesiaList(words.join(""), 3);
    const seen = new Set(hits.map((h) => h.displayName.toLowerCase()));
    for (const jh of joinedHits) {
      if (!seen.has(jh.displayName.toLowerCase())) {
        hits.push(jh);
        seen.add(jh.displayName.toLowerCase());
      }
    }
  }

  // 2. Jika Photon kosong, fallback ke Nominatim Indonesia (1 request saja, tanpa memaksa OKU Timur)
  if (hits.length === 0) {
    hits = await searchNominatimList(clean, 5);
  }

  return hits.slice(0, 5);
}

// ==========================================
// ESTIMASI JARAK, PENCARIAN ALAMAT & ONGKIR OTOMATIS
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

    // Mode 1: Koordinat GPS langsung (Gunakan Lokasi Saya & Pin Peta)
    if (!Number.isNaN(destLat) && !Number.isNaN(destLng)) {
      if (needReverse) {
        try {
          const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${destLat}&lon=${destLng}&accept-language=id`;
          const revRes = await fetch(revUrl, {
            headers: { "User-Agent": "PempekAdipWeb/1.0 (contact@pempekadip.id)" },
          });
          if (revRes.ok) {
            const revData = await revRes.json();
            matchedAddress = revData?.display_name || "";
          }
        } catch {
          // abaikan jika reverse geocode gagal
        }
      }
      const { distanceKm, routeCoords } = await fetchRoadRoute(destLat, destLng);
      const shippingFee = calculateShippingFee(distanceKm);
      return res.json({
        found: true,
        distanceKm,
        shippingFee,
        matchedAddress,
        destLat,
        destLng,
        routeCoords,
        suggestions: [],
      });
    }

    // Mode 2: Geocoding otomatis dari teks alamat manual pembeli
    if (rawAddress.length < 3) {
      return res.json({
        found: false,
        distanceKm: null,
        shippingFee: SHIPPING_FEE_DEFAULT,
        matchedAddress: "",
        destLat: null,
        destLng: null,
        routeCoords: [],
        suggestions: [],
      });
    }

    const candidates = await geocodeManualAddressCandidates(rawAddress);
    const hit = candidates[0];
    if (hit && !Number.isNaN(hit.lat) && !Number.isNaN(hit.lng)) {
      const { distanceKm, routeCoords } = await fetchRoadRoute(hit.lat, hit.lng);
      const shippingFee = calculateShippingFee(distanceKm);
      return res.json({
        found: true,
        distanceKm,
        shippingFee,
        matchedAddress: hit.displayName,
        destLat: hit.lat,
        destLng: hit.lng,
        routeCoords,
        suggestions: candidates,
      });
    }

    return res.json({
      found: false,
      distanceKm: null,
      shippingFee: SHIPPING_FEE_DEFAULT,
      matchedAddress: "",
      destLat: null,
      destLng: null,
      routeCoords: [],
      suggestions: [],
    });
  } catch {
    return res.json({
      found: false,
      distanceKm: null,
      shippingFee: SHIPPING_FEE_DEFAULT,
      matchedAddress: "",
      destLat: null,
      destLng: null,
      routeCoords: [],
      suggestions: [],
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
    destLat,
    destLng,
    items,
  } = req.body || {};

  if (!customerSession || !String(customerSession).trim()) {
    return res.status(400).json({ error: "Sesi pelanggan tidak valid." });
  }

  // Validasi ketat nama pembeli (harus benar-benar nama, bukan angka/dummy)
  const nameCheck = validateCustomerName(customerName);
  if (!nameCheck.valid) {
    return res.status(400).json({ error: nameCheck.error });
  }

  // Validasi ketat nomor HP / WhatsApp Indonesia (100% angka, prefix operator sah, bukan nomor palsu)
  const phoneCheck = validateIndonesianPhone(customerPhone);
  if (!phoneCheck.valid) {
    return res.status(400).json({ error: phoneCheck.error });
  }

  const safeDelivery = deliveryType === "delivery" ? "delivery" : "pickup";
  if (safeDelivery === "delivery" && (!address || String(address).trim().length < 10)) {
    return res.status(400).json({ error: "Masukkan alamat pengiriman lengkap (minimal 10 karakter)." });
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

    const parsedLat =
      safeDelivery === "delivery" && destLat !== null && destLat !== undefined && !Number.isNaN(Number(destLat))
        ? Number(Number(destLat).toFixed(6))
        : null;
    const parsedLng =
      safeDelivery === "delivery" && destLng !== null && destLng !== undefined && !Number.isNaN(Number(destLng))
        ? Number(Number(destLng).toFixed(6))
        : null;

    await conn.query(
      `INSERT INTO orders (
        id, customer_session, customer_name, customer_phone,
        delivery_type, address, notes, payment_method,
        subtotal, distance_km, dest_lat, dest_lng, shipping_fee, total, status, expires_at
      ) VALUES (
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, 'unpaid', DATE_ADD(NOW(), INTERVAL ? MINUTE)
      )`,
      [
        orderId,
        String(customerSession).trim(),
        nameCheck.value,
        phoneCheck.normalized,
        safeDelivery,
        safeDelivery === "delivery" ? String(address).trim() : null,
        notes && String(notes).trim() ? String(notes).trim() : null,
        String(paymentMethod || "QRIS").trim(),
        subtotal,
        parsedDist,
        parsedLat,
        parsedLng,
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
    let [fullOrder] = await attachOrderItems(db, createdRows);

    // Jika Midtrans dikonfigurasi, buat transaksi Snap resmi agar pembayaran diverifikasi otomatis
    if (MIDTRANS_CONFIGURED) {
      try {
        const snap = await createMidtransSnapTransaction(fullOrder);
        if (snap?.snapToken) {
          await db.query("UPDATE orders SET snap_token = ?, payment_url = ? WHERE id = ?", [
            snap.snapToken,
            snap.paymentUrl,
            orderId,
          ]);
          fullOrder = { ...fullOrder, snapToken: snap.snapToken, paymentUrl: snap.paymentUrl };
        }
      } catch (midErr) {
        console.warn("[MIDTRANS] Gagal membuat Snap token:", midErr?.message);
      }
    }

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
    const session = getRequestSession(req);
    if (!session) {
      return res.status(403).json({
        error: "Akses ditolak demi menjaga privasi pelanggan. Gunakan halaman Lacak Pesanan untuk melihat status.",
      });
    }
    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }
    if (rows[0].customer_session !== session) {
      return res.status(403).json({
        error: "Pesanan ini milik perangkat lain. Gunakan fitur Lacak Pesanan dengan Kode Pesanan dan Nomor HP.",
      });
    }
    const [order] = await attachOrderItems(db, rows);
    return res.json({ order });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal mengambil detail pesanan." });
  }
});

// Lacak Pesanan Lintas Perangkat (verifikasi Kode Pesanan + Nomor HP pemesan agar privasi terjaga)
app.post("/api/orders/track", ensureDb, async (req, res) => {
  try {
    const orderId = String(req.body?.orderId || "").trim().toUpperCase();
    const phoneCheck = validateIndonesianPhone(req.body?.phone);
    if (!orderId) {
      return res.status(400).json({ error: "Masukkan Kode Pesanan terlebih dahulu." });
    }
    if (!phoneCheck.valid) {
      return res.status(400).json({ error: phoneCheck.error });
    }

    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [orderId]);
    if (rows.length === 0 || rows[0].customer_phone !== phoneCheck.normalized) {
      return res.status(404).json({
        error: "Pesanan tidak ditemukan atau nomor HP tidak sesuai dengan data pemesan.",
      });
    }

    const [order] = await attachOrderItems(db, rows);
    // Kembalikan data pelacakan tanpa mengekspos session/token internal
    return res.json({
      order: {
        id: order.id,
        status: order.status,
        customerName: order.customerName,
        customerPhoneMasked: maskPhone(order.customerPhone),
        deliveryType: order.deliveryType,
        addressMasked: maskAddress(order.address),
        distanceKm: order.distanceKm,
        paymentMethod: order.paymentMethod,
        paymentRef: order.paymentRef,
        subtotal: order.subtotal,
        shippingFee: order.shippingFee,
        total: order.total,
        expiresAt: order.expiresAt,
        paidAt: order.paidAt,
        createdAt: order.createdAt,
        items: order.items,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal melacak pesanan." });
  }
});

/**
 * Helper internal: update status pesanan secara atomik berdasarkan hasil verifikasi resmi Midtrans.
 */
async function applyVerifiedMidtransStatus({ orderId, txStatus, fraudStatus, transactionId }) {
  const db = getPool();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.query("SELECT * FROM orders WHERE id = ? FOR UPDATE", [orderId]);
    if (rows.length === 0) {
      await conn.rollback();
      return { notFound: true };
    }

    const ord = rows[0];
    if (isMidtransPaid(txStatus, fraudStatus)) {
      if (ord.status === "unpaid") {
        await conn.query(
          "UPDATE orders SET status = 'packed', paid_at = NOW(), payment_ref = ? WHERE id = ?",
          [transactionId || null, ord.id]
        );
      }
      await conn.commit();
      const [updated] = await db.query("SELECT * FROM orders WHERE id = ?", [ord.id]);
      const [order] = await attachOrderItems(db, updated);
      return { order, paid: true };
    }

    if (isMidtransFailed(txStatus)) {
      if (ord.status === "unpaid") {
        const [items] = await conn.query("SELECT menu_id, qty FROM order_items WHERE order_id = ?", [ord.id]);
        for (const it of items) {
          await conn.query("UPDATE menus SET stock = stock + ? WHERE id = ?", [it.qty, it.menu_id]);
        }
        await conn.query("UPDATE orders SET status = 'cancelled', payment_ref = ? WHERE id = ?", [
          transactionId || null,
          ord.id,
        ]);
      }
      await conn.commit();
      const [updated] = await db.query("SELECT * FROM orders WHERE id = ?", [ord.id]);
      const [order] = await attachOrderItems(db, updated);
      return { order, failed: true };
    }

    await conn.commit();
    const [currentRows] = await db.query("SELECT * FROM orders WHERE id = ?", [ord.id]);
    const [order] = await attachOrderItems(db, currentRows);
    return { order, pending: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// Verifikasi Pembayaran RESMI Server-to-Server ke Midtrans (tanpa duga-dugaan / tanpa bukti transfer manual)
app.post("/api/orders/:id/verify-payment", ensureDb, async (req, res) => {
  try {
    const session = getRequestSession(req);
    await cancelExpiredOrders();
    const db = getPool();
    const [rows] = await db.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Pesanan tidak ditemukan." });
    }

    const ord = rows[0];
    if (!session || ord.customer_session !== session) {
      return res.status(403).json({ error: "Sesi tidak cocok dengan pembuat pesanan." });
    }
    if (ord.status === "packed" || ord.status === "shipped" || ord.status === "completed") {
      const [order] = await attachOrderItems(db, rows);
      return res.json({ verified: true, order });
    }
    if (ord.status === "cancelled") {
      const [order] = await attachOrderItems(db, rows);
      return res.status(400).json({
        verified: false,
        order,
        error: "Pesanan ini sudah dibatalkan karena melewati batas waktu pembayaran.",
      });
    }

    if (!MIDTRANS_CONFIGURED) {
      return res.status(503).json({
        verified: false,
        error:
          "Layanan pembayaran online sedang tidak tersedia sementara. Silakan hubungi WhatsApp toko.",
      });
    }

    // Query langsung ke server Midtrans untuk memastikan dana benar-benar sudah masuk (settlement)
    const statusRes = await fetchMidtransTransactionStatus(ord.id);
    if (!statusRes.ok || statusRes.data?.status_code === "404") {
      return res.status(400).json({
        verified: false,
        error:
          "Transaksi belum dibayar di Midtrans. Klik tombol Bayar via Midtrans dan selesaikan pembayaran terlebih dahulu.",
      });
    }

    const txStatus = statusRes.data?.transaction_status;
    const fraudStatus = statusRes.data?.fraud_status;
    const transactionId = statusRes.data?.transaction_id;

    const applied = await applyVerifiedMidtransStatus({
      orderId: ord.id,
      txStatus,
      fraudStatus,
      transactionId,
    });

    if (applied.paid) {
      return res.json({ verified: true, order: applied.order });
    }
    if (applied.failed) {
      return res.status(400).json({
        verified: false,
        order: applied.order,
        error: `Pembayaran gagal atau kadaluarsa di Midtrans (status: ${txStatus}). Pesanan dibatalkan otomatis.`,
      });
    }

    return res.status(200).json({
      verified: false,
      order: applied.order,
      message: `Pembayaran masih menunggu penyelesaian di Midtrans (status: ${txStatus || "pending"}).`,
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memeriksa status pembayaran ke Midtrans." });
  }
});

// Webhook Resmi Midtrans (Otomatis mengubah status ke Dikemas begitu dana masuk, terverifikasi SHA-512)
app.post("/api/webhooks/midtrans", ensureDb, async (req, res) => {
  try {
    if (!MIDTRANS_CONFIGURED) {
      return res.status(503).json({ error: "Midtrans belum dikonfigurasi." });
    }

    const {
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      signature_key: signatureKey,
      transaction_status: txStatus,
      fraud_status: fraudStatus,
      transaction_id: transactionId,
    } = req.body || {};

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return res.status(400).json({ error: "Payload webhook Midtrans tidak lengkap." });
    }

    const expectedSig = crypto
      .createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${MIDTRANS_SERVER_KEY}`)
      .digest("hex");

    const sigBuf = Buffer.from(String(signatureKey));
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(403).json({ error: "Signature webhook Midtrans tidak valid." });
    }

    await applyVerifiedMidtransStatus({ orderId, txStatus, fraudStatus, transactionId });
    return res.json({ received: true });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memproses webhook Midtrans." });
  }
});

// Pembatalan manual oleh pelanggan saat masih Belum Bayar (stok dikembalikan)
app.post("/api/orders/:id/cancel", ensureDb, async (req, res) => {
  const session = getRequestSession(req);
  if (!session) {
    return res.status(403).json({ error: "Akses ditolak." });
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
    const ord = rows[0];
    if (ord.customer_session !== session) {
      await conn.rollback();
      return res.status(403).json({ error: "Pesanan ini hanya dapat dibatalkan dari perangkat pembuatnya." });
    }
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
// ADMIN KELOLA PESANAN (DENGAN FILTER HARI / MINGGU / RENTANG TANGGAL)
// ==========================================
app.get("/api/admin/orders", ensureDb, requireAuth, async (req, res) => {
  try {
    await cancelExpiredOrders();
    const db = getPool();

    const range = String(req.query.range || "all").trim();
    const from = String(req.query.from || "").trim();
    const to = String(req.query.to || "").trim();

    const conditions = [];
    const params = [];

    if (range === "today") {
      conditions.push("DATE(created_at) = CURDATE()");
    } else if (range === "yesterday") {
      conditions.push("DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL 1 DAY)");
    } else if (range === "week") {
      conditions.push("DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)");
    } else if (range === "month") {
      conditions.push("DATE(created_at) >= DATE_SUB(CURDATE(), INTERVAL 29 DAY)");
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      conditions.push("DATE(created_at) >= ?");
      params.push(from);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      conditions.push("DATE(created_at) <= ?");
      params.push(to);
    }

    const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const [rows] = await db.query(
      `SELECT * FROM orders ${whereSql} ORDER BY created_at DESC`,
      params
    );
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

    // Cegah mengaktifkan ulang pesanan yang sudah dibatalkan (karena stok sudah dikembalikan)
    if (prevStatus === "cancelled" && nextStatus !== "cancelled") {
      await conn.rollback();
      return res.status(400).json({
        error: "Pesanan yang sudah dibatalkan tidak dapat diaktifkan kembali karena stok sudah dikembalikan.",
      });
    }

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
// ADMIN LAPORAN PENJUALAN (HARIAN, MINGGUAN, BULANAN - REAL DATA MYSQL)
// ==========================================
app.get("/api/admin/reports", ensureDb, requireAuth, async (_req, res) => {
  try {
    await cancelExpiredOrders();
    const db = getPool();

    const [summaryRows] = await db.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('packed', 'shipped', 'completed') THEN total ELSE 0 END), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN status IN ('packed', 'shipped', 'completed') AND DATE(COALESCE(paid_at, created_at)) = CURDATE() THEN total ELSE 0 END), 0) AS today_revenue,
        COALESCE(SUM(CASE WHEN status IN ('packed', 'shipped', 'completed') AND DATE(COALESCE(paid_at, created_at)) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) THEN total ELSE 0 END), 0) AS week_revenue,
        COALESCE(SUM(CASE WHEN status IN ('packed', 'shipped', 'completed') AND YEAR(COALESCE(paid_at, created_at)) = YEAR(CURDATE()) AND MONTH(COALESCE(paid_at, created_at)) = MONTH(CURDATE()) THEN total ELSE 0 END), 0) AS month_revenue,
        COUNT(CASE WHEN status IN ('packed', 'shipped', 'completed') THEN 1 END) AS paid_orders,
        COUNT(CASE WHEN status = 'unpaid' THEN 1 END) AS unpaid_orders,
        COUNT(CASE WHEN status = 'packed' THEN 1 END) AS packed_orders,
        COUNT(CASE WHEN status = 'shipped' THEN 1 END) AS shipped_orders,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed_orders,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled_orders
      FROM orders
    `);

    const s = summaryRows[0] || {};
    const totalRevenue = Number(s.total_revenue || 0);
    const paidOrders = Number(s.paid_orders || 0);

    // 1. Harian (7 hari terakhir)
    const [dailyRows] = await db.query(`
      SELECT
        DATE_FORMAT(DATE(COALESCE(paid_at, created_at)), '%Y-%m-%d') AS day,
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders
      WHERE status IN ('packed', 'shipped', 'completed')
        AND DATE(COALESCE(paid_at, created_at)) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY day
      ORDER BY day ASC
    `);
    const dailyMap = new Map(
      dailyRows.map((r) => [r.day, { revenue: Number(r.revenue || 0), orders: Number(r.orders || 0) }])
    );
    const dailyRevenue = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const label = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
      const entry = dailyMap.get(iso) || { revenue: 0, orders: 0 };
      dailyRevenue.push({ date: iso, label, revenue: entry.revenue, orders: entry.orders });
    }

    // 2. Mingguan (8 minggu terakhir)
    const [weeklyRows] = await db.query(`
      SELECT
        YEARWEEK(COALESCE(paid_at, created_at), 1) AS yw,
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders
      WHERE status IN ('packed', 'shipped', 'completed')
        AND COALESCE(paid_at, created_at) >= DATE_SUB(CURDATE(), INTERVAL 56 DAY)
      GROUP BY yw
      ORDER BY yw ASC
    `);
    const weeklyMap = new Map(
      weeklyRows.map((r) => [String(r.yw), { revenue: Number(r.revenue || 0), orders: Number(r.orders || 0) }])
    );
    const getIsoYearWeek = (dateObj) => {
      const tmp = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
      const dayNum = tmp.getUTCDay() || 7;
      tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
      return `${tmp.getUTCFullYear()}${String(weekNo).padStart(2, "0")}`;
    };
    const weeklyRevenue = [];
    for (let i = 7; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i * 7);
      const yw = getIsoYearWeek(d);
      const entry = weeklyMap.get(yw) || { revenue: 0, orders: 0 };
      weeklyRevenue.push({
        date: yw,
        label: i === 0 ? "Mg Ini" : `Mg -${i}`,
        revenue: entry.revenue,
        orders: entry.orders,
      });
    }

    // 3. Bulanan (12 bulan terakhir)
    const [monthlyRows] = await db.query(`
      SELECT
        DATE_FORMAT(COALESCE(paid_at, created_at), '%Y-%m') AS ym,
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders
      WHERE status IN ('packed', 'shipped', 'completed')
        AND COALESCE(paid_at, created_at) >= DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
      GROUP BY ym
      ORDER BY ym ASC
    `);
    const monthlyMap = new Map(
      monthlyRows.map((r) => [r.ym, { revenue: Number(r.revenue || 0), orders: Number(r.orders || 0) }])
    );
    const monthlyRevenue = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("id-ID", { month: "short" });
      const entry = monthlyMap.get(ym) || { revenue: 0, orders: 0 };
      monthlyRevenue.push({ date: ym, label, revenue: entry.revenue, orders: entry.orders });
    }

    const [topMenus] = await db.query(`
      SELECT
        oi.menu_id AS menuId,
        oi.menu_name AS menuName,
        SUM(oi.qty) AS totalQty,
        SUM(oi.subtotal) AS totalRevenue
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.status IN ('packed', 'shipped', 'completed')
      GROUP BY oi.menu_id, oi.menu_name
      ORDER BY totalQty DESC, totalRevenue DESC
      LIMIT 6
    `);

    return res.json({
      summary: {
        totalRevenue,
        todayRevenue: Number(s.today_revenue || 0),
        weekRevenue: Number(s.week_revenue || 0),
        monthRevenue: Number(s.month_revenue || 0),
        paidOrders,
        avgOrderValue: paidOrders > 0 ? Math.round(totalRevenue / paidOrders) : 0,
        unpaidOrders: Number(s.unpaid_orders || 0),
        packedOrders: Number(s.packed_orders || 0),
        shippedOrders: Number(s.shipped_orders || 0),
        completedOrders: Number(s.completed_orders || 0),
        cancelledOrders: Number(s.cancelled_orders || 0),
      },
      dailyRevenue,
      weeklyRevenue,
      monthlyRevenue,
      topMenus: topMenus.map((m) => ({
        menuId: m.menuId,
        menuName: m.menuName,
        totalQty: Number(m.totalQty || 0),
        totalRevenue: Number(m.totalRevenue || 0),
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Gagal memuat laporan penjualan." });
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
      apiKey: (
        process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        ""
      ).trim(),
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
