import http from 'node:http';
import os from 'node:os';

const PORT = Number(process.env.QRIS_PORT) || 3002;
const BACKEND_URL = (process.env.BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');
const WEBHOOK_SECRET = process.env.QRIS_WEBHOOK_SECRET || 'MADTPEDIA-QRIS-2026';

const recentEvents = [];
const MAX_EVENTS = 30;

function pushEvent(event) {
  recentEvents.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...event,
  });
  if (recentEvents.length > MAX_EVENTS) {
    recentEvents.length = MAX_EVENTS;
  }
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const [name, addrs] of Object.entries(nets)) {
    for (const addr of addrs || []) {
      if (
        addr.family === 'IPv4' &&
        !addr.internal &&
        !addr.address.startsWith('169.254.') &&
        !name.toLowerCase().includes('wsl') &&
        !name.toLowerCase().includes('vethernet')
      ) {
        ips.push({ name, address: addr.address });
      }
    }
  }
  return ips;
}

/**
 * Parses Rupiah amounts from Indonesian banking / GoPay Merchant notifications.
 * Examples:
 *  - "Pembayaran QRIS sebesar Rp22.000 berhasil diterima di AZFAR TAMBAL BAN" -> 22000
 *  - "Anda menerima Rp 166.000,00 via QRIS" -> 166000
 *  - "QRIS masuk IDR 48,000" -> 48000
 */
export function extractRupiahAmount(text) {
  if (typeof text !== 'string' || !text.trim()) return null;

  // Priority 1: Explicit currency prefix (Rp / IDR)
  const currencyMatch = text.match(/(?:rp\.?|idr)\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]+)(?:[.,]([0-9]{2}))?/i);
  if (currencyMatch) {
    const digits = currencyMatch[1].replace(/[.,]/g, '');
    const parsed = Number.parseInt(digits, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  // Priority 2: Contextual keywords ("sebesar", "senilai", "nominal", "masuk")
  const contextMatch = text.match(/(?:sebesar|senilai|nominal|masuk|diterima)\s*(?:rp\.?|idr)?\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]+)/i);
  if (contextMatch) {
    const digits = contextMatch[1].replace(/[.,]/g, '');
    const parsed = Number.parseInt(digits, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  return null;
}

async function callBackend(path, options = {}) {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, payload };
}

async function fetchPendingOrders() {
  const res = await callBackend('/api/orders?status=MENUNGGU&sortBy=createdAt&sortOrder=desc&limit=50');
  if (!res.ok) {
    throw new Error(res.payload?.error?.message || `Backend error (${res.status})`);
  }
  return res.payload?.data || [];
}

async function markOrderCompleted(order, sourceLabel, parsedAmount) {
  const noteProses = `Pembayaran QRIS Rp ${parsedAmount.toLocaleString('id-ID')} terdeteksi otomatis (${sourceLabel})`;
  const p1 = await callBackend(`/api/orders/${order.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES', keterangan: noteProses },
  });
  if (!p1.ok) {
    throw new Error(p1.payload?.error?.message || `Gagal transisi PROSES (${p1.status})`);
  }

  const p2 = await callBackend(`/api/orders/${order.id}/status`, {
    method: 'PATCH',
    body: {
      action: 'SELESAI',
      keterangan: `Pembayaran QRIS terverifikasi otomatis untuk ${order.kodePesanan}`,
    },
  });
  if (!p2.ok) {
    throw new Error(p2.payload?.error?.message || `Gagal transisi SELESAI (${p2.status})`);
  }

  return p2.payload?.data || order;
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 64 * 1024) {
        reject(new Error('Body terlalu besar'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (contentType.includes('application/json') || raw.startsWith('{')) {
        try {
          return resolve(JSON.parse(raw));
        } catch {
          return resolve({ text: raw });
        }
      }
      if (contentType.includes('application/x-www-form-urlencoded')) {
        const params = new URLSearchParams(raw);
        return resolve(Object.fromEntries(params.entries()));
      }
      return resolve({ text: raw });
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-qris-secret',
  });
  res.end(JSON.stringify(data));
}

function renderDashboardHtml() {
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>MADTPEDIA · QRIS Listener Monitor</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at 50% 0%, rgba(0,204,255,0.16), #F7FAFF 60%);
      color: #111111; min-height: 100vh; padding: 24px;
    }
    .wrap { max-width: 1040px; margin: 0 auto; display: grid; gap: 20px; }
    .card {
      background: #fff; border: 2px solid #111; border-radius: 16px;
      box-shadow: 4px 4px 0 #111; overflow: hidden;
    }
    .bar {
      background: linear-gradient(90deg, #00CCFF, #38BDF8, #7DD3FC);
      border-bottom: 2px solid #111; padding: 12px 18px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      font-weight: 800; font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase;
    }
    .body { padding: 18px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px; }
    .box {
      background: #F7FAFF; border: 2px solid #D4D4D8; border-radius: 12px; padding: 12px 14px;
    }
    .label { font-size: 11px; font-weight: 700; color: #52525B; text-transform: uppercase; }
    .val { font-size: 13px; font-weight: 800; color: #0369A1; word-break: break-all; margin-top: 4px; }
    button {
      cursor: pointer; border: 2px solid #111; border-radius: 9px; font-weight: 800;
      padding: 8px 14px; font-size: 12px; background: #00CCFF; color: #111;
      box-shadow: 2px 2px 0 #111;
    }
    button:hover { background: #7DD3FC; }
    button.dark { background: #0369A1; color: #fff; }
    .row {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
      gap: 12px; padding: 12px 14px; border: 1.5px solid #D4D4D8; border-radius: 12px;
      background: #F7FAFF; margin-bottom: 10px;
    }
    .pill {
      display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px;
      font-weight: 800; border: 1.5px solid #111; background: #7DD3FC;
    }
    .pill.ok { background: #00CCFF; }
    .pill.err { background: #0369A1; color: #fff; }
    input {
      width: 100%; height: 40px; border: 2px solid #111; border-radius: 10px;
      padding: 0 12px; font-size: 13px; font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="bar">
        <span>MADTPEDIA · QRIS STATIS LISTENER (ANGGOTA 3 STANDALONE)</span>
        <span id="healthBadge" class="pill">Mengecek Backend...</span>
      </div>
      <div class="body">
        <div class="grid2">
          <div class="box">
            <div class="label">Webhook URL (Pasang di HP Android / MacroDroid)</div>
            <div id="webhookUrl" class="val mono">-</div>
          </div>
          <div class="box">
            <div class="label">Header / Body Secret Key</div>
            <div id="secretVal" class="val mono">-</div>
          </div>
        </div>
        <p style="font-size:12px; color:#52525B; margin:12px 0 0;">
          Terhubung otomatis ke backend <strong class="mono">${BACKEND_URL}</strong> tanpa mengubah 1 baris pun kode <code>backend/</code> milik Anggota 1 &amp; 2.
        </p>
      </div>
    </div>

    <div class="card">
      <div class="bar">
        <span>PESANAN MENUNGGU PEMBAYARAN (SIAP AUTO-VERIFIKASI)</span>
        <button type="button" onclick="refresh()">Muat Ulang</button>
      </div>
      <div id="pendingList" class="body">Memuat...</div>
    </div>

    <div class="card">
      <div class="bar">
        <span>LOG NOTIFIKASI QRIS MASUK (REAL-TIME)</span>
        <span style="font-size:11px;">Auto-refresh 3 detik</span>
      </div>
      <div id="eventList" class="body">Belum ada notifikasi masuk.</div>
    </div>
  </div>

  <script>
    let currentSecret = '';
    async function refresh() {
      const res = await fetch('/api/status');
      const data = await res.json();
      currentSecret = data.secret;
      const hb = document.getElementById('healthBadge');
      hb.textContent = data.backendOk ? 'Backend 3001: ONLINE' : 'Backend 3001: OFFLINE';
      hb.className = 'pill ' + (data.backendOk ? 'ok' : 'err');

      const urls = (data.lanUrls || []).length ? data.lanUrls.join('  |  ') : data.localUrl;
      document.getElementById('webhookUrl').textContent = urls;
      document.getElementById('secretVal').textContent = data.secret;

      const pl = document.getElementById('pendingList');
      if (!data.pendingOrders.length) {
        pl.innerHTML = '<div style="font-size:13px;color:#52525B;">Tidak ada pesanan berstatus MENUNGGU saat ini.</div>';
      } else {
        pl.innerHTML = data.pendingOrders.map(o => \`
          <div class="row">
            <div>
              <div class="mono" style="font-weight:800;font-size:14px;">\${o.kodePesanan}</div>
              <div style="font-size:12px;color:#52525B;">\${o.namaPembeli} · \${o.metodeBayar}</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="mono" style="font-weight:800;color:#0369A1;">Rp \${Number(o.totalHarga).toLocaleString('id-ID')}</span>
              <button type="button" onclick="simulate(\${o.totalHarga}, '\${o.kodePesanan}')">Simulasi Uang Masuk</button>
              <button type="button" class="dark" onclick="simulateWrong(\${o.totalHarga})">Simulasi Nominal Salah</button>
            </div>
          </div>
        \`).join('');
      }

      const el = document.getElementById('eventList');
      if (!data.events.length) {
        el.innerHTML = '<div style="font-size:13px;color:#52525B;">Belum ada notifikasi HP masuk.</div>';
      } else {
        el.innerHTML = data.events.map(ev => \`
          <div class="row">
            <div>
              <span class="pill \${ev.matched ? 'ok' : ''}">\${ev.matched ? 'SELESAI OTOMATIS' : ev.status}</span>
              <span class="mono" style="font-size:12px;margin-left:8px;font-weight:700;">\${ev.orderCode || '-'}</span>
              <div style="font-size:12px;color:#3F3F46;margin-top:4px;">\${ev.rawText || '-'}</div>
            </div>
            <div class="mono" style="font-size:11px;color:#52525B;text-align:right;">
              <div>\${ev.amount ? 'Rp ' + Number(ev.amount).toLocaleString('id-ID') : '-'}</div>
              <div>\${new Date(ev.timestamp).toLocaleTimeString('id-ID')}</div>
            </div>
          </div>
        \`).join('');
      }
    }

    async function simulate(amount, kode) {
      await fetch('/webhook/qris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-qris-secret': currentSecret },
        body: JSON.stringify({
          app: 'GoPay Merchant (Simulasi)',
          title: 'Pembayaran QRIS Diterima',
          text: 'Pembayaran QRIS sebesar Rp' + Number(amount).toLocaleString('id-ID') + ' berhasil diterima di AZFAR TAMBAL BAN',
          kodePesanan: kode
        })
      });
      refresh();
    }

    async function simulateWrong(expectedAmount) {
      const wrong = Math.max(500, Number(expectedAmount) - 1000);
      await fetch('/webhook/qris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-qris-secret': currentSecret },
        body: JSON.stringify({
          app: 'GoPay Merchant (Simulasi Salah Nominal)',
          title: 'Pembayaran QRIS Diterima',
          text: 'Pembayaran QRIS sebesar Rp' + wrong.toLocaleString('id-ID') + ' berhasil diterima di AZFAR TAMBAL BAN'
        })
      });
      refresh();
    }

    refresh();
    setInterval(refresh, 3000);
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-qris-secret',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && urlObj.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderDashboardHtml());
    return;
  }

  if (req.method === 'GET' && urlObj.pathname === '/api/status') {
    let backendOk = false;
    let pendingOrders = [];
    try {
      const health = await callBackend('/api/health');
      backendOk = health.ok;
      if (backendOk) {
        pendingOrders = await fetchPendingOrders();
      }
    } catch {
      backendOk = false;
    }

    const ips = getLanIps();
    sendJson(res, 200, {
      ok: true,
      backendUrl: BACKEND_URL,
      backendOk,
      secret: WEBHOOK_SECRET,
      localUrl: `http://localhost:${PORT}/webhook/qris`,
      lanUrls: ips.map((i) => `http://${i.address}:${PORT}/webhook/qris`),
      pendingOrders,
      events: recentEvents,
    });
    return;
  }

  if (req.method === 'POST' && urlObj.pathname === '/webhook/qris') {
    try {
      const body = await readRequestBody(req);
      const providedSecret =
        req.headers['x-qris-secret'] || body.secret || urlObj.searchParams.get('secret') || '';

      if (providedSecret !== WEBHOOK_SECRET) {
        pushEvent({
          status: 'UNAUTHORIZED',
          matched: false,
          rawText: 'Secret key tidak cocok',
          amount: null,
        });
        sendJson(res, 401, { ok: false, error: 'Secret key tidak valid' });
        return;
      }

      const rawText = [body.title, body.text, body.message, body.content, body.body]
        .filter((v) => typeof v === 'string' && v.trim())
        .join(' — ');
      const sourceApp = String(body.app || body.packageName || 'HP Android').trim();

      const explicitAmount = Number(body.amount);
      const parsedAmount =
        Number.isFinite(explicitAmount) && explicitAmount > 0
          ? Math.round(explicitAmount)
          : extractRupiahAmount(rawText);

      if (!parsedAmount) {
        pushEvent({
          status: 'NO_AMOUNT',
          matched: false,
          rawText: rawText || JSON.stringify(body),
          amount: null,
        });
        sendJson(res, 200, {
          ok: true,
          matched: false,
          message: 'Notifikasi diterima, tetapi tidak ditemukan nominal Rupiah.',
        });
        return;
      }

      const pendingOrders = await fetchPendingOrders();
      const targetOrder =
        (body.kodePesanan
          ? pendingOrders.find((o) => o.kodePesanan === body.kodePesanan)
          : null) || pendingOrders.find((o) => Number(o.totalHarga) === parsedAmount);

      if (!targetOrder) {
        pushEvent({
          status: 'NO_MATCHING_ORDER',
          matched: false,
          rawText: rawText || `Nominal masuk Rp ${parsedAmount.toLocaleString('id-ID')}`,
          amount: parsedAmount,
        });
        sendJson(res, 200, {
          ok: true,
          matched: false,
          amount: parsedAmount,
          message: `Tidak ada pesanan MENUNGGU dengan nominal Rp ${parsedAmount.toLocaleString('id-ID')}.`,
        });
        return;
      }

      const updated = await markOrderCompleted(targetOrder, sourceApp, parsedAmount);
      pushEvent({
        status: 'COMPLETED',
        matched: true,
        orderCode: updated.kodePesanan,
        rawText: rawText || `Nominal masuk Rp ${parsedAmount.toLocaleString('id-ID')}`,
        amount: parsedAmount,
      });

      console.log(
        `[QRIS MATCH] ${updated.kodePesanan} (Rp ${parsedAmount.toLocaleString('id-ID')}) -> SELESAI via ${sourceApp}`
      );
      sendJson(res, 200, {
        ok: true,
        matched: true,
        orderId: updated.id,
        kodePesanan: updated.kodePesanan,
        status: updated.status,
        amount: parsedAmount,
      });
      return;
    } catch (err) {
      pushEvent({
        status: 'ERROR',
        matched: false,
        rawText: err.message || 'Gagal memproses notifikasi',
        amount: null,
      });
      sendJson(res, 500, { ok: false, error: err.message || 'Internal listener error' });
      return;
    }
  }

  sendJson(res, 404, { ok: false, error: 'Endpoint tidak ditemukan' });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLanIps();
  console.log('\n======================================================');
  console.log('  MADTPEDIA QRIS STATIS LISTENER (STANDALONE)');
  console.log('======================================================');
  console.log(`  Monitor UI : http://localhost:${PORT}`);
  console.log(`  Backend    : ${BACKEND_URL}`);
  console.log(`  Secret Key : ${WEBHOOK_SECRET}`);
  if (ips.length > 0) {
    for (const ip of ips) {
      console.log(`  Webhook HP : http://${ip.address}:${PORT}/webhook/qris  (${ip.name})`);
    }
  } else {
    console.log(`  Webhook HP : http://localhost:${PORT}/webhook/qris`);
  }
  console.log('======================================================\n');
});
