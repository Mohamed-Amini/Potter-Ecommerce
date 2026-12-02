import { z } from 'zod';

export const productIdSchema = z.uuid().brand<'ProductId'>();
export type ProductId = z.infer<typeof productIdSchema>;

export const categoryIdSchema = z.uuid().brand<'CategoryId'>();
export type CategoryId = z.infer<typeof categoryIdSchema>;

const PG_INT_MAX = 2_147_483_647;

export const productSchema = z.object({
  id: productIdSchema,
  categoryId: categoryIdSchema,
  slug: z.string().min(1).max(200),
  name: z.string().min(1).max(50),
  description: z.string(),
  material: z.string().min(1).max(50),
  sizeLabel: z.string().min(1).max(50),
  priceMinor: z.number().int().nonnegative().max(PG_INT_MAX),
  currency: z.literal('RUB'),
  stockCount: z.number().int().nonnegative().max(PG_INT_MAX),
  images: z.array(z.url()).min(1),
});
export type Product = z.infer<typeof productSchema>;

export const createProductSchema = productSchema.omit({ id: true });
export type CreateProductPayload = z.infer<typeof createProductSchema>;

export const editProductSchema = productSchema
  .pick({
    slug: true,
    name: true,
    description: true,
    material: true,
    sizeLabel: true,
    priceMinor: true,
    stockCount: true,
    images: true,
  })
  .partial();

export type EditProductPayload = z.infer<typeof editProductSchema>;

export const categorySchema = z.object({
  id: categoryIdSchema,
  slug: z.string().min(1).max(200),
  name: z.string().min(1),
});
export type Category = z.infer<typeof categorySchema>;

export const createCategorySchema = categorySchema.omit({ id: true });
export type CreateCategoryPayload = z.infer<typeof createCategorySchema>;
