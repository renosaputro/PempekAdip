-- Schema Database MySQL untuk Pempek Adip
-- Bisa di-import manual ke phpMyAdmin / MySQL Workbench,
-- atau otomatis dibuat saat menjalankan server Express (npm run server).

CREATE DATABASE IF NOT EXISTS pempek_adip
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE pempek_adip;

CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(100) NOT NULL DEFAULT 'Admin Pempek Adip',
  role ENUM('owner', 'staff') NOT NULL DEFAULT 'staff',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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
);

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
);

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
);

CREATE TABLE IF NOT EXISTS store_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
