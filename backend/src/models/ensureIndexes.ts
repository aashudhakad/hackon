import { logger } from '../config/logger';
import { isMongoConnected } from '../config/db';
import { ProductModel } from './Product';
import { OrderModel } from './Order';

/**
 * Builds all model indexes once MongoDB is connected. `createIndexes()` is
 * idempotent — it only creates missing indexes, including the Order TTL index
 * for auto-purging ephemeral guest demo orders.
 */
export async function ensureIndexes(): Promise<void> {
  if (!isMongoConnected()) {
    logger.warn('Skipping index creation: MongoDB not connected');
    return;
  }
  try {
    await Promise.all([ProductModel.createIndexes(), OrderModel.createIndexes()]);
    logger.info('Product and Order indexes ensured');
  } catch (err) {
    logger.error('Failed to ensure indexes', { error: (err as Error).message });
  }
}
