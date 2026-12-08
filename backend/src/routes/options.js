import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { asyncHandler } from '../lib/errors.js';

const router = Router();

export const ORDER_STATUS_OPTIONS = [
  { value: 'MENUNGGU', label: 'Menunggu' },
  { value: 'DIPROSES', label: 'Diproses' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' },
  { value: 'REFUND', label: 'Refund' },
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'QRIS', label: 'QRIS' },
  { value: 'TRANSFER_BANK', label: 'Transfer Bank' },
  { value: 'EWALLET', label: 'E-Wallet' },
];

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const games = await prisma.game.findMany({
      orderBy: [{ nama: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        nama: true,
        slug: true,
        kode: true,
        deskripsi: true,
        aktif: true,
      },
    });

    res.json({
      data: {
        games,
        statuses: ORDER_STATUS_OPTIONS,
        paymentMethods: PAYMENT_METHOD_OPTIONS,
      },
    });
  })
);

export default router;
