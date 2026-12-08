import { Router } from 'express';
import { AppError, asyncHandler } from '../lib/errors.js';
import {
  createOrder,
  transitionOrderStatus,
  deleteOrder,
} from '../services/orderTransaction.js';
import { listOrders, getOrderDetail } from '../services/orderQuery.js';

const router = Router();

function parseOrderId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ID pesanan harus bilangan bulat positif');
  }
  return id;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await listOrders(req.query);
    res.json(result);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await getOrderDetail(req.params.id);
    res.json({ data: order });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const order = await createOrder(req.body);
    res.status(201).json({ data: order });
  })
);

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const id = parseOrderId(req.params.id);
    const order = await transitionOrderStatus(id, req.body);
    res.json({ data: order });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseOrderId(req.params.id);
    const deleted = await deleteOrder(id);
    res.json({ data: deleted });
  })
);

export default router;