import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/lib/prisma.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let testGame;
let prodA;
let prodB;
let prodInactive;
const createdOrderIds = [];

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

test.before(async () => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  const suffix = Date.now();
  testGame = await prisma.game.create({
    data: { nama: `Test Game ${suffix}`, slug: `test-game-${suffix}`, kode: 'TST' },
  });
  prodA = await prisma.produkTopUp.create({
    data: { gameId: testGame.id, nama: 'Paket A', harga: 20000, stok: 10 },
  });
  prodB = await prisma.produkTopUp.create({
    data: { gameId: testGame.id, nama: 'Paket B', harga: 50000, stok: 1 },
  });
  prodInactive = await prisma.produkTopUp.create({
    data: { gameId: testGame.id, nama: 'Paket Nonaktif', harga: 10000, stok: 5, aktif: false },
  });
});

test.after(async () => {
  if (createdOrderIds.length > 0) {
    await prisma.pesanan.deleteMany({ where: { id: { in: createdOrderIds } } });
  }
  await prisma.produkTopUp.deleteMany({ where: { gameId: testGame.id } });
  await prisma.game.delete({ where: { id: testGame.id } });
  server.close();
  await prisma.$disconnect();
});

test('POST /api/orders rejects invalid payloads, duplicates, inactive product, and excess qty', async () => {
  const empty = await api('/api/orders', {
    method: 'POST',
    body: { namaPembeli: 'A', kontakPembeli: '081', metodeBayar: 'QRIS', items: [] },
  });
  assert.equal(empty.status, 400);

  const dup = await api('/api/orders', {
    method: 'POST',
    body: {
      namaPembeli: 'A',
      kontakPembeli: '081',
      metodeBayar: 'QRIS',
      items: [
        { produkId: prodA.id, jumlah: 1, gameUserId: 'U1' },
        { produkId: prodA.id, jumlah: 1, gameUserId: 'U1' },
      ],
    },
  });
  assert.equal(dup.status, 400);

  const inactive = await api('/api/orders', {
    method: 'POST',
    body: {
      namaPembeli: 'A',
      kontakPembeli: '081',
      metodeBayar: 'QRIS',
      items: [{ produkId: prodInactive.id, jumlah: 1, gameUserId: 'U1' }],
    },
  });
  assert.equal(inactive.status, 409);
  assert.equal(inactive.body.error.code, 'PRODUCT_INACTIVE');

  const tooMany = await api('/api/orders', {
    method: 'POST',
    body: {
      namaPembeli: 'A',
      kontakPembeli: '081',
      metodeBayar: 'QRIS',
      items: [{ produkId: prodB.id, jumlah: 2, gameUserId: 'U1' }],
    },
  });
  assert.equal(tooMany.status, 409);
  assert.equal(tooMany.body.error.code, 'INSUFFICIENT_STOCK');
});

test('positive flow + rollback when second order hits insufficient stock', async () => {
  // Buat 2 pesanan identik: 2x Paket A (stok 10) + 1x Paket B (stok 1)
  const payload = {
    namaPembeli: 'Tester Rollback',
    kontakPembeli: '08123',
    metodeBayar: 'QRIS',
    items: [
      { produkId: prodA.id, jumlah: 2, gameUserId: 'ID-1' },
      { produkId: prodB.id, jumlah: 1, gameUserId: 'ID-1' },
    ],
  };

  const o1 = await api('/api/orders', { method: 'POST', body: payload });
  const o2 = await api('/api/orders', { method: 'POST', body: payload });
  assert.equal(o1.status, 201);
  assert.equal(o2.status, 201);
  createdOrderIds.push(o1.body.data.id, o2.body.data.id);
  assert.equal(o1.body.data.totalHarga, 90000); // 2*20000 + 1*50000

  // Proses pesanan 1 -> berhasil (stok A jadi 8, stok B jadi 0)
  const p1 = await api(`/api/orders/${o1.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(p1.status, 200);
  assert.equal(p1.body.data.status, 'DIPROSES');

  // Proses pesanan 2 -> gagal karena Paket B habis; Paket A wajib ROLLBACK tetap 8
  const p2 = await api(`/api/orders/${o2.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'PROSES' },
  });
  assert.equal(p2.status, 409);
  assert.equal(p2.body.error.code, 'INSUFFICIENT_STOCK');

  const [freshA, freshB, freshO2] = await Promise.all([
    prisma.produkTopUp.findUnique({ where: { id: prodA.id } }),
    prisma.produkTopUp.findUnique({ where: { id: prodB.id } }),
    prisma.pesanan.findUnique({ where: { id: o2.body.data.id }, include: { logs: true } }),
  ]);
  assert.equal(freshA.stok, 8, 'stok Paket A harus tetap 8 setelah rollback');
  assert.equal(freshB.stok, 0);
  assert.equal(freshO2.status, 'MENUNGGU');
  assert.equal(freshO2.logs.length, 1, 'tidak boleh ada log PROSES saat rollback');

  // Refund pesanan 1 -> stok kembali A=10, B=1; refund ulang ditolak 409
  const ref1 = await api(`/api/orders/${o1.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'REFUND' },
  });
  assert.equal(ref1.status, 200);
  assert.equal(ref1.body.data.status, 'REFUND');

  const refAgain = await api(`/api/orders/${o1.body.data.id}/status`, {
    method: 'PATCH',
    body: { action: 'REFUND' },
  });
  assert.equal(refAgain.status, 409);

  const [restoredA, restoredB] = await Promise.all([
    prisma.produkTopUp.findUnique({ where: { id: prodA.id } }),
    prisma.produkTopUp.findUnique({ where: { id: prodB.id } }),
  ]);
  assert.equal(restoredA.stok, 10);
  assert.equal(restoredB.stok, 1);

  // Hapus pesanan REFUND ditolak 409; hapus pesanan MENUNGGU (o2) berhasil 200
  const delRefund = await api(`/api/orders/${o1.body.data.id}`, { method: 'DELETE' });
  assert.equal(delRefund.status, 409);
  assert.equal(delRefund.body.error.code, 'ORDER_NOT_DELETABLE');

  const delPending = await api(`/api/orders/${o2.body.data.id}`, { method: 'DELETE' });
  assert.equal(delPending.status, 200);
});

test('concurrent double PROSES only deducts stock once and SELESAI locks final state', async () => {
  const created = await api('/api/orders', {
    method: 'POST',
    body: {
      namaPembeli: 'Tester Parallel',
      kontakPembeli: '08999',
      metodeBayar: 'EWALLET',
      items: [{ produkId: prodA.id, jumlah: 2, gameUserId: 'ID-2' }],
    },
  });
  assert.equal(created.status, 201);
  const orderId = created.body.data.id;
  createdOrderIds.push(orderId);

  // Kirim 2 request PROSES bersamaan secara paralel
  const [r1, r2] = await Promise.all([
    api(`/api/orders/${orderId}/status`, { method: 'PATCH', body: { action: 'PROSES' } }),
    api(`/api/orders/${orderId}/status`, { method: 'PATCH', body: { action: 'PROSES' } }),
  ]);
  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409], 'tepat 1 harus sukses 200 dan 1 ditolak 409');

  const freshA = await prisma.produkTopUp.findUnique({ where: { id: prodA.id } });
  assert.equal(freshA.stok, 8, 'stok hanya boleh berkurang sekali (10 -> 8)');

  // Lanjut ke SELESAI lalu pastikan status final terkunci
  const done = await api(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    body: { action: 'SELESAI' },
  });
  assert.equal(done.status, 200);
  assert.deepEqual(done.body.data.allowedActions, []);

  const afterDone = await api(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    body: { action: 'REFUND' },
  });
  assert.equal(afterDone.status, 409);
});