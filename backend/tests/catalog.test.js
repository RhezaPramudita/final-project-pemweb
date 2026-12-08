import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/lib/prisma.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
const createdGameIds = [];
const createdProductIds = [];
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
});

test.after(async () => {
  try {
    if (createdOrderIds.length > 0) {
      await prisma.pesanan.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    if (createdProductIds.length > 0) {
      await prisma.produkTopUp.deleteMany({ where: { id: { in: createdProductIds } } });
    }
    if (createdGameIds.length > 0) {
      await prisma.game.deleteMany({ where: { id: { in: createdGameIds } } });
    }
  } finally {
    server.close();
    await prisma.$disconnect();
  }
});

test('GET /api/options returns games (including aktif flag), 5 statuses, and 3 payment methods', async () => {
  const tag = `Opt-${Date.now()}`;
  const activeRes = await api('/api/games', {
    method: 'POST',
    body: { nama: `Active ${tag}`, kode: 'ACT', aktif: true },
  });
  const inactiveRes = await api('/api/games', {
    method: 'POST',
    body: { nama: `Inactive ${tag}`, kode: 'INA', aktif: false },
  });
  assert.equal(activeRes.status, 201);
  assert.equal(inactiveRes.status, 201);
  createdGameIds.push(activeRes.body.data.id, inactiveRes.body.data.id);

  const opts = await api('/api/options');
  assert.equal(opts.status, 200);
  assert.equal(opts.body.data.statuses.length, 5);
  assert.equal(opts.body.data.paymentMethods.length, 3);

  const foundActive = opts.body.data.games.find((g) => g.id === activeRes.body.data.id);
  const foundInactive = opts.body.data.games.find((g) => g.id === inactiveRes.body.data.id);
  assert.equal(foundActive?.aktif, true);
  assert.equal(foundInactive?.aktif, false);
});

test('CRUD /api/games validates input, generates slug, rejects duplicate & delete with products (409)', async () => {
  const tag = `CatGame-${Date.now()}`;

  // Validasi body kosong
  const bad = await api('/api/games', { method: 'POST', body: { nama: '', kode: '' } });
  assert.equal(bad.status, 400);

  // Create game
  const created = await api('/api/games', {
    method: 'POST',
    body: {
      nama: `Honor of ${tag}`,
      kode: 'hok',
      deskripsi: 'Voucher resmi',
    },
  });
  assert.equal(created.status, 201);
  const game = created.body.data;
  createdGameIds.push(game.id);
  assert.equal(game.kode, 'HOK');
  assert.equal(game.slug, `honor-of-${tag.toLowerCase()}`);
  assert.equal(game.aktif, true);

  // Duplikat nama/slug -> 409
  const dup = await api('/api/games', {
    method: 'POST',
    body: { nama: `Honor of ${tag}`, kode: 'HOK2' },
  });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.error.code, 'DUPLICATE_GAME');

  // Filter GET /api/games?search=&aktif=
  const searched = await api(`/api/games?search=${encodeURIComponent(tag)}&aktif=true`);
  assert.equal(searched.status, 200);
  assert.equal(searched.body.data.length, 1);
  assert.equal(searched.body.data[0].id, game.id);

  // Update game (ubah nama, deskripsi, dan nonaktifkan)
  const updated = await api(`/api/games/${game.id}`, {
    method: 'PUT',
    body: { aktif: false, deskripsi: 'Sementara nonaktif' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.aktif, false);
  assert.equal(updated.body.data.deskripsi, 'Sementara nonaktif');

  // Tambahkan 1 produk pada game -> DELETE game wajib ditolak 409
  const prod = await api('/api/products', {
    method: 'POST',
    body: { gameId: game.id, nama: '100 Tokens', harga: 15000, stok: 5 },
  });
  assert.equal(prod.status, 201);
  createdProductIds.push(prod.body.data.id);

  const blockedDelete = await api(`/api/games/${game.id}`, { method: 'DELETE' });
  assert.equal(blockedDelete.status, 409);
  assert.equal(blockedDelete.body.error.code, 'GAME_HAS_PRODUCTS');

  // Hapus produk dulu (belum pernah dipesan) -> lalu hapus game berhasil
  const delProd = await api(`/api/products/${prod.body.data.id}`, { method: 'DELETE' });
  assert.equal(delProd.status, 200);

  const delGame = await api(`/api/games/${game.id}`, { method: 'DELETE' });
  assert.equal(delGame.status, 200);
  assert.equal(delGame.body.data.id, game.id);
});

test('CRUD /api/products filters correctly, validates harga/stok, and protects ordered product (409)', async () => {
  const tag = `CatProd-${Date.now()}`;
  const gameRes = await api('/api/games', {
    method: 'POST',
    body: { nama: `Game ${tag}`, kode: 'GPD' },
  });
  assert.equal(gameRes.status, 201);
  const gameId = gameRes.body.data.id;
  createdGameIds.push(gameId);

  // Validasi harga <= 0 dan stok < 0
  const badPrice = await api('/api/products', {
    method: 'POST',
    body: { gameId, nama: 'Invalid', harga: 0, stok: 5 },
  });
  assert.equal(badPrice.status, 400);

  const badStock = await api('/api/products', {
    method: 'POST',
    body: { gameId, nama: 'Invalid', harga: 10000, stok: -1 },
  });
  assert.equal(badStock.status, 400);

  // Buat 2 produk: satu berstok, satu habis (stok 0)
  const p1 = await api('/api/products', {
    method: 'POST',
    body: { gameId, nama: `Paket Ready ${tag}`, harga: 25000, stok: 5 },
  });
  const p2 = await api('/api/products', {
    method: 'POST',
    body: { gameId, nama: `Paket Kosong ${tag}`, harga: 50000, stok: 0 },
  });
  assert.equal(p1.status, 201);
  assert.equal(p2.status, 201);
  createdProductIds.push(p1.body.data.id, p2.body.data.id);
  assert.equal(p1.body.data.game.id, gameId);

  // Filter onlyInStock=true
  const inStock = await api(`/api/products?gameId=${gameId}&onlyInStock=true`);
  assert.equal(inStock.status, 200);
  assert.equal(inStock.body.data.length, 1);
  assert.equal(inStock.body.data[0].id, p1.body.data.id);

  // Update harga & stok
  const updated = await api(`/api/products/${p1.body.data.id}`, {
    method: 'PUT',
    body: { harga: 30000, stok: 8 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.harga, 30000);
  assert.equal(updated.body.data.stok, 8);

  // Buat pesanan yang memakai p1 -> DELETE p1 wajib ditolak 409 PRODUCT_IN_ORDERS
  const orderRes = await api('/api/orders', {
    method: 'POST',
    body: {
      namaPembeli: `Pembeli ${tag}`,
      kontakPembeli: '081234',
      metodeBayar: 'QRIS',
      items: [{ produkId: p1.body.data.id, jumlah: 1, gameUserId: 'UID-100' }],
    },
  });
  assert.equal(orderRes.status, 201);
  createdOrderIds.push(orderRes.body.data.id);

  const blockedDelete = await api(`/api/products/${p1.body.data.id}`, { method: 'DELETE' });
  assert.equal(blockedDelete.status, 409);
  assert.equal(blockedDelete.body.error.code, 'PRODUCT_IN_ORDERS');

  // Produk yang belum pernah dipesan (p2) tetap bisa dihapus
  const okDelete = await api(`/api/products/${p2.body.data.id}`, { method: 'DELETE' });
  assert.equal(okDelete.status, 200);
});
