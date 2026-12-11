import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();

const DB_SSL_ENABLED = process.env.DB_SSL === "true";

const DB_CONFIG = {
  host: process.env.DB_HOST || process.env.MYSQLHOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || process.env.MYSQLPORT || 3306),
  user: process.env.DB_USER || process.env.MYSQLUSER || "root",
  password: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? "",
  database: process.env.DB_NAME || process.env.MYSQLDATABASE || "pempek_adip",
  ...(DB_SSL_ENABLED ? { ssl: { rejectUnauthorized: false } } : {}),
};

const INITIAL_MENUS = [
  {
    id: "kapal-selam-besar",
    name: "Kapal Selam Besar",
    description: "Pempek isi telur ayam utuh, kenyal dan gurih, disiram cuko pedas manis.",
    price: 22000,
    stock: 30,
    category: "Pempek",
    img_key: "hero",
    pos: "50% 50%",
    tag: "Favorit",
  },
  {
    id: "lenjer",
    name: "Pempek Lenjer",
    description: "Pempek panjang klasik dari ikan tenggiri pilihan, digoreng garing di luar.",
    price: 13000,
    stock: 40,
    category: "Pempek",
    img_key: "lenjer",
    pos: "30% 50%",
    tag: null,
  },
  {
    id: "adaan",
    name: "Pempek Adaan",
    description: "Bulat mungil bertabur bawang goreng, renyah dan harum.",
    price: 10000,
    stock: 50,
    category: "Pempek",
    img_key: "lenjer",
    pos: "80% 40%",
    tag: null,
  },
  {
    id: "kapal-selam-kecil",
    name: "Kapal Selam Kecil",
    description: "Versi mini isi telur puyuh-ayam, pas untuk camilan sendiri.",
    price: 15000,
    stock: 35,
    category: "Pempek",
    img_key: "hero",
    pos: "20% 60%",
    tag: null,
  },
  {
    id: "kulit",
    name: "Pempek Kulit",
    description: "Dibuat dari kulit ikan, bertekstur chewy dengan rasa gurih khas.",
    price: 12000,
    stock: 25,
    category: "Pempek",
    img_key: "lenjer",
    pos: "55% 70%",
    tag: "Unik",
  },
  {
    id: "pistel",
    name: "Pistel",
    description: "Pempek isi pepaya muda tumis berbumbu, manis gurih dan segar.",
    price: 14000,
    stock: 20,
    category: "Pempek",
    img_key: "hero",
    pos: "70% 30%",
    tag: null,
  },
  {
    id: "lenggang",
    name: "Lenggang",
    description: "Telur dadar campur pempek, dipanggang dan disajikan dengan cuko.",
    price: 20000,
    stock: 20,
    category: "Pempek",
    img_key: "hero",
    pos: "40% 40%",
    tag: null,
  },
  {
    id: "tekwan",
    name: "Tekwan",
    description: "Kuah udang gurih dengan bakso ikan, jamur, soun, dan bengkoang.",
    price: 25000,
    stock: 25,
    category: "Kuah & Lainnya",
    img_key: "tekwan",
    pos: "50% 50%",
    tag: "Hangat",
  },
  {
    id: "model",
    name: "Model",
    description: "Pempek isi tahu dan bakso ikan dalam kuah cuko encer yang segar.",
    price: 25000,
    stock: 20,
    category: "Kuah & Lainnya",
    img_key: "tekwan",
    pos: "30% 60%",
    tag: null,
  },
  {
    id: "cuko",
    name: "Cuko Tambahan",
    description: "Cuko racikan sendiri dari gula aren, cabai, dan bawang putih.",
    price: 5000,
    stock: 60,
    category: "Kuah & Lainnya",
    img_key: "hero",
    pos: "5% 45%",
    tag: null,
  },
  {
    id: "paket-berdua",
    name: "Paket Berdua",
    description: "2 Kapal Selam, 2 Lenjer, 2 Adaan, dan cuko ekstra untuk berdua.",
    price: 75000,
    stock: 15,
    category: "Paket",
    img_key: "lenjer",
    pos: "50% 50%",
    tag: "Hemat",
  },
  {
    id: "paket-keluarga",
    name: "Paket Keluarga",
    description: "4 Kapal Selam, 4 Lenjer, 4 Adaan, 2 Pistel, dan cuko untuk 4–5 orang.",
    price: 145000,
    stock: 10,
    category: "Paket",
    img_key: "hero",
    pos: "60% 50%",
    tag: "Best Seller",
  },
];

let pool = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...DB_CONFIG,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

/**
 * Inisialisasi otomatis database MySQL, tabel admins & menus, serta seed awal jika masih kosong.
 */
export async function initDatabase() {
  try {
    const { database: _dbName, ...serverOnlyConfig } = DB_CONFIG;
    const bootstrapConn = await mysql.createConnection(serverOnlyConfig);
    try {
      await bootstrapConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } finally {
      await bootstrapConn.end();
    }
  } catch {
    // Abaikan jika managed Cloud MySQL (Railway/Aiven/TiDB) sudah membuat database sebelumnya
  }

  const db = getPool();

  await db.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id INT AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(50) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(100) NOT NULL DEFAULT 'Admin Pempek Adip',
      role ENUM('owner', 'staff') NOT NULL DEFAULT 'staff',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Migrasi aman: pastikan kolom role ada pada tabel admins yang sudah dibuat sebelumnya
  const [roleCol] = await db.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'admins' AND COLUMN_NAME = 'role'`,
    [DB_CONFIG.database]
  );
  if (roleCol.length === 0) {
    await db.query("ALTER TABLE admins ADD COLUMN role ENUM('owner', 'staff') NOT NULL DEFAULT 'staff' AFTER name");
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS menus (
      id VARCHAR(100) PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      description TEXT NOT NULL,
      price INT NOT NULL DEFAULT 0,
      stock INT NOT NULL DEFAULT 25,
      category VARCHAR(60) NOT NULL DEFAULT 'Pempek',
      img_key VARCHAR(500) NOT NULL DEFAULT 'hero',
      pos VARCHAR(30) NOT NULL DEFAULT '50% 50%',
      tag VARCHAR(50) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id VARCHAR(40) PRIMARY KEY,
      customer_session VARCHAR(100) NOT NULL,
      customer_name VARCHAR(120) NOT NULL,
      customer_phone VARCHAR(40) NOT NULL,
      delivery_type ENUM('pickup', 'delivery') NOT NULL DEFAULT 'pickup',
      address TEXT DEFAULT NULL,
      notes TEXT DEFAULT NULL,
      payment_method VARCHAR(60) NOT NULL DEFAULT 'QRIS',
      subtotal INT NOT NULL DEFAULT 0,
      distance_km DECIMAL(6,2) DEFAULT NULL,
      dest_lat DECIMAL(9,6) DEFAULT NULL,
      dest_lng DECIMAL(9,6) DEFAULT NULL,
      shipping_fee INT NOT NULL DEFAULT 0,
      total INT NOT NULL DEFAULT 0,
      status ENUM('unpaid', 'packed', 'shipped', 'completed', 'cancelled') NOT NULL DEFAULT 'unpaid',
      snap_token VARCHAR(255) DEFAULT NULL,
      payment_url VARCHAR(500) DEFAULT NULL,
      payment_ref VARCHAR(120) DEFAULT NULL,
      expires_at DATETIME NOT NULL,
      paid_at DATETIME DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_orders_session (customer_session),
      INDEX idx_orders_status_expires (status, expires_at)
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      order_id VARCHAR(40) NOT NULL,
      menu_id VARCHAR(100) NOT NULL,
      menu_name VARCHAR(120) NOT NULL,
      img_key VARCHAR(500) NOT NULL DEFAULT 'hero',
      price INT NOT NULL,
      qty INT NOT NULL,
      subtotal INT NOT NULL,
      CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS store_settings (
      setting_key VARCHAR(80) PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  // Pastikan kolom tambahan ada jika tabel orders sudah dibuat sebelumnya
  const extraCols = [
    { name: "distance_km", def: "DECIMAL(6,2) DEFAULT NULL AFTER subtotal" },
    { name: "dest_lat", def: "DECIMAL(9,6) DEFAULT NULL AFTER distance_km" },
    { name: "dest_lng", def: "DECIMAL(9,6) DEFAULT NULL AFTER dest_lat" },
    { name: "snap_token", def: "VARCHAR(255) DEFAULT NULL AFTER status" },
    { name: "payment_url", def: "VARCHAR(500) DEFAULT NULL AFTER snap_token" },
    { name: "payment_ref", def: "VARCHAR(120) DEFAULT NULL AFTER payment_url" },
  ];
  for (const col of extraCols) {
    const [exists] = await db.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'orders' AND COLUMN_NAME = ?`,
      [DB_CONFIG.database, col.name]
    );
    if (exists.length === 0) {
      await db.query(`ALTER TABLE orders ADD COLUMN ${col.name} ${col.def}`);
    }
  }

  // Seed admin utama default jika tabel admins masih kosong
  const defaultUser = process.env.ADMIN_USERNAME || "admin";
  const [adminRows] = await db.query("SELECT COUNT(*) AS total FROM admins");
  if (adminRows[0].total === 0) {
    const defaultPass = process.env.ADMIN_PASSWORD || "adip123";
    const hash = await bcrypt.hash(defaultPass, 10);
    await db.query(
      "INSERT INTO admins (username, password_hash, name, role) VALUES (?, ?, ?, 'owner')",
      [defaultUser, hash, "Admin Utama Pempek Adip"]
    );
    console.log(`[DB] Seeded primary owner admin -> username: "${defaultUser}"`);
  } else {
    // Pastikan admin utama (defaultUser atau id terkecil) selalu ber-role 'owner'
    const [owners] = await db.query("SELECT id FROM admins WHERE role = 'owner' LIMIT 1");
    if (owners.length === 0) {
      await db.query("UPDATE admins SET role = 'owner' WHERE username = ?", [defaultUser]);
      const [stillNoOwner] = await db.query("SELECT id FROM admins WHERE role = 'owner' LIMIT 1");
      if (stillNoOwner.length === 0) {
        await db.query("UPDATE admins SET role = 'owner' ORDER BY id ASC LIMIT 1");
      }
    }
  }

  // Seed 12 menu awal Pempek Adip jika tabel menus masih kosong
  const [menuRows] = await db.query("SELECT COUNT(*) AS total FROM menus");
  if (menuRows[0].total === 0) {
    for (const m of INITIAL_MENUS) {
      await db.query(
        `INSERT INTO menus (id, name, description, price, stock, category, img_key, pos, tag)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [m.id, m.name, m.description, m.price, m.stock, m.category, m.img_key, m.pos, m.tag]
      );
    }
    console.log(`[DB] Seeded ${INITIAL_MENUS.length} initial Pempek Adip menus.`);
  }

  // Seed pengaturan toko default jika store_settings masih kosong
  const defaultSettings = {
    store_name: "Pempek Adip",
    store_address: "Karang Melati, Kec. Semendawai Tim., Kabupaten Ogan Komering Ulu Timur, Sumatera Selatan 32185",
    store_whatsapp: "6285874106998",
    store_phone: "0858-7410-6998",
    store_instagram: "@pempekadip",
    shipping_base_fee: "5000",
    shipping_base_km: "2",
    shipping_per_km: "2500",
    payment_window_minutes: "15",
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    await db.query(
      "INSERT IGNORE INTO store_settings (setting_key, setting_value) VALUES (?, ?)",
      [k, v]
    );
  }

  console.log(`[DB] Connected to MySQL database "${DB_CONFIG.database}" at ${DB_CONFIG.host}:${DB_CONFIG.port}`);
}
