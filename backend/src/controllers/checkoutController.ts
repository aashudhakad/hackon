import { Request, Response } from 'express';
import { env } from '../config/env';
import { AppError, EmptyCartError } from '../errors';
import { withTimeout } from '../utils/async';
import { catalogRepository } from '../repositories/catalogRepository';
import { orderRepository } from '../repositories/orderRepository';
import { sanitizeHttpUrl } from '../services/promptSanitizer';
import { OrderItem } from '../types/domain';
import { CheckoutBody } from './schemas';

const GUEST_MAX_ITEMS = 15;
const GUEST_MAX_ORDERS_PER_HOUR = 3;
const GUEST_ORDER_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * POST /api/checkout — submit the active cart as an order.
 *
 * Security invariants:
 *  - Looks up every requested `productId` against the server catalog (never trusts client prices/stock/names).
 *  - Computes `total` strictly from DB `price * quantity`.
 *  - Enforces guest demo order caps (max 15 items/order, max 3 orders/hour) and marks guest orders
 *    with `isDemo: true` and a 24h TTL expiration.
 */
export async function checkout(req: Request, res: Response): Promise<void> {
  const { items, paymentMethod } = req.body as CheckoutBody;
  const authUser = (req as Request & { user?: { userId?: string; isGuest?: boolean; isDemo?: boolean } }).user;
  const userId = authUser?.userId;
  const isGuest = Boolean(authUser?.isGuest || authUser?.isDemo || userId?.startsWith('guest:'));

  if (!userId) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }

  if (items.length === 0) {
    throw new EmptyCartError();
  }

  if (isGuest) {
    const totalUnits = items.reduce((acc, item) => acc + item.quantity, 0);
    if (items.length > GUEST_MAX_ITEMS || totalUnits > GUEST_MAX_ITEMS * 5) {
      throw new AppError(
        `Guest demo orders are limited to ${GUEST_MAX_ITEMS} distinct items.`,
        400,
        'GUEST_ORDER_LIMIT',
      );
    }
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentCount = await orderRepository.countByUserSince(userId, oneHourAgo);
    if (recentCount >= GUEST_MAX_ORDERS_PER_HOUR) {
      throw new AppError(
        `Guest demo limit reached (${GUEST_MAX_ORDERS_PER_HOUR} orders per hour).`,
        429,
        'RATE_LIMITED',
        { retryAfterSeconds: 3600 },
      );
    }
  }

  // Merge duplicate productIds defensively so quantity limits cannot be bypassed.
  const merged = new Map<string, number>();
  for (const item of items) {
    const nextQty = (merged.get(item.productId) ?? 0) + item.quantity;
    if (nextQty > 20) {
      throw new AppError('Maximum quantity per item is 20.', 400, 'INVALID_QUANTITY');
    }
    merged.set(item.productId, nextQty);
  }

  const verifiedItems: OrderItem[] = [];
  for (const [productId, quantity] of merged.entries()) {
    const product = await catalogRepository.findById(productId);
    if (!product) {
      throw new AppError(`Product not found: ${productId}`, 400, 'PRODUCT_NOT_FOUND');
    }
    if (product.availability !== 'in-stock') {
      throw new AppError(`Product is currently out of stock: ${product.name}`, 409, 'OUT_OF_STOCK');
    }

    verifiedItems.push({
      productId: product.id,
      id: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      component: product.component,
      price: Math.max(0, product.price),
      quantity,
      currency: product.currency || 'INR',
      image: sanitizeHttpUrl(product.image),
    });
  }

  if (verifiedItems.length === 0) {
    throw new EmptyCartError();
  }

  const total = verifiedItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const roundedTotal = Math.max(0, Math.round(total * 100) / 100);

  const order = await withTimeout(
    orderRepository.create(
      verifiedItems,
      roundedTotal,
      paymentMethod,
      userId,
      isGuest ? { isDemo: true, expiresAt: new Date(Date.now() + GUEST_ORDER_TTL_MS) } : undefined,
    ),
    env.timeouts.checkoutMs,
  );

  res.status(201).json({
    order: {
      id: order.id,
      userId: order.userId,
      items: order.items,
      total: order.total,
      status: order.status,
      createdAt: order.createdAt,
      paymentMethod: order.paymentMethod,
      currency: order.currency,
      isDemo: order.isDemo ?? false,
    },
  });
}
