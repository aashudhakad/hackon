import { Schema, model } from 'mongoose';
import { Order, OrderItem } from '../types/domain';

const OrderItemSchema = new Schema<OrderItem>(
  {
    productId: { type: String, required: true },
    id: { type: String, required: true },
    name: { type: String, required: true },
    brand: { type: String, default: '' },
    category: { type: String, required: true },
    component: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    currency: { type: String, default: 'INR' },
    image: { type: String, default: '' },
  },
  { _id: false, strict: true },
);

const OrderSchema = new Schema<Order>(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: false, index: true },
    items: { type: [OrderItemSchema], default: [] },
    total: { type: Number, required: true, min: 0 },
    createdAt: { type: String, required: true },
    status: {
      type: String,
      enum: ['confirmed', 'processing', 'in-transit', 'delivered', 'failed'],
      required: true,
    },
    paymentMethod: { type: String, required: false },
    currency: { type: String, default: 'INR' },
    isDemo: { type: Boolean, default: false, index: true },
    expiresAt: { type: Date, required: false },
  },
  { versionKey: false, strict: true },
);

// Index for fetching user's orders efficiently
OrderSchema.index({ userId: 1, createdAt: -1 });
// TTL index for automatic expiration of ephemeral guest demo orders
OrderSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OrderModel = model<Order>('Order', OrderSchema);
