import crypto from 'node:crypto';
import prisma from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';

const VALID_PAYMENT_METHODS = new Set(['QRIS', 'TRANSFER_BANK', 'EWALLET']);

export const TRANSITION_RULES = {
  PROSES: {
    from: 'MENUNGGU',
    to: 'DIPROSES',
    stockDelta: -1,
    defaultNote: 'Stok diverifikasi & dikurangi, top-up diproses',
  },
  BATALKAN: {
    from: 'MENUNGGU',
    to: 'DIBATALKAN',
    stockDelta: 0,
    defaultNote: 'Pesanan dibatalkan sebelum diproses',
  },
  SELESAI: {
    from: 'DIPROSES',
    to: 'SELESAI',
    stockDelta: 0,
    defaultNote: 'Top-up selesai dikirim ke akun tujuan',
  },
  REFUND: {
    from: 'DIPROSES',
    to: 'REFUND',
    stockDelta: 1,
    defaultNote: 'Pesanan direfund dan stok dikembalikan',
  },
};

export const ORDER_DETAIL_INCLUDE = {
  items: {
    orderBy: { id: 'asc' },
    include: { produk: { include: { game: true } } },
  },
  logs: { orderBy: { createdAt: 'desc' } },
};

// Dipakai juga oleh Anggota 2 di GET /api/orders/:id
export function getAllowedActions(status) {
  return Object.entries(TRANSITION_RULES)
    .filter(([, rule]) => rule.from === status)
    .map(([action]) => action);
}

function formatOrder(order) {
  return { ...order, allowedActions: getAllowedActions(order.status) };
}

function generateOrderCode() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TOP-${date}-${rand}`;
}

export async function createOrder(payload) {
  const { namaPembeli, kontakPembeli, metodeBayar, catatan, items } = payload ?? {};

  if (typeof namaPembeli !== 'string' || !namaPembeli.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Nama pembeli wajib diisi');
  }
  if (typeof kontakPembeli !== 'string' || !kontakPembeli.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Kontak pembeli wajib diisi');
  }
  if (!VALID_PAYMENT_METHODS.has(metodeBayar)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Metode bayar tidak valid');
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Pesanan wajib memuat minimal 1 item');
  }

  const seenProdukIds = new Set();
  const normalizedItems = items.map((item, idx) => {
    const produkId = Number(item?.produkId);
    const jumlah = Number(item?.jumlah);
    const gameUserId = typeof item?.gameUserId === 'string' ? item.gameUserId.trim() : '';
    const gameZoneId = typeof item?.gameZoneId === 'string' && item.gameZoneId.trim()
      ? item.gameZoneId.trim()
      : null;

    if (!Number.isInteger(produkId) || produkId <= 0) {
      throw new AppError(400, 'VALIDATION_ERROR', `Item #${idx + 1}: produkId tidak valid`);
    }
    if (!Number.isInteger(jumlah) || jumlah < 1) {
      throw new AppError(400, 'VALIDATION_ERROR', `Item #${idx + 1}: jumlah minimal 1 (bilangan bulat)`);
    }
    if (!gameUserId) {
      throw new AppError(400, 'VALIDATION_ERROR', `Item #${idx + 1}: gameUserId wajib diisi`);
    }
    if (seenProdukIds.has(produkId)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Produk yang sama tidak boleh duplikat dalam satu pesanan; gabungkan jumlahnya'
      );
    }
    seenProdukIds.add(produkId);
    return { produkId, jumlah, gameUserId, gameZoneId };
  });

  const products = await prisma.produkTopUp.findMany({
    where: { id: { in: [...seenProdukIds] } },
    include: { game: true },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  const detailRows = normalizedItems.map((item) => {
    const produk = productMap.get(item.produkId);
    if (!produk) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', `Produk dengan id ${item.produkId} tidak ditemukan`);
    }
    if (!produk.aktif || !produk.game.aktif) {
      throw new AppError(409, 'PRODUCT_INACTIVE', `Produk "${produk.nama}" sedang tidak tersedia`);
    }
    if (produk.stok < item.jumlah) {
      throw new AppError(
        409,
        'INSUFFICIENT_STOCK',
        `Stok "${produk.nama}" tidak mencukupi (diminta ${item.jumlah}, tersedia ${produk.stok})`,
        { produkId: produk.id, namaProduk: produk.nama, diminta: item.jumlah, tersedia: produk.stok }
      );
    }
    return {
      produkId: produk.id,
      gameUserId: item.gameUserId,
      gameZoneId: item.gameZoneId,
      jumlah: item.jumlah,
      hargaSatuan: produk.harga,
      subtotal: produk.harga * item.jumlah,
    };
  });

  const totalHarga = detailRows.reduce((sum, row) => sum + row.subtotal, 0);

  const created = await prisma.$transaction(
    async (tx) =>
      tx.pesanan.create({
        data: {
          kodePesanan: generateOrderCode(),
          namaPembeli: namaPembeli.trim(),
          kontakPembeli: kontakPembeli.trim(),
          metodeBayar,
          status: 'MENUNGGU',
          totalHarga,
          catatan: typeof catatan === 'string' && catatan.trim() ? catatan.trim() : null,
          items: { create: detailRows },
          logs: {
            create: {
              statusSebelum: null,
              statusSesudah: 'MENUNGGU',
              aksi: 'BUAT_PESANAN',
              keterangan: 'Pesanan dibuat dari etalase',
            },
          },
        },
        include: ORDER_DETAIL_INCLUDE,
      }),
    { timeout: 10_000 }
  );

  return formatOrder(created);
}

export async function transitionOrderStatus(orderId, { action, keterangan } = {}) {
  const rule = TRANSITION_RULES[action];
  if (!rule) {
    throw new AppError(
      400,
      'INVALID_ACTION',
      `Aksi tidak valid. Pilihan: ${Object.keys(TRANSITION_RULES).join(', ')}`
    );
  }

  const updatedOrder = await prisma.$transaction(
    async (tx) => {
      // Aturan Bisnis 1 & 3: conditional atomic update mencegah transisi ilegal & aksi ganda paralel
      const statusUpdate = await tx.pesanan.updateMany({
        where: { id: orderId, status: rule.from },
        data: { status: rule.to },
      });

      if (statusUpdate.count === 0) {
        const existing = await tx.pesanan.findUnique({
          where: { id: orderId },
          select: { id: true, status: true },
        });
        if (!existing) {
          throw new AppError(404, 'ORDER_NOT_FOUND', `Pesanan dengan id ${orderId} tidak ditemukan`);
        }
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Aksi ${action} tidak diizinkan untuk pesanan berstatus ${existing.status}`
        );
      }

      // Aturan Bisnis 2: cek & ubah stok semua item secara atomik (urut produkId ASC agar bebas deadlock)
      if (rule.stockDelta !== 0) {
        const items = await tx.detailPesanan.findMany({
          where: { pesananId: orderId },
          orderBy: { produkId: 'asc' },
        });

        for (const item of items) {
          if (rule.stockDelta < 0) {
            const dec = await tx.produkTopUp.updateMany({
              where: { id: item.produkId, stok: { gte: item.jumlah } },
              data: { stok: { decrement: item.jumlah } },
            });
            if (dec.count === 0) {
              const current = await tx.produkTopUp.findUnique({
                where: { id: item.produkId },
                select: { id: true, nama: true, stok: true },
              });
              // Lempar error di dalam $transaction -> Prisma otomatis ROLLBACK semua perubahan
              throw new AppError(
                409,
                'INSUFFICIENT_STOCK',
                `Stok "${current?.nama ?? 'produk'}" tidak mencukupi (diminta ${item.jumlah}, tersedia ${current?.stok ?? 0})`,
                {
                  produkId: item.produkId,
                  namaProduk: current?.nama,
                  diminta: item.jumlah,
                  tersedia: current?.stok ?? 0,
                }
              );
            }
          } else {
            await tx.produkTopUp.update({
              where: { id: item.produkId },
              data: { stok: { increment: item.jumlah } },
            });
          }
        }
      }

      // Pencatatan log di transaksi yang sama
      const note =
        typeof keterangan === 'string' && keterangan.trim() ? keterangan.trim() : rule.defaultNote;

      await tx.logPesanan.create({
        data: {
          pesananId: orderId,
          statusSebelum: rule.from,
          statusSesudah: rule.to,
          aksi: action,
          keterangan: note,
        },
      });

      return tx.pesanan.findUnique({
        where: { id: orderId },
        include: ORDER_DETAIL_INCLUDE,
      });
    },
    { timeout: 10_000 }
  );

  return formatOrder(updatedOrder);
}

export async function deleteOrder(orderId) {
  const existing = await prisma.pesanan.findUnique({
    where: { id: orderId },
    select: { id: true, kodePesanan: true, status: true },
  });
  if (!existing) {
    throw new AppError(404, 'ORDER_NOT_FOUND', `Pesanan dengan id ${orderId} tidak ditemukan`);
  }

  const deleted = await prisma.pesanan.deleteMany({
    where: { id: orderId, status: { in: ['MENUNGGU', 'DIBATALKAN'] } },
  });
  if (deleted.count === 0) {
    throw new AppError(
      409,
      'ORDER_NOT_DELETABLE',
      `Pesanan berstatus ${existing.status} tidak dapat dihapus demi menjaga konsistensi stok dan log`
    );
  }

  return { id: existing.id, kodePesanan: existing.kodePesanan };
}