import { isMongoConnected } from '../config/db';
import { ProductModel } from '../models/Product';
import { Catalog, Product, RawProduct } from '../types/domain';
import { normalizeProduct } from '../services/productNormalize';
import { SAMPLE_PRODUCTS } from '../seed/seedData';

export interface Pagination {
  page?: number;
  limit?: number;
}

/** Default number of best products fetched per category for bundle building. */
export const DEFAULT_PER_CATEGORY = 24;
const CATALOG_CACHE_TTL_MS = 60 * 1000;
const MAX_CATALOG_FALLBACK_DOCS = 500;

let catalogCache: { products: Product[]; expiresAt: number } | null = null;

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const catalogRepository = {
  /**
   * Fetches in-stock products for a category (case-insensitive safe fallback
   * for mixed-case keys like "AA batteries"), ranked best-first.
   */
  async getProductsByCategory(category: string, pg: Pagination = {}): Promise<Product[]> {
    const target = category.trim().toLowerCase();
    const limit = Math.max(1, Math.min(pg.limit ?? DEFAULT_PER_CATEGORY, 100));
    const page = Math.max(1, pg.page ?? 1);
    const skip = (page - 1) * limit;

    if (isMongoConnected()) {
      const projection = {
        id: 1,
        name: 1,
        mainCategory: 1,
        subCategory: 1,
        category: 1,
        image: 1,
        link: 1,
        ratings: 1,
        noOfRatings: 1,
        discountPrice: 1,
        actualPrice: 1,
        availability: 1,
      };
      let docs = await ProductModel.find(
        { category: target, availability: 'in-stock' },
        projection,
      )
        .sort({ ratings: -1, noOfRatings: -1 })
        .skip(skip)
        .limit(limit)
        .lean<RawProduct[]>()
        .exec();

      if (docs.length === 0) {
        docs = await ProductModel.find(
          {
            category: { $regex: `^${escapeRegex(target)}$`, $options: 'i' },
            availability: 'in-stock',
          },
          projection,
        )
          .sort({ ratings: -1, noOfRatings: -1 })
          .skip(skip)
          .limit(limit)
          .lean<RawProduct[]>()
          .exec();
      }
      return docs.map((d) => normalizeProduct(toRaw(d)));
    }

    // In-memory fallback (Mongo offline): respect in-stock availability.
    return SAMPLE_PRODUCTS.filter(
      (p) => p.category.trim().toLowerCase() === target && p.availability === 'in-stock',
    )
      .sort((a, b) => b.rank - a.rank)
      .slice(skip, skip + limit)
      .map((p) => ({ ...p }));
  },

  async getProductsByCategories(
    categories: string[],
    perCategoryLimit = DEFAULT_PER_CATEGORY,
  ): Promise<Catalog> {
    const lists = await Promise.all(
      categories.map((c) => this.getProductsByCategory(c, { limit: perCategoryLimit })),
    );
    return { products: lists.flat() };
  },

  /**
   * Bounded, short-TTL cached catalog read for legacy endpoints so repeated
   * requests cannot trigger unbounded full-collection scans.
   */
  async getCatalog(): Promise<Catalog> {
    if (catalogCache && catalogCache.expiresAt > Date.now()) {
      return { products: catalogCache.products.map((p) => ({ ...p })) };
    }

    if (isMongoConnected()) {
      const docs = await ProductModel.find(
        { availability: 'in-stock' },
        {
          id: 1,
          name: 1,
          mainCategory: 1,
          subCategory: 1,
          category: 1,
          image: 1,
          link: 1,
          ratings: 1,
          noOfRatings: 1,
          discountPrice: 1,
          actualPrice: 1,
          availability: 1,
        },
      )
        .sort({ ratings: -1, noOfRatings: -1 })
        .limit(MAX_CATALOG_FALLBACK_DOCS)
        .lean<RawProduct[]>()
        .exec();

      if (docs.length > 0) {
        const products = docs.map((d) => normalizeProduct(toRaw(d)));
        catalogCache = { products, expiresAt: Date.now() + CATALOG_CACHE_TTL_MS };
        return { products: products.map((p) => ({ ...p })) };
      }
    }

    const fallback = SAMPLE_PRODUCTS.filter((p) => p.availability === 'in-stock').map((p) => ({
      ...p,
    }));
    catalogCache = { products: fallback, expiresAt: Date.now() + CATALOG_CACHE_TTL_MS };
    return { products: fallback.map((p) => ({ ...p })) };
  },

  async findById(id: string): Promise<Product | null> {
    if (isMongoConnected()) {
      const doc = await ProductModel.findOne({ id }).lean<RawProduct>().exec();
      return doc ? normalizeProduct(toRaw(doc)) : null;
    }
    return SAMPLE_PRODUCTS.find((p) => p.id === id) ?? null;
  },
};

/** Strips Mongo-internal fields, keeping only the raw CSV-backed columns. */
function toRaw(d: RawProduct & { _id?: unknown }): RawProduct {
  return {
    id: d.id,
    name: d.name,
    mainCategory: d.mainCategory ?? '',
    subCategory: d.subCategory ?? '',
    category: d.category,
    image: d.image ?? '',
    link: d.link ?? '',
    ratings: d.ratings ?? 0,
    noOfRatings: d.noOfRatings ?? 0,
    discountPrice: d.discountPrice ?? 0,
    actualPrice: d.actualPrice ?? 0,
    availability: d.availability ?? 'in-stock',
  };
}
