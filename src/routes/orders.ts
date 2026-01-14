import { Router } from "express";
import { db } from "../db/drizzle";
import {
  carts,
  cartItems,
  orderItems,
  orders as tOrders,
  products as tProducts,
} from "../db/schema";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, ok } from "../lib/responses";
import { orderCreateSchema } from "../lib/validators";
import { requireAuth } from "../middleware/auth";

const orders = Router();

// List my orders
orders.get("/", requireAuth, async (req: any, res) => {
  const rows = await db
    .select()
    .from(tOrders)
    .where(eq(tOrders.userId, req.user!.sub))
    .orderBy(tOrders.createdAt);
  return ok(res, rows);
});

// Get by id
orders.get("/:id", requireAuth, async (req: any, res) => {
  const id = Number(req.params.id);
  const [ord] = await db
    .select()
    .from(tOrders)
    .where(and(eq(tOrders.id, id), eq(tOrders.userId, req.user!.sub)));
  if (!ord) return notFound(res, "Order not found");
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, id));
  return ok(res, { ...ord, items });
});

// Create from current cart
orders.post("/", requireAuth, async (req: any, res) => {
  const parsed = orderCreateSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.message);
  const { shipTo } = parsed.data;

  const [cart] = await db
    .select()
    .from(carts)
    .where(eq(carts.userId, req.user!.sub));
  if (!cart) return badRequest(res, "Cart is empty");
  const items = await db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, cart.id));
  if (items.length === 0) return badRequest(res, "Cart is empty");

  // Compute total & inventory checks
  let total = 0;
  for (const it of items) {
    const [p] = await db
      .select()
      .from(tProducts)
      .where(eq(tProducts.id, it.productId));
    if (!p) return badRequest(res, `Product ${it.productId} missing`);
    if ((p.inventory ?? 0) < it.qty)
      return badRequest(res, `Insufficient inventory for ${p.title}`);
    total += Number(p.price) * it.qty;
  }

  const totalString = total.toFixed(2); // Convert to string with 2 decimal places

  const [order] = await db
    .insert(tOrders)
    .values({ userId: req.user!.sub, total: totalString, status: "placed", shipTo })
    .returning();

  for (const it of items) {
    const [p] = await db
      .select()
      .from(tProducts)
      .where(eq(tProducts.id, it.productId));
    await db.insert(orderItems).values({
      orderId: order.id,
      productId: it.productId,
      qty: it.qty,
      pricePaid: String(p!.price),
      size: it.size,
    });
    // decrement inventory
    await db
      .update(tProducts)
      .set({ inventory: (Number(p!.inventory ?? 0) - it.qty) as any })
      .where(eq(tProducts.id, it.productId));
  }

  // clear cart
  await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));

  return ok(res, { id: order.id, total, status: "placed" });
});

export default orders;
