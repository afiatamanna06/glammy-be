import { Router } from "express";
import { db } from "../db/drizzle";
import { products as tProducts } from "../db/schema";
import { and, desc, eq, ilike, lt, sql } from "drizzle-orm";
import { badRequest, notFound, ok } from "../lib/responses";
import { parsePagination } from "../lib/pagination";
import { productCreateSchema, productsQuerySchema } from "../lib/validators";
import { requireAuth } from "../middleware/auth";

const products = Router();

// List with filters + pagination
products.get("/", async (req, res) => {
  const parsed = productsQuerySchema.safeParse(req.query);
  if (!parsed.success) return badRequest(res, parsed.error.message);
  const { q, gender, tag, under, sort, page, pageSize } = parsed.data;
  const { offset, limit } = parsePagination({ page, pageSize });

  const where = [] as any[];
  if (q) where.push(ilike(tProducts.title, `%${q}%`));
  if (gender) where.push(eq(tProducts.gender, gender));
  if (tag) where.push(ilike(tProducts.tags, `%${tag}%`) as any); // NOTE: for text[] use array ops in real apps
  if (under) where.push(lt(tProducts.price, String(under)));

  let orderBy: any = undefined;
  if (sort === "price_asc") orderBy = tProducts.price;
  else if (sort === "price_desc") orderBy = desc(tProducts.price);
  else if (sort === "rating_desc") orderBy = desc(tProducts.rating);
  else if (sort === "newest") orderBy = desc(tProducts.id);

  const rows = await db
    .select()
    .from(tProducts)
    .where(where.length ? and(...where) : undefined)
    .orderBy(orderBy)
    .limit(limit)
    .offset(offset);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(tProducts)
    .where(where.length ? and(...where) : undefined);
  return ok(res, { items: rows, page, pageSize, total: Number(count) });
});

// Get by slug
products.get("/:slug", async (req, res) => {
  const [row] = await db
    .select()
    .from(tProducts)
    .where(eq(tProducts.slug, req.params.slug));
  if (!row) return notFound(res, "Product not found");
  return ok(res, row);
});

// Create product (protected; demo: any authenticated user)
products.post("/", requireAuth, async (req, res) => {
  const parsed = productCreateSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.message);
  const [created] = await db.insert(tProducts).values({
    ...parsed.data,
    price: String(parsed.data.price),
    listPrice: parsed.data.listPrice ? String(parsed.data.listPrice) : undefined,
    rating: parsed.data.rating ? String(parsed.data.rating) : undefined,
  }).returning();
  return ok(res, created);
});

export default products;
