import prisma from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { ORDER_DETAIL_INCLUDE, getAllowedActions } from './orderTransaction.js';

export const VALID_ORDER_STATUSES = [
  'MENUNGGU',
  'DIPROSES',
  'SELESAI',
  'DIBATALKAN',
  'REFUND',
];

const VALID_STATUS_SET = new Set(VALID_ORDER_STATUSES);
const VALID_SORT_FIELDS = new Set(['createdAt', 'totalHarga', 'status']);
const VALID_SORT_ORDERS = new Set(['asc', 'desc']);
const DELETABLE_STATUSES = new Set(['MENUNGGU', 'DIBATALKAN']);

function cleanString(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

export function parseOrderFilters(query = {}) {
  const search = cleanString(query.search);
  const rawStatus = cleanString(query.status);
  const rawGameId = cleanString(query.gameId);

  let status = null;
  if (rawStatus) {
    const normalizedStatus = rawStatus.toUpperCase();
    if (!VALID_STATUS_SET.has(normalizedStatus)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Filter status tidak valid. Pilihan: ${VALID_ORDER_STATUSES.join(', ')}`
      );
    }
    status = normalizedStatus;
  }

  let gameId = null;
  if (rawGameId) {
    const parsed = Number(rawGameId);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Filter gameId harus bilangan bulat positif');
    }
    gameId = parsed;
  }

  return { search, status, gameId };
}

export function buildOrderWhere({ search, status, gameId }) {
  const conditions = [];

  if (status) {
    conditions.push({ status });
  }

  if (gameId) {
    conditions.push({
      items: {
        some: {
          produk: { gameId },
        },
      },
    });
  }

  if (search) {
    conditions.push({
      OR: [
        { kodePesanan: { contains: search, mode: 'insensitive' } },
        { namaPembeli: { contains: search, mode: 'insensitive' } },
        {
          items: {
            some: {
              gameUserId: { contains: search, mode: 'insensitive' },
            },
          },
        },
      ],
    });
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}

function parseListOptions(query = {}) {
  const filters = parseOrderFilters(query);

  const rawSortBy = cleanString(query.sortBy);
  const sortBy = rawSortBy || 'createdAt';
  if (!VALID_SORT_FIELDS.has(sortBy)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Parameter sortBy tidak valid. Pilihan: createdAt, totalHarga, status'
    );
  }

  const rawSortOrder = cleanString(query.sortOrder).toLowerCase();
  const sortOrder = rawSortOrder || 'desc';
  if (!VALID_SORT_ORDERS.has(sortOrder)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Parameter sortOrder harus asc atau desc');
  }

  const rawPage = cleanString(query.page);
  const page = rawPage ? Number(rawPage) : 1;
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Parameter page harus bilangan bulat minimal 1');
  }

  const rawLimit = cleanString(query.limit);
  const limit = rawLimit ? Number(rawLimit) : 10;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Parameter limit harus bilangan bulat antara 1 sampai 50'
    );
  }

  return { filters, sortBy, sortOrder, page, limit };
}

export async function listOrders(query = {}) {
  const { filters, sortBy, sortOrder, page, limit } = parseListOptions(query);
  const where = buildOrderWhere(filters);
  const skip = (page - 1) * limit;

  const [totalItems, orders] = await Promise.all([
    prisma.pesanan.count({ where }),
    prisma.pesanan.findMany({
      where,
      orderBy: [{ [sortBy]: sortOrder }, { id: 'desc' }],
      skip,
      take: limit,
      include: {
        items: {
          orderBy: { id: 'asc' },
          select: {
            jumlah: true,
            produk: {
              select: {
                game: {
                  select: { id: true, nama: true },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const data = orders.map(({ items, ...order }) => {
    const gameNames = [];
    const seenGames = new Set();
    let totalUnit = 0;

    for (const item of items) {
      totalUnit += item.jumlah;
      const gameName = item.produk?.game?.nama;
      if (gameName && !seenGames.has(gameName)) {
        seenGames.add(gameName);
        gameNames.push(gameName);
      }
    }

    return {
      ...order,
      jumlahItem: items.length,
      totalUnit,
      games: gameNames,
      allowedActions: getAllowedActions(order.status),
      canDelete: DELETABLE_STATUSES.has(order.status),
    };
  });

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    data,
    meta: { page, limit, totalItems, totalPages },
  };
}

export async function getOrderDetail(idOrCode) {
  const raw = cleanString(String(idOrCode ?? ''));
  if (!raw) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ID atau kode pesanan wajib diisi');
  }

  let order;
  if (/^\d+$/.test(raw)) {
    const id = Number(raw);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'ID pesanan harus bilangan bulat positif');
    }
    order = await prisma.pesanan.findUnique({
      where: { id },
      include: ORDER_DETAIL_INCLUDE,
    });
  } else {
    order = await prisma.pesanan.findFirst({
      where: { kodePesanan: { equals: raw, mode: 'insensitive' } },
      include: ORDER_DETAIL_INCLUDE,
    });
  }

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', `Pesanan "${raw}" tidak ditemukan`);
  }

  return {
    ...order,
    allowedActions: getAllowedActions(order.status),
  };
}
