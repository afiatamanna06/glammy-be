import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(6),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const productsQuerySchema = z.object({
  q: z.string().optional(),
  gender: z.enum(["Women", "Men", "Unisex"]).optional(),
  tag: z.string().optional(),
  under: z.coerce.number().optional(),
  sort: z
    .enum(["featured", "price_asc", "price_desc", "rating_desc", "newest"])
    .default("featured"),
  page: z.coerce.number().default(1),
  pageSize: z.coerce.number().default(12),
});

export const productCreateSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  brand: z.string().optional(),
  price: z.string().refine((val) => !isNaN(Number(val)), { message: "Price must be a number" }).transform(Number).pipe(z.number().positive()),
  listPrice: z.string().refine((val) => !isNaN(Number(val)), { message: "List price must be a number" }).transform(Number).pipe(z.number().positive()).optional(),
  rating: z.number().min(0).max(5).optional(),
  ratingCount: z.number().int().nonnegative().optional(),
  tags: z.array(z.string()).default([]),
  sizes: z.array(z.string()).default([]),
  image: z.string().url().optional(),
  artistHandle: z.string().optional(),
  inventory: z.number().int().nonnegative().default(0),
  isNew: z.boolean().optional(),
  isOnSale: z.boolean().optional(),
  gender: z.enum(["Women", "Men", "Unisex"]).optional(),
});

export const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  qty: z.number().int().min(1),
  size: z.string().optional(),
});
export const orderCreateSchema = z.object({
  shipTo: z.string().min(4).optional(),
});
