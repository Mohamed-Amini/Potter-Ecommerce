import type { Product } from '@pottery/shared';

export interface BasketRow {
  readonly productId: string;
  readonly quantity: number;
  readonly product: Product | null;
  readonly lineTotalMinor: number | null;
}
