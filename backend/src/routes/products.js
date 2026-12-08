import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';

const router = Router();

function parseProductId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ID produk harus bilangan bulat positif');
  }
  return id;
}

function parseStrictInt(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value.trim());
    return Number.isInteger(n) ? n : null;
  }
  return null;
}

function parseOptionalBooleanQuery(raw, fieldName) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return undefined;
  }
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new AppError(400, 'VALIDATION_ERROR', `Filter ${fieldName} harus bernilai true atau false`);
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const rawGameId = typeof req.query.gameId === 'string' ? req.query.gameId.trim() : '';
    const aktif = parseOptionalBooleanQuery(req.query.aktif, 'aktif');
    const onlyInStock = parseOptionalBooleanQuery(req.query.onlyInStock, 'onlyInStock');
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where = {};

    if (rawGameId) {
      const gameId = parseStrictInt(rawGameId);
      if (gameId === null || gameId <= 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Filter gameId harus bilangan bulat positif');
      }
      where.gameId = gameId;
    }

    if (aktif !== undefined) {
      where.aktif = aktif;
    }

    if (onlyInStock === true) {
      where.stok = { gt: 0 };
    }

    if (search) {
      where.OR = [
        { nama: { contains: search, mode: 'insensitive' } },
        { game: { nama: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const products = await prisma.produkTopUp.findMany({
      where,
      orderBy: [{ gameId: 'asc' }, { harga: 'asc' }, { id: 'asc' }],
      include: {
        game: true,
        _count: { select: { detailPesanan: true } },
      },
    });

    res.json({ data: products });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseProductId(req.params.id);
    const product = await prisma.produkTopUp.findUnique({
      where: { id },
      include: {
        game: true,
        _count: { select: { detailPesanan: true } },
      },
    });

    if (!product) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', `Produk dengan id ${id} tidak ditemukan`);
    }

    res.json({ data: product });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { gameId: rawGameId, nama, harga: rawHarga, stok: rawStok, aktif } = req.body ?? {};

    const gameId = parseStrictInt(rawGameId);
    if (gameId === null || gameId <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'gameId wajib berupa bilangan bulat positif');
    }
    if (typeof nama !== 'string' || !nama.trim()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Nama produk wajib diisi');
    }

    const harga = parseStrictInt(rawHarga);
    if (harga === null || harga <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Harga produk wajib bilangan bulat lebih dari 0');
    }

    const stok = parseStrictInt(rawStok);
    if (stok === null || stok < 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Stok produk wajib bilangan bulat minimal 0');
    }

    if (aktif !== undefined && typeof aktif !== 'boolean') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Field aktif harus berupa boolean');
    }

    const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } });
    if (!game) {
      throw new AppError(404, 'GAME_NOT_FOUND', `Game dengan id ${gameId} tidak ditemukan`);
    }

    const created = await prisma.produkTopUp.create({
      data: {
        gameId,
        nama: nama.trim(),
        harga,
        stok,
        aktif: aktif ?? true,
      },
      include: {
        game: true,
        _count: { select: { detailPesanan: true } },
      },
    });

    res.status(201).json({ data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseProductId(req.params.id);
    const { gameId: rawGameId, nama, harga: rawHarga, stok: rawStok, aktif } = req.body ?? {};

    const existing = await prisma.produkTopUp.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', `Produk dengan id ${id} tidak ditemukan`);
    }

    const data = {};

    if (rawGameId !== undefined) {
      const gameId = parseStrictInt(rawGameId);
      if (gameId === null || gameId <= 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'gameId wajib berupa bilangan bulat positif');
      }
      const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } });
      if (!game) {
        throw new AppError(404, 'GAME_NOT_FOUND', `Game dengan id ${gameId} tidak ditemukan`);
      }
      data.gameId = gameId;
    }

    if (nama !== undefined) {
      if (typeof nama !== 'string' || !nama.trim()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Nama produk tidak boleh kosong');
      }
      data.nama = nama.trim();
    }

    if (rawHarga !== undefined) {
      const harga = parseStrictInt(rawHarga);
      if (harga === null || harga <= 0) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Harga produk wajib bilangan bulat lebih dari 0'
        );
      }
      data.harga = harga;
    }

    if (rawStok !== undefined) {
      const stok = parseStrictInt(rawStok);
      if (stok === null || stok < 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Stok produk wajib bilangan bulat minimal 0');
      }
      data.stok = stok;
    }

    if (aktif !== undefined) {
      if (typeof aktif !== 'boolean') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Field aktif harus berupa boolean');
      }
      data.aktif = aktif;
    }

    if (Object.keys(data).length === 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Minimal satu field produk harus diisi untuk diubah'
      );
    }

    const updated = await prisma.produkTopUp.update({
      where: { id },
      data,
      include: {
        game: true,
        _count: { select: { detailPesanan: true } },
      },
    });

    res.json({ data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseProductId(req.params.id);

    const existing = await prisma.produkTopUp.findUnique({
      where: { id },
      include: { _count: { select: { detailPesanan: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', `Produk dengan id ${id} tidak ditemukan`);
    }

    if (existing._count.detailPesanan > 0) {
      throw new AppError(
        409,
        'PRODUCT_IN_ORDERS',
        `Produk "${existing.nama}" tidak dapat dihapus karena pernah dipesan (${existing._count.detailPesanan} item pesanan). Nonaktifkan produk sebagai gantinya.`,
        { produkId: id, jumlahDetailPesanan: existing._count.detailPesanan }
      );
    }

    try {
      await prisma.produkTopUp.delete({ where: { id } });
      res.json({ data: { id: existing.id, nama: existing.nama } });
    } catch (err) {
      if (err?.code === 'P2003') {
        throw new AppError(
          409,
          'PRODUCT_IN_ORDERS',
          `Produk "${existing.nama}" tidak dapat dihapus karena pernah dipesan. Nonaktifkan produk sebagai gantinya.`,
          { produkId: id }
        );
      }
      throw err;
    }
  })
);

export default router;
