import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES, formatRupiah, SITE } from "../data.js";
import { resolveMenuImage } from "../hooks/useMenus.js";
import AdminOrdersMap from "../components/AdminOrdersMap.jsx";
import brandLogo from "../assets/logo-pempek-adip.png";
import adminAvatar from "../assets/chatbot-avatar.jpg";

const TOKEN_KEY = "pempek_adip_admin_token";

const IMAGE_PRESETS = [
  { key: "hero", label: "Kapal Selam" },
  { key: "lenjer", label: "Lenjer / Adaan" },
  { key: "tekwan", label: "Tekwan / Model" },
  { key: "kitchen", label: "Dapur Pempek" },
];

const ORDER_STATUS_META = {
  unpaid: { label: "Belum Bayar", cls: "bg-amber/25 text-cuko" },
  packed: { label: "Dikemas", cls: "bg-emerald-100 text-emerald-800" },
  shipped: { label: "Dikirim / Siap", cls: "bg-sky-100 text-sky-800" },
  completed: { label: "Selesai", cls: "bg-neutral-900 text-white" },
  cancelled: { label: "Dibatalkan", cls: "bg-red-100 text-red-700" },
};

const EMPTY_FORM = {
  id: null,
  name: "",
  desc: "",
  price: 15000,
  stock: 25,
  cat: "Pempek",
  imgKey: "hero",
  tag: "",
};

function exportOrdersCsv(orders) {
  const DELIM = ";";
  const headers = [
    "No",
    "Kode Pesanan",
    "Tanggal",
    "Nama Pelanggan",
    "No. Telepon",
    "Pengambilan",
    "Jarak (km)",
    "Alamat",
    "Metode Bayar",
    "Subtotal (Rp)",
    "Ongkir (Rp)",
    "Total (Rp)",
    "Status",
    "Rincian Item",
  ];

  const escapeCell = (val) => {
    const str = String(val ?? "").replace(/\r?\n/g, " ");
    return `"${str.replace(/"/g, '""')}"`;
  };

  // Format angka telepon sebagai formula teks agar angka '0' di depan tidak hilang di Excel
  const formatPhoneCell = (phone) => {
    const clean = String(phone || "").replace(/"/g, "");
    return clean ? `="${clean}"` : '""';
  };

  const paidOrders = orders.filter((o) => ["packed", "shipped", "completed"].includes(o.status));
  const totalSubtotal = paidOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
  const totalShipping = paidOrders.reduce((s, o) => s + Number(o.shippingFee || 0), 0);
  const totalGrand = paidOrders.reduce((s, o) => s + Number(o.total || 0), 0);

  const rows = orders.map((o, idx) => [
    idx + 1,
    escapeCell(o.id),
    escapeCell(
      new Date(o.createdAt).toLocaleString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    ),
    escapeCell(o.customerName),
    formatPhoneCell(o.customerPhone),
    escapeCell(o.deliveryType === "delivery" ? "Kirim ke Alamat" : "Ambil di Tempat"),
    o.distanceKm !== null && o.distanceKm !== undefined ? escapeCell(o.distanceKm) : '""',
    escapeCell(o.address || "-"),
    escapeCell(o.paymentMethod),
    Number(o.subtotal || 0),
    Number(o.shippingFee || 0),
    Number(o.total || 0),
    escapeCell(ORDER_STATUS_META[o.status]?.label || o.status),
    escapeCell(o.items.map((it) => `${it.menuName} x${it.qty}`).join(" | ")),
  ]);

  const summaryRow = [
    '""',
    escapeCell("TOTAL LUNAS"),
    escapeCell(`${paidOrders.length} transaksi`),
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    totalSubtotal,
    totalShipping,
    totalGrand,
    '""',
    '""',
  ];

  // Baris pertama 'sep=;' membuat Microsoft Excel otomatis memisah kolom dengan benar di semua regional Windows
  const lines = [
    `sep=${DELIM}`,
    headers.map(escapeCell).join(DELIM),
    ...rows.map((r) => r.join(DELIM)),
    "",
    summaryRow.join(DELIM),
  ];

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `laporan-pempek-adip-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** SVG kurva halus untuk grafik pendapatan 7 hari */
function RevenueAreaChart({ data = [] }) {
  const w = 420;
  const h = 115;
  const padX = 12;
  const padY = 14;
  const values = data.length ? data.map((d) => d.revenue) : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(1, ...values);

  const pts = values.map((v, i) => {
    const x = padX + (i / Math.max(1, values.length - 1)) * (w - padX * 2);
    const y = h - padY - (v / maxVal) * (h - padY * 2);
    return { x, y, v };
  });

  const linePath = pts.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = pts[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
  }, "");

  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;

  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-28 w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5A786B" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#5A786B" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#revGrad)" />
        <path d={linePath} fill="none" stroke="#5A786B" strokeWidth="2.5" strokeLinecap="round" />
        {pts.map((p, idx) => (
          <circle
            key={idx}
            cx={p.x}
            cy={p.y}
            r={p.v > 0 ? 3.5 : 2}
            fill={p.v > 0 ? "#5A786B" : "#D4D4CE"}
          />
        ))}
      </svg>
      <div
        className="mt-1 grid text-center text-[10px] font-semibold text-neutral-400"
        style={{ gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))` }}
      >
        {data.map((d) => (
          <span key={d.date} className="truncate px-0.5">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Semi-circular gauge arc (seperti kartu Earnings 80% di referensi) */
function SemiGauge({ percent }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 54;
  const cx = 70;
  const cy = 66;
  const circumference = Math.PI * r;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative mx-auto mt-3 flex w-40 flex-col items-center">
      <svg viewBox="0 0 140 80" className="w-full" aria-hidden="true">
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#E5ECE8"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#5A786B"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-700"
        />
      </svg>
      <span className="-mt-7 font-display text-2xl font-black text-neutral-900">{clamped}%</span>
    </div>
  );
}

export default function Admin() {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
      return "";
    }
  });
  const [admin, setAdmin] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [dbStatus, setDbStatus] = useState({ checked: false, connected: false, error: "" });

  // Login state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const isOwner = admin?.role === "owner";

  // Navigation state
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "orders" | "menus" | "reports" | "gis" | "settings"
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  // Data states
  const [menus, setMenus] = useState([]);
  const [orders, setOrders] = useState([]);
  const [report, setReport] = useState(null);
  const [reportPeriod, setReportPeriod] = useState("daily"); // "daily" | "weekly" | "monthly"
  const [adminList, setAdminList] = useState([]);
  const [storeSettings, setStoreSettings] = useState({
    store_name: SITE.name,
    store_address: SITE.address,
    store_whatsapp: SITE.whatsapp,
    store_phone: SITE.phone,
    store_instagram: SITE.instagram,
    shipping_base_fee: "5000",
    shipping_base_km: "2",
    shipping_per_km: "2500",
    payment_window_minutes: "15",
  });
  const [loadingMenus, setLoadingMenus] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Filters
  const [menuCat, setMenuCat] = useState("Semua");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderDateRange, setOrderDateRange] = useState("all"); // "all" | "today" | "yesterday" | "week" | "month"
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [toast, setToast] = useState(null);

  // Settings form state
  const [profileName, setProfileName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({ name: "", username: "", password: "" });
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [savingEditAdmin, setSavingEditAdmin] = useState(false);

  // Menu modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formError, setFormError] = useState("");

  // Change password modal state
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState("");

  const showToast = useCallback((text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        setPassModalOpen(false);
        setEditingAdmin(null);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      setDbStatus({
        checked: true,
        connected: data?.db === "connected",
        error: data?.dbError || "",
      });
    } catch {
      setDbStatus({
        checked: true,
        connected: false,
        error: "Layanan server sedang tidak dapat dijangkau. Coba muat ulang beberapa saat lagi.",
      });
    }
  }, []);

  const fetchMenus = useCallback(async () => {
    setLoadingMenus(true);
    try {
      const res = await fetch("/api/menus");
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal memuat menu.");
      setMenus(data.menus || []);
    } catch (err) {
      showToast(err?.message || "Gagal memuat menu.", "error");
    } finally {
      setLoadingMenus(false);
    }
  }, [showToast]);

  const fetchOrders = useCallback(
    async (override = {}) => {
      if (!token) return;
      setLoadingOrders(true);
      try {
        const params = new URLSearchParams();
        const range = override.range ?? orderDateRange;
        const from = override.from ?? orderDateFrom;
        const to = override.to ?? orderDateTo;
        if (range && range !== "all") params.set("range", range);
        if (from) params.set("from", from);
        if (to) params.set("to", to);

        const qs = params.toString();
        const res = await fetch(`/api/admin/orders${qs ? `?${qs}` : ""}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Gagal memuat pesanan.");
        setOrders(data.orders || []);
      } catch (err) {
        showToast(err?.message || "Gagal memuat pesanan.", "error");
      } finally {
        setLoadingOrders(false);
      }
    },
    [token, orderDateRange, orderDateFrom, orderDateTo, showToast]
  );

  const fetchSettingsData = useCallback(async () => {
    if (!token || admin?.role !== "owner") {
      setAdminList([]);
      return;
    }
    try {
      const [setRes, admRes] = await Promise.all([
        fetch("/api/admin/settings", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/admin/admins", { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (setRes.ok) {
        const sData = await setRes.json();
        if (sData?.settings) setStoreSettings((prev) => ({ ...prev, ...sData.settings }));
      }
      if (admRes.ok) {
        const aData = await admRes.json();
        if (Array.isArray(aData?.admins)) setAdminList(aData.admins);
      }
    } catch {
      // ignore
    }
  }, [token, admin?.role]);

  const fetchReport = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/admin/reports", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) setReport(data);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    checkHealth();
    const verify = async () => {
      if (!token) {
        setCheckingAuth(false);
        return;
      }
      try {
        const res = await fetch("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Invalid session");
        const data = await res.json();
        setAdmin(data.admin);
      } catch {
        setToken("");
        setAdmin(null);
        try {
          localStorage.removeItem(TOKEN_KEY);
        } catch {
          // ignore
        }
      } finally {
        setCheckingAuth(false);
      }
    };
    verify();
  }, [token, checkHealth]);

  useEffect(() => {
    if (admin) {
      setProfileName(admin.name || "");
      fetchMenus();
      fetchOrders();
      fetchReport();
      fetchSettingsData();
    }
  }, [admin, fetchMenus, fetchOrders, fetchReport, fetchSettingsData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Login gagal.");
      setToken(data.token);
      setAdmin(data.admin);
      try {
        localStorage.setItem(TOKEN_KEY, data.token);
      } catch {
        // ignore
      }
      setPassword("");
      showToast(`Selamat datang, ${data.admin.name}.`);
    } catch (err) {
      setLoginError(err?.message || "Gagal terhubung ke server.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: profileName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan profil.");
      setAdmin(data.admin);
      if (data.token) {
        setToken(data.token);
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch {
          // ignore
        }
      }
      fetchSettingsData();
      showToast("Profil admin diperbarui.");
    } catch (err) {
      showToast(err?.message || "Gagal memperbarui profil.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveStoreSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ settings: storeSettings }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan pengaturan toko.");
      if (data.settings) setStoreSettings((prev) => ({ ...prev, ...data.settings }));
      showToast("Pengaturan toko & tarif ongkir disimpan.");
    } catch (err) {
      showToast(err?.message || "Gagal menyimpan pengaturan.", "error");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateAdminFromSettings = async (e) => {
    e.preventDefault();
    if (!isOwner) return;
    setCreatingAdmin(true);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newAdminForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menambah admin baru.");
      setNewAdminForm({ name: "", username: "", password: "" });
      fetchSettingsData();
      showToast(`Admin baru "${data.admin.name}" berhasil ditambahkan.`);
    } catch (err) {
      showToast(err?.message || "Gagal menambah admin.", "error");
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleUpdateAdmin = async (e) => {
    e.preventDefault();
    if (!isOwner || !editingAdmin) return;
    setSavingEditAdmin(true);
    try {
      const payload = { name: editingAdmin.name };
      if (editingAdmin.password && editingAdmin.password.trim()) {
        payload.password = editingAdmin.password.trim();
      }
      const res = await fetch(`/api/admin/admins/${encodeURIComponent(editingAdmin.id)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal memperbarui akun admin.");
      setAdminList((prev) => prev.map((a) => (a.id === data.admin.id ? data.admin : a)));
      setEditingAdmin(null);
      showToast(`Akun admin "${data.admin.name}" berhasil diperbarui.`);
    } catch (err) {
      showToast(err?.message || "Gagal memperbarui akun admin.", "error");
    } finally {
      setSavingEditAdmin(false);
    }
  };

  const handleDeleteAdmin = async (target) => {
    if (!isOwner) return;
    if (!window.confirm(`Hapus akun admin "${target.name}" (@${target.username})?`)) return;
    try {
      const res = await fetch(`/api/admin/admins/${encodeURIComponent(target.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus akun admin.");
      setAdminList((prev) => prev.filter((a) => a.id !== target.id));
      showToast(`Akun admin "${target.name}" dihapus.`);
    } catch (err) {
      showToast(err?.message || "Gagal menghapus akun admin.", "error");
    }
  };

  const handleLogout = () => {
    setToken("");
    setAdmin(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassError("");
    setSavingPass(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal mengganti password.");
      setCurrentPassword("");
      setNewPassword("");
      setPassModalOpen(false);
      showToast("Password admin berhasil diperbarui.");
    } catch (err) {
      setPassError(err?.message || "Gagal mengganti password.");
    } finally {
      setSavingPass(false);
    }
  };

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setForm({
      id: item.id,
      name: item.name,
      desc: item.desc,
      price: item.price,
      stock: item.stock,
      cat: item.cat,
      imgKey: item.imgKey || "hero",
      tag: item.tag || "",
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSaveMenu = async (e) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    const isEdit = Boolean(form.id);
    try {
      const url = isEdit ? `/api/menus/${encodeURIComponent(form.id)}` : "/api/menus";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.name,
          desc: form.desc,
          price: Number(form.price),
          stock: Number(form.stock),
          cat: form.cat,
          imgKey: form.imgKey,
          tag: form.tag,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan menu.");
      if (isEdit) {
        setMenus((prev) => prev.map((m) => (m.id === data.menu.id ? data.menu : m)));
        showToast(`Menu "${data.menu.name}" diperbarui.`);
      } else {
        setMenus((prev) => [...prev, data.menu]);
        showToast(`Menu "${data.menu.name}" ditambahkan.`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err?.message || "Gagal menyimpan menu.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStock = async (item, delta) => {
    const nextStock = Math.max(0, Number(item.stock) + delta);
    setMenus((prev) => prev.map((m) => (m.id === item.id ? { ...m, stock: nextStock } : m)));
    try {
      const res = await fetch(`/api/menus/${encodeURIComponent(item.id)}/stock`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ stock: nextStock }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal update stok.");
      setMenus((prev) => prev.map((m) => (m.id === item.id ? data.menu : m)));
    } catch (err) {
      setMenus((prev) => prev.map((m) => (m.id === item.id ? item : m)));
      showToast(err?.message || "Gagal memperbarui stok.", "error");
    }
  };

  const handleDeleteMenu = async (item) => {
    if (!window.confirm(`Hapus menu "${item.name}" dari daftar menu?`)) return;
    try {
      const res = await fetch(`/api/menus/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus menu.");
      setMenus((prev) => prev.filter((m) => m.id !== item.id));
      showToast(`Menu "${item.name}" dihapus.`);
    } catch (err) {
      showToast(err?.message || "Gagal menghapus menu.", "error");
    }
  };

  const handleOrderStatus = async (orderId, nextStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal memperbarui status.");
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      fetchReport();
      if (nextStatus === "cancelled") fetchMenus();
      showToast(`Status pesanan ${orderId} diperbarui.`);
    } catch (err) {
      showToast(err?.message || "Gagal memperbarui status.", "error");
    }
  };

  const filteredMenus = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return menus.filter((m) => {
      const matchCat = menuCat === "Semua" || m.cat === menuCat;
      return matchCat && (!q || m.name.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q));
    });
  }, [menus, menuCat, globalSearch]);

  const filteredOrders = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return orders.filter((o) => {
      const matchStatus = orderStatusFilter === "all" || o.status === orderStatusFilter;
      return (
        matchStatus &&
        (!q ||
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q))
      );
    });
  }, [orders, orderStatusFilter, globalSearch]);

  const totalStock = useMemo(() => menus.reduce((s, m) => s + Number(m.stock || 0), 0), [menus]);
  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === "packed" || o.status === "unpaid").length,
    [orders]
  );
  const completionRate = useMemo(() => {
    const total = orders.length;
    if (total === 0) return 0;
    const paid = orders.filter((o) => ["packed", "shipped", "completed"].includes(o.status)).length;
    return Math.round((paid / total) * 100);
  }, [orders]);

  const miniBars = useMemo(() => {
    const arr = report?.dailyRevenue?.slice(-5) || [];
    const maxV = Math.max(1, ...arr.map((d) => d.revenue));
    return arr.length
      ? arr.map((d) => Math.max(18, Math.round((d.revenue / maxV) * 100)))
      : [22, 35, 25, 45, 30];
  }, [report]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError("");

    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
      setFormError("Format foto harus PNG, JPG, JPEG, atau WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Ukuran foto maksimal 5 MB.");
      return;
    }

    setUploadingPhoto(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Gagal mengunggah foto produk.");
      }
      setForm((prev) => ({ ...prev, imgKey: data.url }));
      showToast("Foto produk berhasil diunggah.");
    } catch (err) {
      setFormError(err?.message || "Gagal mengunggah foto produk.");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EFEFE9] text-neutral-800">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#5A786B] border-t-transparent" />
          <p className="mt-4 text-sm text-neutral-500">Memeriksa sesi admin...</p>
        </div>
      </div>
    );
  }

  // ==========================================
  // HALAMAN LOGIN ADMIN
  // ==========================================
  if (!admin) {
    return (
      <div className="grid min-h-screen bg-[#EFEFE9] text-neutral-900 lg:grid-cols-[1.05fr_1fr]">
        <div className="grain relative hidden flex-col justify-between overflow-hidden bg-cuko p-12 text-cream lg:flex">
          <div>
            <img src={brandLogo} alt={SITE.name} className="h-20 w-auto object-contain" />
            <h1 className="mt-8 max-w-md font-display text-4xl font-black leading-tight">
              Panel Operasional {SITE.name}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-cream/75">
              Pantau pesanan masuk, kelola daftar menu dan stok harian, serta tinjau laporan penjualan toko.
            </p>
          </div>
          <div className="space-y-1.5 border-t border-cream/15 pt-6 text-xs text-cream/65">
            <p className="font-semibold text-cream/90">{SITE.address}</p>
            <p>WhatsApp Toko: {SITE.phone}</p>
          </div>
        </div>

        <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
          <div className="mx-auto w-full max-w-md rounded-[28px] bg-white p-8 shadow-[0_12px_36px_rgba(0,0,0,0.06)]">
            <div className="mb-6 lg:hidden">
              <img src={brandLogo} alt={SITE.name} className="h-14 w-auto object-contain" />
            </div>

            <h2 className="font-display text-3xl font-black text-neutral-900">
              Masuk Admin
            </h2>
            <p className="mt-1.5 text-sm text-neutral-500">
              Masuk untuk mengakses dashboard operasional toko.
            </p>

            {dbStatus.checked && !dbStatus.connected && (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs leading-relaxed text-red-700">
                <p className="font-bold">Koneksi server terganggu</p>
                <p className="mt-1">{dbStatus.error}</p>
                <p className="mt-1 text-red-600/80">Silakan muat ulang halaman atau coba beberapa saat lagi.</p>
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="admin-user" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Username
                </label>
                <input
                  id="admin-user"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-4 py-3 text-sm text-neutral-900 focus:border-[#5A786B] focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="admin-pass" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-pass"
                    type={showPass ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-4 py-3 pr-20 text-sm text-neutral-900 focus:border-[#5A786B] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-neutral-500 hover:text-neutral-900"
                  >
                    {showPass ? "Sembunyi" : "Lihat"}
                  </button>
                </div>
              </div>

              {loginError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-full bg-neutral-900 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#5A786B] disabled:opacity-50"
              >
                {loggingIn ? "Memproses..." : "Masuk ke Dashboard"}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-end border-t border-neutral-100 pt-4 text-xs text-neutral-500">
              <Link to="/" className="font-bold text-[#5A786B] hover:underline">
                Kembali ke Website
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // DASHBOARD UTAMA (GAYA FLOATING ICON RAIL + SOFT STONE BENTO)
  // ==========================================
  const railItems = [
    {
      key: "overview",
      label: "Ringkasan",
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="3" y="3" width="8" height="8" rx="2.5" />
          <rect x="13" y="3" width="8" height="8" rx="2.5" />
          <rect x="3" y="13" width="8" height="8" rx="2.5" />
          <rect x="13" y="13" width="8" height="8" rx="2.5" />
        </svg>
      ),
    },
    {
      key: "orders",
      label: "Pesanan Masuk",
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M7 9h10M7 13h6" />
        </svg>
      ),
    },
    {
      key: "menus",
      label: "Kelola Menu",
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h10" />
        </svg>
      ),
    },
    {
      key: "reports",
      label: "Laporan Penjualan",
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 20V10M12 20V4M6 20v-6" />
        </svg>
      ),
    },
    {
      key: "gis",
      label: "Peta GIS Pesanan",
      icon: (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      ),
    },
  ];

  const handleTabSelect = (key) => {
    setActiveTab(key);
    setMobileNavOpen(false);
    if (key === "orders" || key === "overview" || key === "gis") fetchOrders();
    if (key === "reports" || key === "overview") fetchReport();
    if (key === "menus" || key === "overview") fetchMenus();
    if (key === "settings") fetchSettingsData();
  };

  return (
    <div className="min-h-screen bg-[#EFEFE9] px-4 py-5 text-neutral-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1360px]">
        {/* TOP HEADER (Identik gaya referensi: Logo + Greeting di kiri, Search Pill + Notif di kanan) */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-label="Buka menu navigasi"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-neutral-800 shadow-xs lg:hidden"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <img src={brandLogo} alt={SITE.name} className="h-12 w-auto object-contain" />
            <div>
              <h1 className="font-display text-2xl font-black leading-tight text-neutral-900 sm:text-[26px]">
                Halo, {admin.name.split(" ")[0]}!
              </h1>
              <p className="text-xs text-neutral-500 sm:text-sm">
                Pantau menu, pesanan masuk, dan omzet {SITE.name} secara langsung.
              </p>
            </div>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2.5 sm:flex-initial">
            {/* Search Pill */}
            <div className="relative flex w-full max-w-[280px] items-center rounded-full bg-white py-1.5 pl-4 pr-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeTab === "overview" && e.target.value.trim()) {
                    setActiveTab("orders");
                  }
                }}
                placeholder="Cari menu atau pesanan..."
                className="w-full bg-transparent text-xs text-neutral-800 placeholder:text-neutral-400 focus:outline-none sm:text-sm"
              />
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
            </div>

            {/* Tombol Notifikasi Pesanan */}
            <button
              type="button"
              onClick={() => handleTabSelect("orders")}
              aria-label="Lihat pesanan masuk"
              title="Pesanan Masuk"
              className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-700 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition hover:bg-neutral-900 hover:text-white"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {pendingCount > 0 && (
                <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-gofood ring-2 ring-white" />
              )}
            </button>

            {/* Tombol Lihat Website */}
            <Link
              to="/menu"
              aria-label="Lihat website toko"
              title="Lihat Website Toko"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-700 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition hover:bg-neutral-900 hover:text-white"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <path d="M15 3h6v6M10 14 21 3" />
              </svg>
            </Link>
          </div>
        </header>

        {/* BODY: FLOATING ICON RAIL (KIRI) + MAIN CONTENT */}
        <div className="flex items-start gap-5">
          {/* Slim Floating Vertical Pill Rail (Desktop) */}
          <aside className="sticky top-6 hidden flex-col items-center justify-between rounded-full bg-white px-2.5 py-3 shadow-[0_4px_20px_rgba(0,0,0,0.04)] lg:flex lg:min-h-[620px]">
            <nav aria-label="Navigasi admin" className="flex flex-col items-center gap-2.5">
              {railItems.map((item) => {
                const active = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleTabSelect(item.key)}
                    aria-label={item.label}
                    title={item.label}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                      active
                        ? "bg-neutral-900 text-white shadow-md"
                        : "text-neutral-500 hover:bg-[#EFEFE9] hover:text-neutral-900"
                    }`}
                  >
                    {item.icon}
                  </button>
                );
              })}
            </nav>

            <div className="flex flex-col items-center gap-2.5 pt-8">
              <button
                type="button"
                onClick={() => handleTabSelect("settings")}
                aria-label="Pengaturan toko dan akun"
                title="Pengaturan"
                className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
                  activeTab === "settings"
                    ? "bg-neutral-900 text-white shadow-md"
                    : "text-neutral-500 hover:bg-[#EFEFE9] hover:text-neutral-900"
                }`}
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar dari admin"
                title="Keluar"
                className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-500 transition hover:bg-red-50 hover:text-gofood"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
              </button>
              <img
                src={adminAvatar}
                alt={admin.name}
                className="mt-1 h-10 w-10 rounded-full object-cover ring-2 ring-[#EFEFE9]"
              />
            </div>
          </aside>

          {/* Mobile Drawer */}
          {mobileNavOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <div className="flex w-64 flex-col justify-between bg-white p-5 shadow-2xl">
                <div>
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
                    <img src={brandLogo} alt={SITE.name} className="h-11 w-auto object-contain" />
                    <button
                      type="button"
                      aria-label="Tutup menu"
                      onClick={() => setMobileNavOpen(false)}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100"
                    >
                      ✕
                    </button>
                  </div>
                  <nav className="mt-4 space-y-1.5">
                    {railItems.map((item) => {
                      const active = activeTab === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleTabSelect(item.key)}
                          className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold ${
                            active ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100"
                          }`}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </div>
                <div className="space-y-2 border-t border-neutral-100 pt-4">
                  <button
                    type="button"
                    onClick={() => handleTabSelect("settings")}
                    className="w-full rounded-xl bg-neutral-100 px-4 py-2.5 text-xs font-bold text-neutral-800"
                  >
                    Pengaturan
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full rounded-xl bg-red-50 px-4 py-2.5 text-xs font-bold text-gofood"
                  >
                    Keluar ({admin.username})
                  </button>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup latar menu"
                onClick={() => setMobileNavOpen(false)}
                className="flex-1 bg-black/35 backdrop-blur-xs"
              />
            </div>
          )}

          {/* MAIN WORKSPACE */}
          <main className="min-w-0 flex-1 space-y-5">
            {/* ==================== TAB 1: RINGKASAN (LAYOUT REFERENSI) ==================== */}
            {activeTab === "overview" && (
              <>
                {/* ROW 1: 4 KARTU KPI */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* KPI 1: Total Omzet + Mini Bar Chart */}
                  <div className="flex items-center justify-between rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div>
                      <p className="text-xs font-medium text-neutral-400">Total Omzet Lunas</p>
                      <p className="mt-1.5 font-display text-xl font-black text-neutral-900 sm:text-2xl">
                        {formatRupiah(report?.summary?.totalRevenue || 0)}
                      </p>
                    </div>
                    <div className="flex h-11 items-end gap-1.5" aria-hidden="true">
                      {miniBars.map((h, i) => (
                        <span
                          key={i}
                          style={{ height: `${h}%` }}
                          className={`w-1.5 rounded-full ${i === miniBars.length - 1 ? "bg-[#5A786B]" : "bg-[#D5DFDA]"}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* KPI 2: Transaksi Lunas + Sparkline */}
                  <div className="flex items-center justify-between rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EEF3F0] text-[#5A786B]">
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-neutral-400">Transaksi Lunas</p>
                        <p className="mt-1 font-display text-2xl font-black text-neutral-900">
                          {report?.summary?.paidOrders || 0}
                        </p>
                      </div>
                    </div>
                    <svg viewBox="0 0 60 28" className="h-7 w-14 text-[#5A786B]" fill="none" aria-hidden="true">
                      <path d="M2 24 C 16 24, 22 10, 34 12 C 44 14, 48 4, 58 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                    </svg>
                  </div>

                  {/* KPI 3: Omzet Hari Ini */}
                  <div className="flex items-center gap-3.5 rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F6F1E6] text-[#B0894B]">
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="2" y="6" width="20" height="14" rx="3" />
                        <path d="M16 13h2" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-neutral-400">Omzet Hari Ini</p>
                      <p className="mt-1 font-display text-xl font-black text-neutral-900 sm:text-2xl">
                        {formatRupiah(report?.summary?.todayRevenue || 0)}
                      </p>
                    </div>
                  </div>

                  {/* KPI 4: Featured Sage Card -> Pesanan Aktif */}
                  <button
                    type="button"
                    onClick={() => handleTabSelect("orders")}
                    className="flex items-center justify-between rounded-[24px] bg-gradient-to-br from-[#688578] to-[#4B665A] p-5 text-left text-white shadow-[0_6px_20px_rgba(75,102,90,0.22)] transition hover:-translate-y-0.5"
                  >
                    <div>
                      <p className="text-xs font-medium text-white/80">Pesanan Aktif</p>
                      <p className="mt-1 font-display text-2xl font-black">{pendingCount}</p>
                      <p className="mt-0.5 text-[11px] text-white/75">Perlu bayar / dikemas</p>
                    </div>
                    <svg viewBox="0 0 70 34" className="h-9 w-16 text-white/90" fill="none" aria-hidden="true">
                      <path d="M2 28 C 12 6, 22 6, 30 22 C 38 34, 48 8, 68 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>

                {/* ROW 2: GRAFIK PENDAPATAN (KIRI) + GAUGE TARGET (TENGAH) + PROFIL ADMIN (KANAN) */}
                <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr_0.85fr]">
                  {/* Kartu Pendapatan 7 Hari */}
                  <section className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <h2 className="font-display text-lg font-black text-neutral-900">
                          {reportPeriod === "daily"
                            ? "Pendapatan Harian"
                            : reportPeriod === "weekly"
                            ? "Pendapatan Mingguan"
                            : "Pendapatan Bulanan"}
                        </h2>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4F1] px-2.5 py-0.5 text-[11px] font-bold text-[#4B665A]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#5A786B]" />
                          {dbStatus.connected ? "Online" : "Offline"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-[#F3F3EE] p-1">
                        {[
                          { k: "daily", l: "Harian" },
                          { k: "weekly", l: "Mingguan" },
                          { k: "monthly", l: "Bulanan" },
                        ].map((p) => (
                          <button
                            key={p.k}
                            type="button"
                            onClick={() => setReportPeriod(p.k)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                              reportPeriod === p.k ? "bg-neutral-900 text-white" : "text-neutral-600"
                            }`}
                          >
                            {p.l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl bg-[#F8F8F6] p-3.5">
                        <p className="text-[11px] font-medium text-neutral-400">Rata-rata Pesanan</p>
                        <p className="mt-1 font-display text-lg font-black text-neutral-900">
                          {formatRupiah(report?.summary?.avgOrderValue || 0)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F8F8F6] p-3.5">
                        <p className="text-[11px] font-medium text-neutral-400">Siap Dikemas</p>
                        <p className="mt-1 font-display text-lg font-black text-[#4B665A]">
                          {report?.summary?.packedOrders || 0} pesanan
                        </p>
                      </div>
                    </div>

                    <RevenueAreaChart
                      data={
                        reportPeriod === "weekly"
                          ? report?.weeklyRevenue || []
                          : reportPeriod === "monthly"
                          ? report?.monthlyRevenue || []
                          : report?.dailyRevenue || []
                      }
                    />
                  </section>

                  {/* Kartu Tingkat Pembayaran Berhasil (Gauge Arc) */}
                  <section className="flex flex-col justify-between rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div>
                      <h2 className="font-display text-lg font-black text-neutral-900">
                        Rasio Pembayaran
                      </h2>
                      <p className="mt-1 text-xs text-neutral-400">Total omzet terverifikasi</p>
                      <p className="mt-1 font-display text-2xl font-black text-[#4B665A]">
                        {formatRupiah(report?.summary?.totalRevenue || 0)}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {report?.summary?.paidOrders || 0} dari {orders.length} total pesanan telah dibayar.
                      </p>
                    </div>
                    <SemiGauge percent={completionRate} />
                  </section>

                  {/* Kartu Profil Admin */}
                  <section className="flex flex-col items-center justify-between rounded-[26px] bg-white p-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex flex-col items-center">
                      <img
                        src={adminAvatar}
                        alt={admin.name}
                        className="h-16 w-16 rounded-full object-cover ring-4 ring-[#EFEFE9]"
                      />
                      <h2 className="mt-3 font-display text-lg font-black text-neutral-900">
                        {admin.name}
                      </h2>
                      <p className="text-xs text-neutral-400">@{admin.username}</p>
                      <span
                        className={`mt-2 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isOwner ? "bg-[#EEF4F1] text-[#4B665A]" : "bg-[#F3F3EE] text-neutral-600"
                        }`}
                      >
                        {isOwner ? "Admin Utama" : "Admin"}
                      </span>
                    </div>

                    <div className="mt-5 grid w-full grid-cols-3 gap-2 border-t border-neutral-100 pt-4">
                      <div>
                        <p className="text-[11px] text-neutral-400">Menu</p>
                        <p className="mt-0.5 font-display text-lg font-black text-neutral-900">
                          {menus.length}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-neutral-400">Stok</p>
                        <p className="mt-0.5 font-display text-lg font-black text-neutral-900">
                          {totalStock}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-neutral-400">Order</p>
                        <p className="mt-0.5 font-display text-lg font-black text-neutral-900">
                          {orders.length}
                        </p>
                      </div>
                    </div>
                  </section>
                </div>

                {/* ROW 3: MENU TERLARIS & AKSI CEPAT (KIRI) + PESANAN TERBARU (TENGAH) + KEAMANAN (KANAN) */}
                <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr_0.85fr]">
                  {/* Kartu Menu Terlaris & Aksi Cepat (pengganti kartu Credit Card yang tidak relevan) */}
                  <section className="flex flex-col justify-between rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="font-display text-lg font-black text-neutral-900">
                          Menu Terlaris & Stok Cepat
                        </h2>
                        <p className="mt-1 text-xs text-neutral-500">
                          Kelola daftar menu Pempek Adip atau unduh laporan transaksi CSV.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="rounded-xl bg-[#5A786B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#496358]"
                        >
                          + Tambah Menu
                        </button>
                        <button
                          type="button"
                          onClick={() => exportOrdersCsv(orders)}
                          disabled={orders.length === 0}
                          className="rounded-xl bg-[#EFEFE9] px-4 py-2 text-xs font-bold text-neutral-800 transition hover:bg-neutral-200 disabled:opacity-45"
                        >
                          Unduh CSV
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {(report?.topMenus?.length ? report.topMenus.slice(0, 4) : menus.slice(0, 4)).map(
                        (item) => {
                          const isTop = Boolean(item.menuName);
                          return (
                            <div
                              key={item.menuId || item.id}
                              className="flex items-center justify-between rounded-2xl bg-[#F8F8F6] px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-neutral-900">
                                  {isTop ? item.menuName : item.name}
                                </p>
                                <p className="text-[11px] text-neutral-500">
                                  {isTop ? `${item.totalQty} porsi terjual` : `Stok: ${item.stock}`}
                                </p>
                              </div>
                              <span className="shrink-0 text-xs font-black text-[#4B665A]">
                                {formatRupiah(isTop ? item.totalRevenue : item.price)}
                              </span>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </section>

                  {/* Kartu Pesanan Terbaru (pengganti Your Transfers) */}
                  <section className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-lg font-black text-neutral-900">
                        Pesanan Terbaru
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleTabSelect("orders")}
                        className="text-xs font-bold text-[#5A786B] hover:underline"
                      >
                        Semua
                      </button>
                    </div>

                    {orders.length === 0 ? (
                      <p className="mt-6 text-center text-xs text-neutral-400">
                        Belum ada pesanan masuk dari website.
                      </p>
                    ) : (
                      <ul className="mt-4 space-y-3">
                        {orders.slice(0, 3).map((ord) => {
                          const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.unpaid;
                          return (
                            <li
                              key={ord.id}
                              className="flex items-center justify-between gap-2 border-l-2 border-[#5A786B] pl-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-neutral-900">
                                  {ord.customerName}
                                </p>
                                <p className="text-[11px] text-neutral-400">
                                  {new Date(ord.createdAt).toLocaleTimeString("id-ID", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}{" "}
                                  · {formatRupiah(ord.total)}
                                </p>
                              </div>
                              <span className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.cls}`}>
                                {meta.label}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  {/* Kartu Keamanan Akun (sesuai kartu Keep you safe! di referensi) */}
                  <section className="flex flex-col items-center justify-between rounded-[26px] bg-white p-6 text-center shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3F0] text-[#4B665A]">
                      <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
                        <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
                        <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
                        <path d="M2 12a10 10 0 0 1 18-6" />
                        <path d="M2 16h.01" />
                        <path d="M21.8 16c.2-2 .131-5.354 0-6" />
                        <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
                        <path d="M8.65 22c.21-.66.45-1.32.57-2" />
                        <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
                      </svg>
                    </div>
                    <div className="my-3">
                      <h2 className="font-display text-base font-black text-neutral-900">
                        {isOwner ? "Keamanan & Toko" : "Profil Admin"}
                      </h2>
                      <p className="mt-1 text-xs text-neutral-400">
                        {isOwner
                          ? "Kelola toko, password, dan akun admin."
                          : "Perbarui nama tampilan akun Anda."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabSelect("settings")}
                      className="w-full rounded-xl bg-[#5A786B] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#496358]"
                    >
                      {isOwner ? "Buka Pengaturan" : "Ubah Nama Profil"}
                    </button>
                  </section>
                </div>
              </>
            )}

            {/* ==================== TAB 2: PESANAN MASUK ==================== */}
            {activeTab === "orders" && (
              <section className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                  <h2 className="font-display text-xl font-black text-neutral-900">
                    Pesanan Masuk ({filteredOrders.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { key: "all", label: "Semua" },
                      { key: "unpaid", label: "Belum Bayar" },
                      { key: "packed", label: "Dikemas" },
                      { key: "shipped", label: "Dikirim / Siap" },
                      { key: "completed", label: "Selesai" },
                      { key: "cancelled", label: "Dibatalkan" },
                    ].map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setOrderStatusFilter(f.key)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          orderStatusFilter === f.key
                            ? "bg-neutral-900 text-white"
                            : "bg-[#F3F3EE] text-neutral-600 hover:text-neutral-900"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Filter Hari / Minggu / Bulan / Rentang Tanggal */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F8F8F6] p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { key: "all", label: "Semua Waktu" },
                      { key: "today", label: "Hari Ini" },
                      { key: "yesterday", label: "Kemarin" },
                      { key: "week", label: "7 Hari Terakhir" },
                      { key: "month", label: "30 Hari Terakhir" },
                    ].map((d) => (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => {
                          setOrderDateRange(d.key);
                          setOrderDateFrom("");
                          setOrderDateTo("");
                          fetchOrders({ range: d.key, from: "", to: "" });
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          orderDateRange === d.key && !orderDateFrom && !orderDateTo
                            ? "bg-[#5A786B] text-white"
                            : "bg-white text-neutral-600 hover:text-neutral-900"
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label htmlFor="ord-from" className="font-semibold text-neutral-500">
                      Dari
                    </label>
                    <input
                      id="ord-from"
                      type="date"
                      value={orderDateFrom}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOrderDateFrom(val);
                        setOrderDateRange("all");
                        fetchOrders({ range: "all", from: val, to: orderDateTo });
                      }}
                      className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-800"
                    />
                    <label htmlFor="ord-to" className="font-semibold text-neutral-500">
                      Sampai
                    </label>
                    <input
                      id="ord-to"
                      type="date"
                      value={orderDateTo}
                      onChange={(e) => {
                        const val = e.target.value;
                        setOrderDateTo(val);
                        setOrderDateRange("all");
                        fetchOrders({ range: "all", from: orderDateFrom, to: val });
                      }}
                      className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-800"
                    />
                  </div>
                </div>

                {loadingOrders ? (
                  <div className="py-12 text-center text-sm text-neutral-400">Memuat pesanan...</div>
                ) : filteredOrders.length === 0 ? (
                  <div className="py-12 text-center text-sm text-neutral-400">
                    Belum ada pesanan yang cocok dengan filter.
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {filteredOrders.map((ord) => {
                      const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.unpaid;
                      return (
                        <article key={ord.id} className="rounded-2xl bg-[#F8F8F6] p-4 sm:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-black text-neutral-900">{ord.id}</span>
                                <span className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${meta.cls}`}>
                                  {meta.label}
                                </span>
                                <span className="text-xs text-neutral-400">
                                  {new Date(ord.createdAt).toLocaleString("id-ID", {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  })}
                                </span>
                              </div>
                              <p className="mt-2 text-sm font-bold text-neutral-900">
                                {ord.customerName} ({ord.customerPhone})
                              </p>
                              <p className="mt-0.5 text-xs text-neutral-600">
                                {ord.deliveryType === "delivery"
                                  ? `Kirim${ord.distanceKm ? ` (${ord.distanceKm} km)` : ""}: ${ord.address}`
                                  : "Ambil di Tempat (Gratis Ongkir)"}
                                {" | "}Bayar: {ord.paymentMethod}
                              </p>
                              {ord.notes && (
                                <p className="mt-1 text-xs italic text-neutral-500">Catatan: "{ord.notes}"</p>
                              )}
                            </div>

                            <div className="flex flex-col items-end gap-2">
                              <span className="font-display text-xl font-black text-neutral-900">
                                {formatRupiah(ord.total)}
                              </span>
                              <select
                                aria-label={`Ubah status pesanan ${ord.id}`}
                                value={ord.status}
                                disabled={ord.status === "cancelled"}
                                onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                                className="rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-bold text-neutral-800 disabled:opacity-50"
                              >
                                <option value="unpaid">Belum Bayar</option>
                                <option value="packed">Dikemas</option>
                                <option value="shipped">Dikirim / Siap Diambil</option>
                                <option value="completed">Selesai</option>
                                <option value="cancelled">Dibatalkan</option>
                              </select>
                            </div>
                          </div>

                          <ul className="mt-3 flex flex-wrap gap-2">
                            {ord.items.map((it) => (
                              <li
                                key={it.id}
                                className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-neutral-700"
                              >
                                {it.menuName} x{it.qty} ({formatRupiah(it.subtotal)})
                              </li>
                            ))}
                          </ul>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 3: KELOLA MENU (CRUD) ==================== */}
            {activeTab === "menus" && (
              <section className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="mr-2 font-display text-xl font-black text-neutral-900">
                      Daftar Menu ({filteredMenus.length})
                    </h2>
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setMenuCat(c)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          menuCat === c
                            ? "bg-neutral-900 text-white"
                            : "bg-[#F3F3EE] text-neutral-600 hover:text-neutral-900"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="rounded-full bg-[#5A786B] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#496358]"
                  >
                    + Tambah Menu
                  </button>
                </div>

                {loadingMenus ? (
                  <div className="py-12 text-center text-sm text-neutral-400">Memuat menu...</div>
                ) : filteredMenus.length === 0 ? (
                  <div className="py-12 text-center text-sm text-neutral-400">
                    Tidak ada menu yang cocok.
                  </div>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-neutral-100 text-xs uppercase tracking-wider text-neutral-400">
                        <tr>
                          <th className="py-3 pr-4">Menu</th>
                          <th className="px-4 py-3">Kategori</th>
                          <th className="px-4 py-3">Harga</th>
                          <th className="px-4 py-3">Stok</th>
                          <th className="py-3 pl-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredMenus.map((item) => {
                          const out = item.stock <= 0;
                          return (
                            <tr key={item.id} className="hover:bg-[#FAF9F6]">
                              <td className="py-3.5 pr-4">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={resolveMenuImage(item.imgKey)}
                                    alt={item.name}
                                    className={`h-11 w-11 shrink-0 rounded-xl object-cover ${
                                      out ? "grayscale opacity-55" : ""
                                    }`}
                                  />
                                  <div className="min-w-[160px]">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-bold text-neutral-900">{item.name}</span>
                                      {item.tag && (
                                        <span className="rounded bg-[#EEF3F0] px-2 py-0.5 text-[10px] font-bold text-[#4B665A]">
                                          {item.tag}
                                        </span>
                                      )}
                                    </div>
                                    <p className="line-clamp-1 max-w-sm text-xs text-neutral-400">
                                      {item.desc}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-neutral-500">
                                {item.cat}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-bold text-neutral-900">
                                {formatRupiah(item.price)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
                                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F3EE] p-1">
                                  <button
                                    type="button"
                                    onClick={() => handleQuickStock(item, -1)}
                                    disabled={item.stock <= 0}
                                    aria-label={`Kurangi stok ${item.name}`}
                                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-neutral-800 shadow-xs hover:bg-gofood hover:text-white disabled:opacity-35"
                                  >
                                    −
                                  </button>
                                  <span
                                    className={`min-w-[2.4rem] text-center text-xs font-extrabold ${
                                      out ? "text-gofood" : "text-neutral-900"
                                    }`}
                                  >
                                    {out ? "Habis" : item.stock}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleQuickStock(item, 1)}
                                    aria-label={`Tambah stok ${item.name}`}
                                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-neutral-800 shadow-xs hover:bg-[#5A786B] hover:text-white"
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              <td className="whitespace-nowrap py-3.5 pl-4 text-right">
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(item)}
                                    className="rounded-lg bg-[#F3F3EE] px-3 py-1.5 text-xs font-bold text-neutral-800 hover:bg-neutral-900 hover:text-white"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMenu(item)}
                                    className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-bold text-gofood hover:bg-gofood hover:text-white"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 4: LAPORAN HARIAN, MINGGUAN & BULANAN ==================== */}
            {activeTab === "reports" && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                  <div>
                    <h2 className="font-display text-xl font-black text-neutral-900">
                      Laporan Penjualan (Harian, Mingguan, Bulanan)
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Rekap pesanan lunas, menu terlaris, dan ekspor laporan CSV.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 rounded-full bg-[#EFEFE9] p-1">
                      {[
                        { k: "daily", l: "Harian" },
                        { k: "weekly", l: "Mingguan" },
                        { k: "monthly", l: "Bulanan" },
                      ].map((p) => (
                        <button
                          key={p.k}
                          type="button"
                          onClick={() => setReportPeriod(p.k)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                            reportPeriod === p.k ? "bg-neutral-900 text-white" : "text-neutral-600"
                          }`}
                        >
                          {p.l}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => exportOrdersCsv(orders)}
                      disabled={orders.length === 0}
                      className="rounded-full bg-[#5A786B] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#496358] disabled:opacity-40"
                    >
                      Unduh CSV
                    </button>
                  </div>
                </div>

                {report && (
                  <>
                    {/* 3 Kartu Ringkasan Harian, Mingguan, Bulanan */}
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div className="rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                        <p className="text-xs font-medium text-neutral-400">Omzet Hari Ini (Harian)</p>
                        <p className="mt-1.5 font-display text-2xl font-black text-neutral-900">
                          {formatRupiah(report.summary.todayRevenue)}
                        </p>
                      </div>
                      <div className="rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                        <p className="text-xs font-medium text-neutral-400">Omzet 7 Hari (Mingguan)</p>
                        <p className="mt-1.5 font-display text-2xl font-black text-[#4B665A]">
                          {formatRupiah(report.summary.weekRevenue)}
                        </p>
                      </div>
                      <div className="rounded-[24px] bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                        <p className="text-xs font-medium text-neutral-400">Omzet Bulan Ini (Bulanan)</p>
                        <p className="mt-1.5 font-display text-2xl font-black text-neutral-900">
                          {formatRupiah(report.summary.monthRevenue)}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-2">
                      <div className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                        <h3 className="font-display text-lg font-black text-neutral-900">
                          {reportPeriod === "daily"
                            ? "Grafik Pendapatan Harian (7 Hari Terakhir)"
                            : reportPeriod === "weekly"
                            ? "Grafik Pendapatan Mingguan (8 Minggu Terakhir)"
                            : "Grafik Pendapatan Bulanan (12 Bulan Terakhir)"}
                        </h3>
                        <RevenueAreaChart
                          data={
                            reportPeriod === "weekly"
                              ? report.weeklyRevenue || []
                              : reportPeriod === "monthly"
                              ? report.monthlyRevenue || []
                              : report.dailyRevenue || []
                          }
                        />
                      </div>

                      <div className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                        <h3 className="font-display text-lg font-black text-neutral-900">
                          Sebaran Status Pesanan
                        </h3>
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {[
                            { label: "Belum Bayar", count: report.summary.unpaidOrders },
                            { label: "Dikemas", count: report.summary.packedOrders },
                            { label: "Dikirim / Siap", count: report.summary.shippedOrders },
                            { label: "Selesai", count: report.summary.completedOrders },
                            { label: "Dibatalkan", count: report.summary.cancelledOrders },
                          ].map((st) => (
                            <div key={st.label} className="rounded-2xl bg-[#F8F8F6] p-4 text-center">
                              <p className="font-display text-2xl font-black text-neutral-900">{st.count}</p>
                              <p className="mt-0.5 text-xs text-neutral-500">{st.label}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </section>
            )}

            {/* ==================== TAB 5: PETA GIS SEBARAN PESANAN ==================== */}
            {activeTab === "gis" && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                  <div>
                    <h2 className="font-display text-xl font-black text-neutral-900">
                      Peta WebGIS Sebaran Pesanan & Zona Antar
                    </h2>
                    <p className="mt-0.5 text-xs text-neutral-500">
                      Pantau lokasi pengantaran pelanggan dan jangkauan radius dari toko Karang Melati, OKU Timur.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={fetchOrders}
                    className="rounded-full bg-[#EFEFE9] px-4 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-200"
                  >
                    Segarkan Peta
                  </button>
                </div>

                <AdminOrdersMap orders={orders} />
              </section>
            )}

            {/* ==================== TAB 6: PENGATURAN (RBAC: ADMIN UTAMA VS ADMIN) ==================== */}
            {activeTab === "settings" && (
              <section className="space-y-5">
                <div className="rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                  <h2 className="font-display text-xl font-black text-neutral-900">
                    {isOwner ? "Pengaturan Toko, Keamanan & Akun Admin" : "Pengaturan Profil"}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {isOwner
                      ? "Kelola informasi toko, tarif ongkir, profil admin, password, serta tambah, edit, atau hapus akun admin."
                      : "Ubah nama tampilan akun admin Anda."}
                  </p>
                </div>

                {isOwner ? (
                  <div className="grid gap-5 lg:grid-cols-2">
                    {/* 1. Pengaturan Toko & Tarif Ongkir (Khusus Admin Utama) */}
                    <form
                      onSubmit={handleSaveStoreSettings}
                      className="space-y-4 rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
                    >
                      <h3 className="font-display text-lg font-black text-neutral-900">
                        Informasi Toko & Tarif Ongkir
                      </h3>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor="st-name" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                            Nama Toko
                          </label>
                          <input
                            id="st-name"
                            type="text"
                            value={storeSettings.store_name}
                            onChange={(e) => setStoreSettings({ ...storeSettings, store_name: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="st-wa" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                            No. WhatsApp (628...)
                          </label>
                          <input
                            id="st-wa"
                            type="text"
                            value={storeSettings.store_whatsapp}
                            onChange={(e) => setStoreSettings({ ...storeSettings, store_whatsapp: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="st-addr" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                          Alamat Lengkap Toko
                        </label>
                        <textarea
                          id="st-addr"
                          rows="2"
                          value={storeSettings.store_address}
                          onChange={(e) => setStoreSettings({ ...storeSettings, store_address: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                        />
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div>
                          <label htmlFor="st-base-fee" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                            Ongkir Dasar (Rp)
                          </label>
                          <input
                            id="st-base-fee"
                            type="number"
                            value={storeSettings.shipping_base_fee}
                            onChange={(e) => setStoreSettings({ ...storeSettings, shipping_base_fee: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="st-base-km" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                            Jarak Dasar (km)
                          </label>
                          <input
                            id="st-base-km"
                            type="number"
                            value={storeSettings.shipping_base_km}
                            onChange={(e) => setStoreSettings({ ...storeSettings, shipping_base_km: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div>
                          <label htmlFor="st-per-km" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                            Tarif / km (Rp)
                          </label>
                          <input
                            id="st-per-km"
                            type="number"
                            value={storeSettings.shipping_per_km}
                            onChange={(e) => setStoreSettings({ ...storeSettings, shipping_per_km: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="rounded-full bg-[#5A786B] px-6 py-2.5 text-xs font-bold text-white transition hover:bg-[#496358] disabled:opacity-50"
                      >
                        {savingSettings ? "Menyimpan..." : "Simpan Pengaturan Toko"}
                      </button>
                    </form>

                    {/* 2. Profil Admin Utama & Kelola Akun Admin */}
                    <div className="space-y-5">
                      <form
                        onSubmit={handleSaveProfile}
                        className="space-y-4 rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
                      >
                        <h3 className="font-display text-lg font-black text-neutral-900">
                          Profil Admin Aktif
                        </h3>
                        <div>
                          <label htmlFor="prof-name" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                            Nama Tampilan
                          </label>
                          <input
                            id="prof-name"
                            type="text"
                            required
                            minLength={3}
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={savingProfile}
                            className="rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#5A786B] disabled:opacity-50"
                          >
                            {savingProfile ? "Menyimpan..." : "Simpan Profil"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPassError("");
                              setPassModalOpen(true);
                            }}
                            className="rounded-full bg-[#EFEFE9] px-5 py-2.5 text-xs font-bold text-neutral-800 hover:bg-neutral-200"
                          >
                            Ganti Password
                          </button>
                        </div>
                      </form>

                      {/* 3. Kelola, Tambah, Edit & Hapus Akun Admin (Khusus Admin Utama) */}
                      <div className="space-y-4 rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
                        <h3 className="font-display text-lg font-black text-neutral-900">
                          Akun Admin Terdaftar ({adminList.length})
                        </h3>
                        <ul className="divide-y divide-neutral-100 text-xs">
                          {adminList.map((a) => (
                            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-neutral-900">{a.name}</span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                      a.role === "owner"
                                        ? "bg-[#EEF4F1] text-[#4B665A]"
                                        : "bg-[#F3F3EE] text-neutral-600"
                                    }`}
                                  >
                                    {a.role === "owner" ? "Admin Utama" : "Admin"}
                                  </span>
                                </div>
                                <span className="font-mono text-[11px] text-neutral-500">@{a.username}</span>
                              </div>
                              {a.role !== "owner" && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingAdmin({
                                        id: a.id,
                                        name: a.name,
                                        username: a.username,
                                        password: "",
                                      })
                                    }
                                    className="rounded-lg bg-[#F3F3EE] px-2.5 py-1 text-[11px] font-bold text-neutral-800 hover:bg-neutral-900 hover:text-white"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAdmin(a)}
                                    className="rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-gofood hover:bg-gofood hover:text-white"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>

                        <form onSubmit={handleCreateAdminFromSettings} className="space-y-2.5 border-t border-neutral-100 pt-4">
                          <p className="text-xs font-bold text-neutral-700">Tambah Admin Baru</p>
                          <div className="grid gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              required
                              placeholder="Nama lengkap"
                              value={newAdminForm.name}
                              onChange={(e) => setNewAdminForm({ ...newAdminForm, name: e.target.value })}
                              className="rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3 py-2 text-xs"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Username"
                              value={newAdminForm.username}
                              onChange={(e) => setNewAdminForm({ ...newAdminForm, username: e.target.value })}
                              className="rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3 py-2 text-xs"
                            />
                            <input
                              type="password"
                              required
                              minLength={6}
                              placeholder="Password (min 6)"
                              value={newAdminForm.password}
                              onChange={(e) => setNewAdminForm({ ...newAdminForm, password: e.target.value })}
                              className="rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3 py-2 text-xs"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={creatingAdmin}
                            className="rounded-full bg-[#5A786B] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#496358] disabled:opacity-50"
                          >
                            {creatingAdmin ? "Menambahkan..." : "+ Tambah Admin"}
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Tampilan Pengaturan untuk Admin Non-Utama: hanya ganti nama profil */
                  <form
                    onSubmit={handleSaveProfile}
                    className="max-w-xl space-y-4 rounded-[26px] bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
                  >
                    <h3 className="font-display text-lg font-black text-neutral-900">
                      Profil Admin Aktif
                    </h3>
                    <div>
                      <label htmlFor="prof-username" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Username
                      </label>
                      <input
                        id="prof-username"
                        type="text"
                        disabled
                        value={`@${admin.username}`}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-100 px-3.5 py-2.5 text-sm text-neutral-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                        Nama Tampilan
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        minLength={3}
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#5A786B] disabled:opacity-50"
                    >
                      {savingProfile ? "Menyimpan..." : "Simpan Nama Profil"}
                    </button>
                  </form>
                )}
              </section>
            )}
          </main>
        </div>
      </div>

      {/* Modal Tambah / Edit Menu */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 text-neutral-900 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between">
              <h2 id="menu-modal-title" className="font-display text-2xl font-black">
                {form.id ? "Edit Menu" : "Tambah Menu Baru"}
              </h2>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-900 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveMenu} className="mt-5 space-y-4">
              <div>
                <label htmlFor="m-name" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Nama Menu
                </label>
                <input
                  id="m-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Nama menu pempek"
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="m-cat" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Kategori
                  </label>
                  <select
                    id="m-cat"
                    value={form.cat}
                    onChange={(e) => setForm({ ...form, cat: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                  >
                    {CATEGORIES.filter((c) => c !== "Semua").map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="m-tag" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Label (Opsional)
                  </label>
                  <input
                    id="m-tag"
                    type="text"
                    value={form.tag}
                    onChange={(e) => setForm({ ...form, tag: e.target.value })}
                    placeholder="Favorit, Hemat, Baru"
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="m-price" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Harga (Rp)
                  </label>
                  <input
                    id="m-price"
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                  />
                </div>

                <div>
                  <label htmlFor="m-stock" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Stok
                  </label>
                  <input
                    id="m-stock"
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="m-img" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Foto Produk (Upload, Preset, atau URL)
                </label>

                <div className="mt-2 flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-[#F8F8F6] p-3">
                  <img
                    src={resolveMenuImage(form.imgKey)}
                    alt="Preview foto menu"
                    className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-neutral-200"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="m-file-upload"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-[#5A786B]"
                      >
                        {uploadingPhoto ? "Mengunggah..." : "Upload Foto dari Perangkat"}
                      </label>
                      <input
                        id="m-file-upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingPhoto}
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <span className="text-[11px] text-neutral-400">PNG/JPG/WebP maks. 5 MB</span>
                    </div>
                    <input
                      id="m-img"
                      type="text"
                      value={form.imgKey}
                      onChange={(e) => setForm({ ...form, imgKey: e.target.value })}
                      placeholder="Atau ketik preset (hero, lenjer, tekwan) / URL https://..."
                      className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {IMAGE_PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setForm({ ...form, imgKey: p.key })}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        form.imgKey === p.key
                          ? "bg-neutral-900 text-white"
                          : "bg-[#F3F3EE] text-neutral-600"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="m-desc" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Deskripsi
                </label>
                <textarea
                  id="m-desc"
                  rows="3"
                  required
                  value={form.desc}
                  onChange={(e) => setForm({ ...form, desc: e.target.value })}
                  placeholder="Jelaskan rasa, isian, dan penyajian menu ini..."
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-3.5 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full px-5 py-2.5 text-sm font-bold text-neutral-500 hover:bg-neutral-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[#5A786B] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#496358] disabled:opacity-50"
                >
                  {saving ? "Menyimpan..." : form.id ? "Simpan Perubahan" : "Tambah Menu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Ganti Password (Khusus Admin Utama) */}
      {isOwner && passModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pass-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 text-neutral-900 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between">
              <h2 id="pass-modal-title" className="font-display text-2xl font-black">
                Ganti Password Admin
              </h2>
              <button
                type="button"
                aria-label="Tutup modal password"
                onClick={() => setPassModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-900 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
              <div>
                <label htmlFor="old-pass" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Password Lama
                </label>
                <input
                  id="old-pass"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-4 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="new-pass" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Password Baru (min. 6 karakter)
                </label>
                <input
                  id="new-pass"
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-4 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                />
              </div>

              {passError && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700">
                  {passError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPassModalOpen(false)}
                  className="rounded-full px-5 py-2.5 text-sm font-bold text-neutral-500 hover:bg-neutral-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPass}
                  className="rounded-full bg-[#5A786B] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#496358] disabled:opacity-50"
                >
                  {savingPass ? "Menyimpan..." : "Simpan Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Akun Admin (Khusus Admin Utama) */}
      {isOwner && editingAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-admin-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 text-neutral-900 shadow-2xl sm:p-7">
            <div className="flex items-center justify-between">
              <h2 id="edit-admin-modal-title" className="font-display text-2xl font-black">
                Edit Akun Admin
              </h2>
              <button
                type="button"
                aria-label="Tutup modal edit admin"
                onClick={() => setEditingAdmin(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-900 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateAdmin} className="mt-5 space-y-4">
              <div>
                <label htmlFor="ea-user" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Username
                </label>
                <input
                  id="ea-user"
                  type="text"
                  disabled
                  value={`@${editingAdmin.username}`}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-100 px-4 py-2.5 text-sm text-neutral-500"
                />
              </div>
              <div>
                <label htmlFor="ea-name" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Nama Lengkap
                </label>
                <input
                  id="ea-name"
                  type="text"
                  required
                  minLength={3}
                  value={editingAdmin.name}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, name: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-4 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="ea-pass" className="block text-xs font-bold uppercase tracking-wider text-neutral-500">
                  Password Baru (Opsional)
                </label>
                <input
                  id="ea-pass"
                  type="password"
                  minLength={6}
                  placeholder="Kosongkan jika tidak ingin mengubah password"
                  value={editingAdmin.password}
                  onChange={(e) => setEditingAdmin({ ...editingAdmin, password: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-[#F8F8F6] px-4 py-2.5 text-sm focus:border-[#5A786B] focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAdmin(null)}
                  className="rounded-full px-5 py-2.5 text-sm font-bold text-neutral-500 hover:bg-neutral-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEditAdmin}
                  className="rounded-full bg-[#5A786B] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#496358] disabled:opacity-50"
                >
                  {savingEditAdmin ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-full px-5 py-3 text-xs font-bold text-white shadow-xl ${
            toast.type === "error" ? "bg-gofood" : "bg-neutral-900"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
