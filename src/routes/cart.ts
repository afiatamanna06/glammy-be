import { Router } from "express";
import { db } from "../db/drizzle";
import { cartItems, carts, products as tProducts } from "../db/schema";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, ok } from "../lib/responses";
import { cartItemSchema } from "../lib/validators";
import { requireAuth } from "../middleware/auth";

const cart = Router();

async function ensureUserCart(userId: number) {
  const existing = await db
    .select()
    .from(carts)
    .where(eq(carts.userId, userId));
  if (existing[0]) return existing[0];
  const [created] = await db.insert(carts).values({ userId }).returning();
  return created;
}

// GET current cart
cart.get("/", requireAuth, async (req: any, res) => {
  const c = await ensureUserCart(req.user!.sub);
  const items = await db
    .select({
      id: cartItems.id,
      productId: cartItems.productId,
      qty: cartItems.qty,
      size: cartItems.size,
      product: tProducts,
    })
    .from(cartItems)
    .leftJoin(tProducts, eq(cartItems.productId, tProducts.id))
    .where(eq(cartItems.cartId, c.id));
  return ok(res, { id: c.id, items });
});

// Add/update item
cart.post("/items", requireAuth, async (req: any, res) => {
  const parsed = cartItemSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.message);
  const { productId, qty, size } = parsed.data;

  const [product] = await db
    .select()
    .from(tProducts)
    .where(eq(tProducts.id, productId));
  if (!product) return notFound(res, "Product not found");
  if (!product.inventory || product.inventory < qty)
    return badRequest(res, "Insufficient inventory");

  const c = await ensureUserCart(req.user!.sub);
  const [existing] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.cartId, c.id), eq(cartItems.productId, productId)));
  if (existing) {
    const updatedQty = qty; // replace (or use existing.qty + qty for increment)
    await db
      .update(cartItems)
      .set({ qty: updatedQty, size })
      .where(eq(cartItems.id, existing.id));
  } else {
    await db.insert(cartItems).values({ cartId: c.id, productId, qty, size });
  }
  return ok(res, { added: true });
});

// Remove item
cart.delete("/items/:id", requireAuth, async (req: any, res) => {
  const id = Number(req.params.id);
  await db.delete(cartItems).where(eq(cartItems.id, id));
  return ok(res, { removed: true });
});

export default cart;
