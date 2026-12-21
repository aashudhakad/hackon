import { randomUUID } from 'crypto';
import { isMongoConnected } from '../config/db';
import { OrderModel } from '../models/Order';
import { Order, OrderItem } from '../types/domain';

/**
 * Order repository.
 *
 * Persists submitted orders with explicit server-verified OrderItems.
 * Falls back to an in-memory Map when MongoDB is offline.
 */
const memoryOrders = new Map<string, Order>();

export const orderRepository = {
  async create(
    items: OrderItem[],
    total: number,
    paymentMethod?: string,
    userId?: string,
    options?: { isDemo?: boolean; expiresAt?: Date },
  ): Promise<Order> {
    const currency = items[0]?.currency || 'INR';
    const order: Order = {
      id: randomUUID(),
      userId,
      items,
      total,
      createdAt: new Date().toISOString(),
      status: 'processing',
      paymentMethod,
      currency,
      isDemo: options?.isDemo ?? false,
      ...(options?.expiresAt ? { expiresAt: options.expiresAt } : {}),
    };

    if (isMongoConnected()) {
      await OrderModel.create(order);
    } else {
      memoryOrders.set(order.id, order);
    }
    return order;
  },

  async findById(id: string): Promise<Order | null> {
    if (isMongoConnected()) {
      const doc = await OrderModel.findOne({ id }).lean<Order>().exec();
      return doc ?? null;
    }
    return memoryOrders.get(id) ?? null;
  },

  async findByUserId(userId: string): Promise<Order[]> {
    if (isMongoConnected()) {
      return OrderModel.find({ userId }).sort({ createdAt: -1 }).lean<Order[]>().exec();
    }
    return Array.from(memoryOrders.values())
      .filter((o) => o.userId === userId)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  },

  /** Counts orders placed by a user since a given ISO timestamp (used for guest checkout caps). */
  async countByUserSince(userId: string, since: Date): Promise<number> {
    const sinceIso = since.toISOString();
    if (isMongoConnected()) {
      return OrderModel.countDocuments({ userId, createdAt: { $gte: sinceIso } }).exec();
    }
    return Array.from(memoryOrders.values()).filter(
      (o) => o.userId === userId && o.createdAt >= sinceIso,
    ).length;
  },

  /**
   * Returns recent non-demo orders (newest first) for homepage personalization
   * and trending analytics. When `userId` is provided (non-demo), prioritizes
   * that user's orders before falling back to recent global non-demo orders.
   */
  async recent(limit = 20, userId?: string): Promise<Order[]> {
    if (isMongoConnected()) {
      if (userId && !userId.startsWith('guest:')) {
        const userOrders = await OrderModel.find({
          userId,
          isDemo: { $ne: true },
        })
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean<Order[]>()
          .exec();
        if (userOrders.length > 0) return userOrders;
      }
      return OrderModel.find({ isDemo: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean<Order[]>()
        .exec();
    }

    const realOrders = Array.from(memoryOrders.values())
      .filter((o) => !o.isDemo)
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    if (userId && !userId.startsWith('guest:')) {
      const userOrders = realOrders.filter((o) => o.userId === userId).slice(0, limit);
      if (userOrders.length > 0) return userOrders;
    }
    return realOrders.slice(0, limit);
  },
};
