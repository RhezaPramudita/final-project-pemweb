import { Router } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../lib/prisma.js';
import { asyncHandler } from '../lib/errors.js';
import {
  VALID_ORDER_STATUSES,
  parseOrderFilters,
  buildOrderWhere,
} from '../services/orderQuery.js';

const router = Router();

const LOW_STOCK_THRESHOLD = 5;

async function aggregateByGame(filters) {
  const sqlConditions = [];

  if (filters.status) {
    sqlConditions.push(Prisma.sql`p."status" = ${filters.status}::"StatusPesanan"`);
  }

  if (filters.gameId) {
    sqlConditions.push(Prisma.sql`pr."gameId" = ${filters.gameId}`);
  }

  if (filters.search) {
    sqlConditions.push(Prisma.sql`(
      STRPOS(LOWER(p."kodePesanan"), LOWER(${filters.search})) > 0
      OR STRPOS(LOWER(p."namaPembeli"), LOWER(${filters.search})) > 0
      OR EXISTS (
        SELECT 1
        FROM "DetailPesanan" dp2
        WHERE dp2."pesananId" = p."id"
          AND STRPOS(LOWER(dp2."gameUserId"), LOWER(${filters.search})) > 0
      )
    )`);
  }

  const whereSql =
    sqlConditions.length > 0
      ? Prisma.sql`WHERE ${Prisma.join(sqlConditions, ' AND ')}`
      : Prisma.empty;

  const rows = await prisma.$queryRaw(Prisma.sql`
    SELECT
      g."id" AS "gameId",
      g."nama" AS "namaGame",
      COUNT(DISTINCT dp."pesananId") AS "jumlahPesanan",
      COALESCE(SUM(dp."jumlah"), 0) AS "totalUnit",
      COALESCE(SUM(dp."subtotal"), 0) AS "totalNominal"
    FROM "DetailPesanan" dp
    INNER JOIN "Pesanan" p ON p."id" = dp."pesananId"
    INNER JOIN "ProdukTopUp" pr ON pr."id" = dp."produkId"
    INNER JOIN "Game" g ON g."id" = pr."gameId"
    ${whereSql}
    GROUP BY g."id", g."nama"
    ORDER BY "totalNominal" DESC, g."nama" ASC
  `);

  return rows.map((row) => ({
    gameId: Number(row.gameId),
    namaGame: row.namaGame,
    jumlahPesanan: Number(row.jumlahPesanan),
    totalUnit: Number(row.totalUnit),
    totalNominal: Number(row.totalNominal),
  }));
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const filters = parseOrderFilters(req.query);
    const orderWhere = buildOrderWhere(filters);

    const [statusGroups, byGame, lowStockProducts] = await Promise.all([
      prisma.pesanan.groupBy({
        by: ['status'],
        where: orderWhere,
        _count: { _all: true },
        _sum: { totalHarga: true },
      }),
      aggregateByGame(filters),
      prisma.produkTopUp.findMany({
        where: {
          aktif: true,
          game: { aktif: true },
          stok: { lte: LOW_STOCK_THRESHOLD },
        },
        orderBy: [{ stok: 'asc' }, { nama: 'asc' }, { id: 'asc' }],
        include: {
          game: {
            select: { id: true, nama: true, kode: true },
          },
        },
      }),
    ]);

    const statusMap = new Map(statusGroups.map((row) => [row.status, row]));

    const byStatus = VALID_ORDER_STATUSES.map((status) => {
      const row = statusMap.get(status);
      return {
        status,
        jumlahPesanan: row?._count?._all ?? 0,
        totalNominal: Number(row?._sum?.totalHarga ?? 0),
      };
    });

    const totalPesanan = byStatus.reduce((sum, item) => sum + item.jumlahPesanan, 0);
    const totalNominalFilter = byStatus.reduce((sum, item) => sum + item.totalNominal, 0);
    const totalOmzetSelesai = Number(statusMap.get('SELESAI')?._sum?.totalHarga ?? 0);
    const pesananMenunggu = statusMap.get('MENUNGGU')?._count?._all ?? 0;
    const pesananDiproses = statusMap.get('DIPROSES')?._count?._all ?? 0;

    res.json({
      data: {
        totals: {
          totalPesanan,
          totalOmzetSelesai,
          totalNominalFilter,
          pesananMenunggu,
          pesananDiproses,
        },
        byStatus,
        byGame,
        lowStockProducts,
        updatedAt: new Date().toISOString(),
      },
    });
  })
);

export default router;
