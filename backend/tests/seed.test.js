import test from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/lib/prisma.js';

test('seeded database satisfies brief minimums and data integrity', async () => {
  const [games, products, orders, details, logs] = await Promise.all([
    prisma.game.count(),
    prisma.produkTopUp.count(),
    prisma.pesanan.count(),
    prisma.detailPesanan.count(),
    prisma.logPesanan.count(),
  ]);

  assert.ok(games >= 4, `expected >=4 games, got ${games}`);
  assert.ok(products >= 12, `expected >=12 products, got ${products}`);
  assert.ok(orders >= 15, `expected >=15 orders, got ${orders}`);
  assert.ok(details > orders, 'expected multi-item orders');
  assert.ok(logs >= orders, 'expected at least 1 log per order');

  const statuses = await prisma.pesanan.groupBy({ by: ['status'], _count: true });
  assert.equal(statuses.length, 5, 'expected all 5 statuses present');
});

test.after(async () => {
  await prisma.$disconnect();
});