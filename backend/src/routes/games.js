import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { AppError, asyncHandler } from '../lib/errors.js';

const router = Router();

function parseGameId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ID game harus bilangan bulat positif');
  }
  return id;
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

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const aktif = parseOptionalBooleanQuery(req.query.aktif, 'aktif');
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where = {};
    if (aktif !== undefined) {
      where.aktif = aktif;
    }
    if (search) {
      where.OR = [
        { nama: { contains: search, mode: 'insensitive' } },
        { kode: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
      ];
    }

    const games = await prisma.game.findMany({
      where,
      orderBy: [{ nama: 'asc' }, { id: 'asc' }],
      include: {
        _count: { select: { produk: true } },
      },
    });

    res.json({ data: games });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseGameId(req.params.id);
    const game = await prisma.game.findUnique({
      where: { id },
      include: {
        _count: { select: { produk: true } },
        produk: { orderBy: [{ harga: 'asc' }, { id: 'asc' }] },
      },
    });

    if (!game) {
      throw new AppError(404, 'GAME_NOT_FOUND', `Game dengan id ${id} tidak ditemukan`);
    }

    res.json({ data: game });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { nama, kode, deskripsi, aktif } = req.body ?? {};

    if (typeof nama !== 'string' || !nama.trim()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Nama game wajib diisi');
    }
    if (typeof kode !== 'string' || !kode.trim()) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Kode game wajib diisi');
    }
    if (deskripsi !== undefined && deskripsi !== null && typeof deskripsi !== 'string') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Deskripsi game harus berupa teks');
    }
    if (aktif !== undefined && typeof aktif !== 'boolean') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Field aktif harus berupa boolean');
    }

    const cleanNama = nama.trim();
    const slug = slugify(cleanNama);
    if (!slug) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Nama game harus memuat huruf atau angka');
    }

    try {
      const created = await prisma.game.create({
        data: {
          nama: cleanNama,
          slug,
          kode: kode.trim().toUpperCase(),
          deskripsi: typeof deskripsi === 'string' && deskripsi.trim() ? deskripsi.trim() : null,
          aktif: aktif ?? true,
        },
        include: {
          _count: { select: { produk: true } },
        },
      });
      res.status(201).json({ data: created });
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new AppError(
          409,
          'DUPLICATE_GAME',
          `Game "${cleanNama}" sudah terdaftar (nama atau slug duplikat)`
        );
      }
      throw err;
    }
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseGameId(req.params.id);
    const { nama, kode, deskripsi, aktif } = req.body ?? {};

    const existing = await prisma.game.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'GAME_NOT_FOUND', `Game dengan id ${id} tidak ditemukan`);
    }

    const data = {};

    if (nama !== undefined) {
      if (typeof nama !== 'string' || !nama.trim()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Nama game tidak boleh kosong');
      }
      const cleanNama = nama.trim();
      const slug = slugify(cleanNama);
      if (!slug) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Nama game harus memuat huruf atau angka');
      }
      data.nama = cleanNama;
      data.slug = slug;
    }

    if (kode !== undefined) {
      if (typeof kode !== 'string' || !kode.trim()) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Kode game tidak boleh kosong');
      }
      data.kode = kode.trim().toUpperCase();
    }

    if (deskripsi !== undefined) {
      if (deskripsi !== null && typeof deskripsi !== 'string') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Deskripsi game harus berupa teks');
      }
      data.deskripsi = typeof deskripsi === 'string' && deskripsi.trim() ? deskripsi.trim() : null;
    }

    if (aktif !== undefined) {
      if (typeof aktif !== 'boolean') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Field aktif harus berupa boolean');
      }
      data.aktif = aktif;
    }

    if (Object.keys(data).length === 0) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Minimal satu field game harus diisi untuk diubah');
    }

    try {
      const updated = await prisma.game.update({
        where: { id },
        data,
        include: {
          _count: { select: { produk: true } },
        },
      });
      res.json({ data: updated });
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new AppError(
          409,
          'DUPLICATE_GAME',
          `Game "${data.nama ?? existing.nama}" sudah terdaftar (nama atau slug duplikat)`
        );
      }
      throw err;
    }
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseGameId(req.params.id);

    const existing = await prisma.game.findUnique({
      where: { id },
      include: { _count: { select: { produk: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'GAME_NOT_FOUND', `Game dengan id ${id} tidak ditemukan`);
    }

    if (existing._count.produk > 0) {
      throw new AppError(
        409,
        'GAME_HAS_PRODUCTS',
        `Game "${existing.nama}" tidak dapat dihapus karena masih memiliki ${existing._count.produk} produk top-up. Nonaktifkan game sebagai gantinya.`,
        { gameId: id, jumlahProduk: existing._count.produk }
      );
    }

    try {
      await prisma.game.delete({ where: { id } });
      res.json({ data: { id: existing.id, nama: existing.nama } });
    } catch (err) {
      if (err?.code === 'P2003') {
        throw new AppError(
          409,
          'GAME_HAS_PRODUCTS',
          `Game "${existing.nama}" tidak dapat dihapus karena masih memiliki produk top-up. Nonaktifkan game sebagai gantinya.`,
          { gameId: id }
        );
      }
      throw err;
    }
  })
);

export default router;
