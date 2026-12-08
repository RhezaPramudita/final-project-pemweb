import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/lib/prisma.js';
import { createApp } from '../src/app.js';

let server;
let baseUrl;
let runTag;
let gameA;
let gameB;
let prodA;
let prodB;
const createdOrderIds = [];

async function api(path) {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, body: await res.json() };
}

test.before(async () => {
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  runTag = `OQ${Date.now()}`;

  [gameA, gameB] = await Promise.all([
    prisma.game.create({
      data: { nama: `QueryGameA ${runTag}`, slug: `qga-${runTag.toLowerCase()}`, kode: 'QGA' },
    }),
    prisma.game.create({
      data: { nama: `QueryGameB ${runTag}`, slug: `qgb-${runTag.toLowerCase()}`, kode: 'QGB' },
    }),
  ]);

  [prodA, prodB] = await Promise.all([
    prisma.produkTopUp.create({
      data: { gameId: gameA.id, nama: 'Pack A', harga: 25000, stok: 50 },
    }),
    prisma.produkTopUp.create({
      data: { gameId: gameB.id, nama: 'Pack B', harga: 100000, stok: 50 },
    }),
  ]);

  const fixtures = [
    {
      kodePesanan: `TOP-${runTag}-01`,
      namaPembeli: `Alpha ${runTag}`,
      status: 'MENUNGGU',
      createdAt: new Date('2026-12-01T10:00:00Z'),
      items: [{ produk: prodA, jumlah: 1, gameUserId: `UID-ALPHA-${runTag}` }],
    },
    {
      kodePesanan: `TOP-${runTag}-02`,
      namaPembeli: `Beta ${runTag}`,
      status: 'SELESAI',
      createdAt: new Date('2026-12-02T10:00:00Z'),
      items: [
        { produk: prodA, jumlah: 2, gameUserId: `UID-BETA-${runTag}` },
        { produk: prodB, jumlah: 1, gameUserId: `RIOT-BETA#${runTag}` },
      ],
    },
    {
      kodePesanan: `TOP-${runTag}-03`,
      namaPembeli: `Gamma ${runTag}`,
      status: 'DIPROSES',
      createdAt: new Date('2026-12-03T10:00:00Z'),
      items: [{ produk: prodB, jumlah: 2, gameUserId: `RIOT-GAMMA#${runTag}` }],
    },
  ];

  const created = await Promise.all(
    fixtures.map((f) => {
      const detailRows = f.items.map((item) => ({
        produkId: item.produk.id,
        gameUserId: item.gameUserId,
        gameZoneId: null,
        jumlah: item.jumlah,
        hargaSatuan: item.produk.harga,
        subtotal: item.produk.harga * item.jumlah,
      }));
      const totalHarga = detailRows.reduce((sum, r) => sum + r.subtotal, 0);
      return prisma.pesanan.create({
        data: {
          kodePesanan: f.kodePesanan,
          namaPembeli: f.namaPembeli,
          kontakPembeli: '08123456',
          metodeBayar: 'QRIS',
          status: f.status,
          totalHarga,
          createdAt: f.createdAt,
          items: { create: detailRows },
          logs: {
            create: {
              statusSebelum: null,
              statusSesudah: f.status,
              aksi: 'BUAT_PESANAN',
              keterangan: 'Fixture test',
              createdAt: f.createdAt,
            },
          },
        },
      });
    })
  );

  createdOrderIds.push(...created.map((o) => o.id));
});

test.after(async () => {
  try {
    if (createdOrderIds.length > 0) {
      await prisma.pesanan.deleteMany({ where: { id: { in: createdOrderIds } } });
    }
    await prisma.produkTopUp.deleteMany({ where: { gameId: { in: [gameA.id, gameB.id] } } });
    await prisma.game.deleteMany({ where: { id: { in: [gameA.id, gameB.id] } } });
  } finally {
    server.close();
    await prisma.$disconnect();
  }
});

test('GET /api/orders supports search (kodePesanan, namaPembeli, gameUserId), filters, sorting, and pagination', async () => {
  // Search by kodePesanan (case-insensitive)
  const byCode = await api(`/api/orders?search=${encodeURIComponent(`top-${runTag.toLowerCase()}-02`)}`);
  assert.equal(byCode.status, 200);
  assert.equal(byCode.body.meta.totalItems, 1);
  assert.equal(byCode.body.data[0].kodePesanan, `TOP-${runTag}-02`);
  assert.equal(byCode.body.data[0].jumlahItem, 2);
  assert.equal(byCode.body.data[0].totalUnit, 3);
  assert.equal(byCode.body.data[0].games.length, 2);

  // Search by gameUserId
  const byGameUser = await api(`/api/orders?search=${encodeURIComponent(`riot-gamma#${runTag}`)}`);
  assert.equal(byGameUser.status, 200);
  assert.equal(byGameUser.body.meta.totalItems, 1);
  assert.equal(byGameUser.body.data[0].kodePesanan, `TOP-${runTag}-03`);

  // Filter by gameId + status
  const byGameAndStatus = await api(
    `/api/orders?search=${encodeURIComponent(runTag)}&gameId=${gameB.id}&status=SELESAI`
  );
  assert.equal(byGameAndStatus.status, 200);
  assert.equal(byGameAndStatus.body.meta.totalItems, 1);
  assert.equal(byGameAndStatus.body.data[0].kodePesanan, `TOP-${runTag}-02`);

  // Sort by totalHarga asc & pagination limit=2
  const page1 = await api(
    `/api/orders?search=${encodeURIComponent(runTag)}&sortBy=totalHarga&sortOrder=asc&page=1&limit=2`
  );
  const page2 = await api(
    `/api/orders?search=${encodeURIComponent(runTag)}&sortBy=totalHarga&sortOrder=asc&page=2&limit=2`
  );
  assert.equal(page1.status, 200);
  assert.equal(page2.status, 200);
  assert.deepEqual(page1.body.meta, { page: 1, limit: 2, totalItems: 3, totalPages: 2 });
  assert.equal(page1.body.data.length, 2);
  assert.equal(page2.body.data.length, 1);
  assert.deepEqual(
    [...page1.body.data, ...page2.body.data].map((o) => o.totalHarga),
    [25000, 150000, 200000]
  );

  // Invalid query parameters -> 400
  const badStatus = await api('/api/orders?status=TIDAK_ADA');
  const badLimit = await api('/api/orders?limit=99');
  const badSort = await api('/api/orders?sortBy=invalid');
  assert.equal(badStatus.status, 400);
  assert.equal(badLimit.status, 400);
  assert.equal(badSort.status, 400);
});

test('GET /api/orders/:id supports numeric ID and kodePesanan lookup with allowedActions', async () => {
  const orderId = createdOrderIds[0]; // MENUNGGU

  const byId = await api(`/api/orders/${orderId}`);
  assert.equal(byId.status, 200);
  assert.equal(byId.body.data.id, orderId);
  assert.deepEqual(byId.body.data.allowedActions, ['PROSES', 'BATALKAN']);
  assert.equal(byId.body.data.items.length, 1);
  assert.equal(byId.body.data.items[0].produk.game.id, gameA.id);
  assert.equal(byId.body.data.logs.length, 1);

  // Lookup dengan kodePesanan (case-insensitive)
  const byCode = await api(`/api/orders/${encodeURIComponent(`top-${runTag.toLowerCase()}-02`)}`);
  assert.equal(byCode.status, 200);
  assert.equal(byCode.body.data.status, 'SELESAI');
  assert.deepEqual(byCode.body.data.allowedActions, []);

  // Not found -> 404
  const missing = await api('/api/orders/TOP-TIDAK-ADA-999999');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'ORDER_NOT_FOUND');
});
