const BLOCKED_NAMES = new Set([
  "test",
  "testing",
  "tes",
  "asdf",
  "asdfg",
  "qwer",
  "qwerty",
  "zxcv",
  "abc",
  "abcd",
  "xyz",
  "admin",
  "user",
  "guest",
  "anonim",
  "anonymous",
  "nama",
  "pembeli",
  "customer",
  "kosong",
  "bebas",
  "none",
  "null",
]);

const VALID_ID_MOBILE_PREFIX =
  /^08(?:1[1-9]|2[1-3]|3[1-8]|5[1-9]|7[78]|8[1-9]|9[5-9])/;

const FAKE_PHONE_PATTERNS = [
  /^08(\d)\1{7,}$/, // misal 08111111111
  /^0812345678/, // berurutan 0812345678...
  /^0898765432/, // berurutan terbalik
  /(\d)\1{6,}/, // 7 digit sama berturut-turut
];

/**
 * Validasi nama pembeli: harus benar-benar nama manusia (huruf, spasi, titik/apostrof/strip),
 * tanpa angka, tanpa simbol acak, dan bukan kata dummy.
 */
export function validateCustomerName(rawName) {
  const cleaned = String(rawName || "")
    .trim()
    .replace(/\s+/g, " ");

  if (!cleaned) {
    return { valid: false, error: "Nama lengkap wajib diisi." };
  }
  if (cleaned.length < 3) {
    return { valid: false, error: "Nama lengkap minimal 3 huruf." };
  }
  if (cleaned.length > 80) {
    return { valid: false, error: "Nama lengkap maksimal 80 karakter." };
  }
  if (/\d/.test(cleaned)) {
    return { valid: false, error: "Nama tidak boleh mengandung angka." };
  }
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+$/.test(cleaned)) {
    return {
      valid: false,
      error: "Nama hanya boleh berisi huruf, spasi, titik, apostrof, atau tanda hubung.",
    };
  }
  const lettersOnly = cleaned.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
  if (lettersOnly.length < 3) {
    return { valid: false, error: "Masukkan nama asli (minimal 3 huruf)." };
  }
  if (/(.)\1{3,}/i.test(lettersOnly)) {
    return { valid: false, error: "Nama tidak valid (terlalu banyak huruf berulang)." };
  }
  const lowerWords = cleaned.toLowerCase().split(" ");
  if (BLOCKED_NAMES.has(cleaned.toLowerCase()) || lowerWords.every((w) => BLOCKED_NAMES.has(w))) {
    return { valid: false, error: "Mohon gunakan nama asli kamu, bukan nama percobaan." };
  }

  return { valid: true, value: cleaned };
}

/**
 * Validasi nomor HP / WhatsApp Indonesia aktif:
 * - Hanya angka (boleh diawali +62, 62, atau 08)
 * - Prefix operator seluler Indonesia yang sah
 * - Panjang 10 - 13 digit (format 08...)
 * - Menolak pola angka palsu / berulang
 */
export function validateIndonesianPhone(rawPhone) {
  const raw = String(rawPhone || "").trim();
  if (!raw) {
    return { valid: false, error: "Nomor HP / WhatsApp aktif wajib diisi." };
  }
  if (/[A-Za-z]/.test(raw)) {
    return { valid: false, error: "Nomor telepon hanya boleh berisi angka." };
  }

  const stripped = raw.replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(stripped)) {
    return { valid: false, error: "Nomor telepon hanya boleh berisi angka (boleh diawali +62 atau 08)." };
  }

  let normalized = stripped;
  if (normalized.startsWith("+62")) {
    normalized = "0" + normalized.slice(3);
  } else if (normalized.startsWith("62")) {
    normalized = "0" + normalized.slice(2);
  }

  if (!normalized.startsWith("08")) {
    return { valid: false, error: "Gunakan nomor HP/WhatsApp Indonesia yang diawali 08 atau +628." };
  }
  if (normalized.length < 10 || normalized.length > 13) {
    return { valid: false, error: "Panjang nomor HP harus 10 sampai 13 digit." };
  }
  if (!VALID_ID_MOBILE_PREFIX.test(normalized)) {
    return { valid: false, error: "Prefix operator seluler Indonesia tidak dikenali. Periksa kembali nomormu." };
  }
  if (FAKE_PHONE_PATTERNS.some((re) => re.test(normalized))) {
    return { valid: false, error: "Nomor telepon terlihat tidak valid. Masukkan nomor aktif yang dapat dihubungi." };
  }

  return {
    valid: true,
    normalized,
    international: "62" + normalized.slice(1),
  };
}
