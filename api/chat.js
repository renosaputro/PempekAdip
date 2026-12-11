// Urutan model tercepat untuk respons instan chatbot
const GEMINI_MODELS = [
  { id: "gemini-3.8-flash", disableThinking: true },
  { id: "gemini-3.5-flash-lite", disableThinking: false },
  { id: "gemini-3.6-flash", disableThinking: false },
];

const DEFAULT_MENU_TEXT = `- Kapal Selam Besar (Pempek, Favorit): Rp 22.000, pempek isi telur ayam utuh, kenyal dan gurih, disiram cuko pedas manis.
- Pempek Lenjer (Pempek): Rp 13.000, pempek panjang klasik dari ikan tenggiri pilihan, digoreng garing di luar.
- Pempek Adaan (Pempek): Rp 10.000, bulat mungil bertabur bawang goreng, renyah dan harum.
- Kapal Selam Kecil (Pempek): Rp 15.000, versi mini isi telur puyuh-ayam, pas untuk camilan sendiri.
- Pempek Kulit (Pempek, Unik): Rp 12.000, dibuat dari kulit ikan, bertekstur kenyal dengan rasa gurih khas.
- Pistel (Pempek): Rp 14.000, pempek isi pepaya muda tumis berbumbu, manis gurih dan segar.
- Lenggang (Pempek): Rp 20.000, telur dadar campur pempek, dipanggang dan disajikan dengan cuko.
- Tekwan (Kuah & Lainnya, Hangat): Rp 25.000, kuah udang gurih dengan bakso ikan, jamur, soun, dan bengkoang.
- Model (Kuah & Lainnya): Rp 25.000, pempek isi tahu dan bakso ikan dalam kuah cuko encer yang segar.
- Cuko Tambahan (Kuah & Lainnya): Rp 5.000, cuko racikan sendiri dari gula aren, cabai, dan bawang putih.
- Paket Berdua (Paket, Hemat): Rp 75.000, 2 Kapal Selam, 2 Lenjer, 2 Adaan, dan cuko ekstra untuk berdua.
- Paket Keluarga (Paket, Best Seller): Rp 145.000, 4 Kapal Selam, 4 Lenjer, 4 Adaan, 2 Pistel, dan cuko untuk 4 sampai 5 orang.`;

function formatRupiahServer(n) {
  return "Rp " + Number(n || 0).toLocaleString("id-ID");
}

function buildSystemInstruction(menus) {
  let menuText = DEFAULT_MENU_TEXT;

  if (Array.isArray(menus) && menus.length > 0) {
    menuText = menus
      .map((m) => {
        const stockLabel = Number(m.stock) > 0 ? `Tersedia (stok: ${m.stock})` : "HABIS (stok: 0)";
        const tagLabel = m.tag ? `, ${m.tag}` : "";
        return `- ${m.name} (${m.cat}${tagLabel}): ${formatRupiahServer(m.price)} | Status: ${stockLabel}, ${m.desc}`;
      })
      .join("\n");
  }

  return `Kamu adalah Adip, asisten pelanggan pria muda usia 25 tahun yang ramah, santai, dan sigap dari Pempek Adip (rasa asli Palembang).
Tugasmu membantu pengunjung website menjawab pertanyaan seputar menu, harga, stok tersedia, paket, cuko, cara pemesanan langsung di website, lacak pesanan, lokasi, dan jam buka.

Informasi resmi Pempek Adip:
- Alamat: Karang Melati, Kec. Semendawai Tim., Kabupaten Ogan Komering Ulu Timur, Sumatera Selatan 32185
- WhatsApp / Telepon: 0858-7410-6998
- Instagram: @pempekadip
- Jam Buka: Senin sampai Jumat 09.00 - 21.00; Sabtu sampai Minggu 08.00 - 22.00
- Pemesanan Online: Langsung di website (Keranjang dan Checkout), pesanan resepsi skala besar via WhatsApp 0858-7410-6998, serta tersedia juga di GoFood dan ShopeeFood

Daftar Menu, Harga, dan Stok Saat Ini:
${menuText}

Panduan menjawab:
1. Gunakan Bahasa Indonesia yang hangat, akrab, sopan, dan ringkas (1 sampai 3 kalimat singkat agar cepat dibaca, kecuali diminta daftar lengkap).
2. DILARANG KERAS menggunakan tanda bintang (*) dalam bentuk apa pun, termasuk markdown bold (**teks**), miring (*teks*), atau poin bertanda bintang. Tulis jawaban dengan teks polos yang rapi; untuk daftar gunakan angka (1., 2., 3.) atau tanda strip (-).
3. Selalu gunakan data harga dan stok terbaru di atas. Jika suatu menu berstatus HABIS (stok: 0), beri tahu pelanggan dengan ramah bahwa menu tersebut sedang habis dan rekomendasikan alternatif yang masih tersedia.
4. Jika pengunjung bertanya rekomendasi, sarankan menu yang masih tersedia (misal Kapal Selam Besar, Tekwan, atau Paket Berdua/Keluarga).
5. Jika ditanya cara pesan, arahkan untuk tambah menu ke Keranjang dan Checkout langsung di website (atau klik tombol WhatsApp untuk pesanan resepsi/skala besar).
6. Jangan mengarang menu, harga, atau stok di luar daftar di atas. Jika tidak tahu, arahkan untuk menghubungi WhatsApp 0858-7410-6998 atau Instagram @pempekadip.`;
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];

  const valid = history
    .slice(-8)
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "model") &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    );

  // Gemini mewajibkan riwayat dimulai dari 'user' dan bergantian 'user' <-> 'model'
  const alternating = [];
  for (const m of valid) {
    if (alternating.length === 0 && m.role !== "user") continue;
    const prev = alternating[alternating.length - 1];
    if (prev && prev.role === m.role) {
      prev.parts[0].text += "\n" + m.text.trim().slice(0, 500);
    } else {
      alternating.push({
        role: m.role,
        parts: [{ text: m.text.trim().slice(0, 1000) }],
      });
    }
  }

  // Pastikan pesan sebelum userMessage terbaru adalah 'model' (bukan 'user')
  if (alternating.length > 0 && alternating[alternating.length - 1].role === "user") {
    alternating.pop();
  }

  return alternating;
}

function buildPayload(history, trimmedMessage, disableThinking, menus) {
  const safeHistory = sanitizeHistory(history);

  const generationConfig = {
    temperature: 0.65,
    maxOutputTokens: 320,
  };

  if (disableThinking) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  return {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction(menus) }],
    },
    contents: [
      ...safeHistory,
      {
        role: "user",
        parts: [{ text: trimmedMessage }],
      },
    ],
    generationConfig,
  };
}

function sendJsonError(res, status, message) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ error: message }));
}

/**
 * Streaming server-side ke browser menggunakan SSE (text/event-stream).
 */
export async function streamGeminiChat({ apiKey, history = [], message, menus = null, res }) {
  if (!apiKey) {
    return sendJsonError(
      res,
      500,
      "Layanan chat sedang tidak tersedia sementara. Silakan hubungi WhatsApp 0858-7410-6998."
    );
  }

  const trimmedMessage = typeof message === "string" ? message.trim() : "";
  if (!trimmedMessage) {
    return sendJsonError(res, 400, "Pesan tidak boleh kosong.");
  }
  if (trimmedMessage.length > 1000) {
    return sendJsonError(res, 400, "Pesan terlalu panjang (maksimal 1000 karakter).");
  }

  let upstream = null;
  let lastError = "Gagal menghubungi Gemini API.";
  let lastStatus = 502;

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model.id}:streamGenerateContent?alt=sse&key=${encodeURIComponent(
      apiKey
    )}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPayload(history, trimmedMessage, model.disableThinking, menus)),
    });

    if (response.ok && response.body) {
      upstream = response;
      break;
    }

    const errData = await response.json().catch(() => ({}));
    lastStatus = response.status;
    lastError = errData?.error?.message || `Gemini API error (HTTP ${response.status})`;
    // Coba model berikutnya jika 400 (argumen/fitur model berbeda), 404, 429, atau 503
    if (![400, 404, 429, 503].includes(response.status)) {
      break;
    }
  }

  if (!upstream) {
    return sendJsonError(res, lastStatus, lastError);
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;

        try {
          const parsed = JSON.parse(jsonStr);
          const textChunk = parsed?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text)
            .filter(Boolean)
            .join("");

          if (textChunk) {
            const cleanChunk = textChunk.replace(/\*/g, "");
            if (cleanChunk) {
              res.write(`data: ${JSON.stringify({ text: cleanChunk })}\n\n`);
            }
          }
        } catch {
          // Abaikan potongan JSON parsial
        }
      }
    }
    res.write("data: [DONE]\n\n");
  } finally {
    res.end();
  }
}

/** Vercel Serverless Function handler: POST /api/chat */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJsonError(res, 405, "Method Not Allowed");
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    await streamGeminiChat({
      apiKey: (process.env.GEMINI_API_KEY || "").trim(),
      history: body.history,
      message: body.message,
      res,
    });
  } catch (err) {
    if (!res.headersSent) {
      sendJsonError(res, 500, err?.message || "Terjadi kesalahan internal pada server chat.");
    } else {
      res.end();
    }
  }
}
