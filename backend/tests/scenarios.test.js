import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/lib/prisma.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let runTag;
let gameML;
let gameValo;
let prodNormal;
let prodScarce;
let prodValo;
let prodLowInactive;
const createdOrderIds = [];

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

test.before(async () => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  runTag = `SCN${Date.now()}`;

  [gameML, gameValo] = await Promise.all([
    prisma.game.create({
      data: { nama: `ScnML ${runTag}`, slug: `scn-ml-${runTag.toLowerCase()}`, kode: 'SML' },
    }),
    prisma.game.create({
      data: { nama: `ScnValo ${runTag}`, slug: `scn-valo-${runTag.toLowerCase()}`, kode: 'SVL' },
    }),
  ]);

  [prodNormal, prodScarce, prodValo, prodLowInactive] = await Promise.all([
    prisma.produkTopUp.create({
      data: { gameId: gameML.id, nama: `Weekly Pass ${runTag}`, harga: 28000, stok: 10 },
    }),
    prisma.produkTopUp.create({
      data: { gameId: gameML.id, nama: `514 Diamonds ${runTag}`, harga: 135000, stok: 1 },
    }),
    prisma.produkTopUp.create({
      data: { gameId: gameValo.id, nama: `1000 VP ${runTag}`, harga: 110000, stok: 10 },
    }),
    prisma.produkTopUp.create({
      data: {
        gameId: gameValo.id,
        nama: `Nonaktif Low ${runTag}`,
        harga: 50000,
        stok: 2,
        aktif: false,
      },
    }),
  ]);
});

test.after(async () => {
  try {
    if (createdOrderIds.length > 0) {
      await prisma.pesanan.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    await prisma.produkTopUp.deleteMany({
      where: { gameId: { in: [gameML.id, gameValo.id] } },
    });
    await prisma.game.deleteMany({
      where: { id: { in: [gameML.id, gameValo.id] } },
    });
  } finally {
    server.close();
    await prisma.$disconnect();
  }
});

test('Skenario 1 (Positive Case): order multi-item -> PROSES -> SELESAI tersimpan & stok berkurang', async () => {
  const created = await api('/api/orders', {
    method: 'POST',
    body: {
      namaPembeli: `Positif ${runTag}`,
      kontakPembeli: '081111111',
      metodeBayar: 'QRIS',
      items: [
        { produkId: prodNormal.id, jumlah: 2, gameUserId: '100200', gameZoneId: '2024' },
        { produkId: prodValo.id, jumlah: 1, gameUserId: 'Pos#IDN' },
      ],
    },
  });
  assert.equal(created.status, 201);
  const orderId = created.body.data.id;
  createdOrderIds.push(orderId);
  assert.equal(created.body.data.status, 'MENUNGGU');
  assert.equal(created.body.data.totalHarga, 2 * 28000 + 110000);

  // Cek detail via GET /api/orders/:id sebelum diproses
  const detailBefore = await api(`/api/orders/${orderId}`);
  assert.equal(detailBefore.status, 200);
  assert.deepEqual(detailBefore.body.data.allowedActions, ['PROSES', 'BATALKAN']);
  assert.equal(detailBefore.body.data.logs.length, 1);

  // PROSES pesanan -> stok kedua produk berkurang (10->8 dan 10->9)
  const processed = await api(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(processed.status, 200);
  assert.equal(processed.body.data.status, 'DIPROSES');
  assert.deepEqual(processed.body.data.allowedActions, ['SELESAI', 'REFUND']);

  const [pNormalAfter, pValoAfter] = await Promise.all([
    api(`/api/products/${prodNormal.id}`),
    api(`/api/products/${prodValo.id}`),
  ]);
  assert.equal(pNormalAfter.body.data.stok, 8);
  assert.equal(pValoAfter.body.data.stok, 9);

  // SELESAI -> status final terkunci
  const done = await api(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    body: { action: 'SELESAI' },
  });
  assert.equal(done.status, 200);
  assert.equal(done.body.data.status, 'SELESAI');
  assert.deepEqual(done.body.data.allowedActions, []);
  assert.equal(done.body.data.logs.length, 3);
});

test('Skenario 2 (Negative Case & Idempotency): rollback penuh saat stok kurang, tolak proses ulang, & refund pulihkan stok', async () => {
  const beforeNormal = await api(`/api/products/${prodNormal.id}`);
  const initialNormalStock = beforeNormal.body.data.stok;

  const payload = {
    namaPembeli: `Negatif ${runTag}`,
    kontakPembeli: '082222222',
    metodeBayar: 'EWALLET',
    items: [
      { produkId: prodNormal.id, jumlah: 2, gameUserId: '300400', gameZoneId: '1001' },
      { produkId: prodScarce.id, jumlah: 1, gameUserId: '300400', gameZoneId: '1001' },
    ],
  };

  const o1 = await api('/api/orders', { method: 'POST', body: payload });
  const o2 = await api('/api/orders', { method: 'POST', body: payload });
  assert.equal(o1.status, 201);
  assert.equal(o2.status, 201);
  createdOrderIds.push(o1.body.data.id, o2.body.data.id);

  // Proses pesanan 1 -> berhasil (prodNormal berkurang 2, prodScarce: 1->0)
  const proc1 = await api(`/api/orders/${o1.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(proc1.status, 200);

  // Proses pesanan 2 -> gagal karena prodScarce habis; prodNormal wajib ROLLBACK
  const proc2 = await api(`/api/orders/${o2.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(proc2.status, 409);
  assert.equal(proc2.body.error.code, 'INSUFFICIENT_STOCK');

  const [detailO2, pNormalMid, pScarceMid] = await Promise.all([
    api(`/api/orders/${o2.body.data.id}`),
    api(`/api/products/${prodNormal.id}`),
    api(`/api/products/${prodScarce.id}`),
  ]);
  assert.equal(detailO2.body.data.status, 'MENUNGGU');
  assert.equal(detailO2.body.data.logs.length, 1);
  assert.equal(
    pNormalMid.body.data.stok,
    initialNormalStock - 2,
    'stok prodNormal harus tetap utuh setelah rollback pesanan kedua'
  );
  assert.equal(pScarceMid.body.data.stok, 0);

  // Kirim ulang PROSES pada pesanan 1 yang sudah DIPROSES -> ditolak 409, stok tetap
  const repeatProc = await api(`/api/orders/${o1.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(repeatProc.status, 409);
  assert.equal(repeatProc.body.error.code, 'INVALID_STATUS_TRANSITION');

  // REFUND pesanan 1 -> status REFUND dan stok kembali ke semula
  const refunded = await api(`/api/orders/${o1.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'REFUND', keterangan: 'Pengujian refund' },
  });
  assert.equal(refunded.status, 200);
  assert.equal(refunded.body.data.status, 'REFUND');

  const [pNormalRestored, pScarceRestored] = await Promise.all([
    api(`/api/products/${prodNormal.id}`),
    api(`/api/products/${prodScarce.id}`),
  ]);
  assert.equal(pNormalRestored.body.data.stok, initialNormalStock);
  assert.equal(pScarceRestored.body.data.stok, 1);

  // Batalkan pesanan 2 (MENUNGGU -> DIBATALKAN) lalu pastikan tidak bisa diproses lagi
  const cancelled = await api(`/api/orders/${o2.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'BATALKAN' },
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.status, 'DIBATALKAN');

  const procAfterCancel = await api(`/api/orders/${o2.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(procAfterCancel.status, 409);
});

test('Skenario 3 (Dashboard Lintas Halaman): rekap dashboard cocok 100% dengan semua halaman pagination & filter', async () => {
  const dashTag = `DASH${Date.now()}`;

  // Buat 12 pesanan (3 halaman saat limit=5) mencakup semua 5 status & pesanan lintas-game
  const plan = [
    { status: 'SELESAI', items: [{ produk: prodNormal, qty: 2 }, { produk: prodValo, qty: 1 }] }, // lintas-game: 56000 + 110000 = 166000
    { status: 'SELESAI', items: [{ produk: prodNormal, qty: 1 }] }, // 28000
    { status: 'SELESAI', items: [{ produk: prodValo, qty: 2 }] }, // 220000
    { status: 'DIPROSES', items: [{ produk: prodNormal, qty: 1 }, { produk: prodScarce, qty: 1 }] }, // 2 item game ML sama: 163000
    { status: 'DIPROSES', items: [{ produk: prodValo, qty: 1 }] }, // 110000
    { status: 'MENUNGGU', items: [{ produk: prodNormal, qty: 3 }] }, // 84000
    { status: 'MENUNGGU', items: [{ produk: prodValo, qty: 1 }, { produk: prodNormal, qty: 1 }] }, // lintas-game: 138000
    { status: 'MENUNGGU', items: [{ produk: prodScarce, qty: 1 }] }, // 135000
    { status: 'DIBATALKAN', items: [{ produk: prodNormal, qty: 1 }] }, // 28000
    { status: 'DIBATALKAN', items: [{ produk: prodValo, qty: 1 }] }, // 110000
    { status: 'REFUND', items: [{ produk: prodNormal, qty: 2 }] }, // 56000
    { status: 'REFUND', items: [{ produk: prodValo, qty: 1 }] }, // 110000
  ];

  const created = await Promise.all(
    plan.map((entry, idx) => {
      const detailRows = entry.items.map((it) => ({
        produkId: it.produk.id,
        gameUserId: `U-${dashTag}-${idx}`,
        gameZoneId: null,
        jumlah: it.qty,
        hargaSatuan: it.produk.harga,
        subtotal: it.produk.harga * it.qty,
      }));
      const totalHarga = detailRows.reduce((s, r) => s + r.subtotal, 0);
      return prisma.pesanan.create({
        data: {
          kodePesanan: `TOP-${dashTag}-${String(idx + 1).padStart(2, '0')}`,
          namaPembeli: `User ${dashTag} #${idx + 1}`,
          kontakPembeli: '083333333',
          metodeBayar: 'TRANSFER_BANK',
          status: entry.status,
          totalHarga,
          items: { create: detailRows },
          logs: {
            create: {
              statusSebelum: null,
              statusSesudah: entry.status,
              aksi: 'BUAT_PESANAN',
              keterangan: 'Fixture dashboard',
            },
          },
        },
      });
    })
  );
  createdOrderIds.push(...created.map((o) => o.id));

  // Ambil SEMUA halaman pagination (limit=5 -> 3 halaman: 5 + 5 + 2 = 12)
  const [p1, p2, p3, summaryRes] = await Promise.all([
    api(`/api/orders?search=${encodeURIComponent(dashTag)}&page=1&limit=5`),
    api(`/api/orders?search=${encodeURIComponent(dashTag)}&page=2&limit=5`),
    api(`/api/orders?search=${encodeURIComponent(dashTag)}&page=3&limit=5`),
    api(`/api/dashboard/summary?search=${encodeURIComponent(dashTag)}`),
  ]);

  assert.equal(p1.status, 200);
  assert.equal(p2.status, 200);
  assert.equal(p3.status, 200);
  assert.equal(summaryRes.status, 200);

  assert.equal(p1.body.meta.totalItems, 12);
  assert.equal(p1.body.meta.totalPages, 3);

  const allOrdersAcrossPages = [...p1.body.data, ...p2.body.data, ...p3.body.data];
  assert.equal(allOrdersAcrossPages.length, 12);

  const expectedTotalNominal = allOrdersAcrossPages.reduce((sum, o) => sum + o.totalHarga, 0);
  const expectedOmzetSelesai = allOrdersAcrossPages
    .filter((o) => o.status === 'SELESAI')
    .reduce((sum, o) => sum + o.totalHarga, 0);

  const summary = summaryRes.body.data;
  assert.equal(summary.totals.totalPesanan, 12);
  assert.equal(summary.totals.totalNominalFilter, expectedTotalNominal);
  assert.equal(summary.totals.totalOmzetSelesai, expectedOmzetSelesai);
  assert.equal(summary.totals.pesananMenunggu, 3);
  assert.equal(summary.totals.pesananDiproses, 2);

  // Pastikan byStatus selalu punya 5 status dan totalnya cocok
  assert.equal(summary.byStatus.length, 5);
  assert.equal(
    summary.byStatus.reduce((s, r) => s + r.jumlahPesanan, 0),
    12
  );
  assert.equal(
    summary.byStatus.reduce((s, r) => s + r.totalNominal, 0),
    expectedTotalNominal
  );

  // Cek byGame menghitung COUNT(DISTINCT pesananId) & SUM(subtotal) dengan benar
  const mlRow = summary.byGame.find((g) => g.gameId === gameML.id);
  const valoRow = summary.byGame.find((g) => g.gameId === gameValo.id);
  assert.ok(mlRow, 'gameML harus ada di byGame');
  assert.ok(valoRow, 'gameValo harus ada di byGame');
  // Order #4 memiliki 2 produk ML berbeda -> tetap dihitung 1 pesanan (total 8 pesanan ML)
  assert.equal(mlRow.jumlahPesanan, 8);
  assert.equal(mlRow.totalUnit, 13);
  assert.equal(mlRow.totalNominal, 11 * 28000 + 2 * 135000);
  assert.equal(valoRow.jumlahPesanan, 6);
  assert.equal(valoRow.totalUnit, 7);
  assert.equal(valoRow.totalNominal, 7 * 110000);

  // Uji konsistensi saat filter gameId diisi pada pesanan lintas-game:
  // totals = level Pesanan (cocok dengan GET /api/orders?gameId=...), byGame hanya game yang difilter
  const [ordersMLPage1, ordersMLPage2, dashML] = await Promise.all([
    api(`/api/orders?search=${encodeURIComponent(dashTag)}&gameId=${gameML.id}&page=1&limit=5`),
    api(`/api/orders?search=${encodeURIComponent(dashTag)}&gameId=${gameML.id}&page=2&limit=5`),
    api(`/api/dashboard/summary?search=${encodeURIComponent(dashTag)}&gameId=${gameML.id}`),
  ]);
  const allMLOrders = [...ordersMLPage1.body.data, ...ordersMLPage2.body.data];
  assert.equal(allMLOrders.length, 8);
  assert.equal(dashML.body.data.totals.totalPesanan, 8);
  assert.equal(
    dashML.body.data.totals.totalNominalFilter,
    allMLOrders.reduce((s, o) => s + o.totalHarga, 0)
  );
  assert.equal(dashML.body.data.byGame.length, 1, 'byGame saat filter gameId tidak boleh membocorkan game lain');
  assert.equal(dashML.body.data.byGame[0].gameId, gameML.id);
  assert.equal(dashML.body.data.byGame[0].totalNominal, mlRow.totalNominal);

  // Uji lowStockProducts: prodScarce (aktif, stok=1) wajib muncul; prodLowInactive (aktif=false, stok=2) tidak boleh muncul
  const lowIds = summary.lowStockProducts.map((p) => p.id);
  assert.ok(lowIds.includes(prodScarce.id), 'produk aktif stok <= 5 wajib masuk lowStockProducts');
  assert.ok(!lowIds.includes(prodLowInactive.id), 'produk nonaktif tidak boleh masuk lowStockProducts');
  assert.ok(!lowIds.includes(prodNormal.id), 'produk stok > 5 tidak boleh masuk lowStockProducts');
});
