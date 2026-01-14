import {
  pgTable,
  serial,
  varchar,
  integer,
  numeric,
  boolean,
  timestamp,
  text,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
export const artists = pgTable("artists", {
  id: serial("id").primaryKey(),
  handle: varchar("handle", { length: 255 }).unique().notNull(),
  displayName: varchar("display_name", { length: 255 }).notNull(),
  location: varchar("location", { length: 255 }),
  bio: text("bio"),
  followers: integer("followers").default(0),
  products: integer("products").default(0),
  rating: numeric("rating"),
  categories: text("categories").array(),
  avatar: varchar("avatar", { length: 500 }),
  cover: varchar("cover", { length: 500 }),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 255 }).notNull().unique(),
    title: varchar("title", { length: 255 }).notNull(),
    brand: varchar("brand", { length: 255 }),
    rating: numeric("rating"),
    ratingCount: integer("rating_count").default(0),
    price: numeric("price").notNull(),
    listPrice: numeric("list_price"),
    tags: text("tags").array(),
    sizes: text("sizes").array(),
    image: varchar("image", { length: 500 }),
    artistHandle: varchar("artist_handle", { length: 255 }),
    inventory: integer("inventory").default(0),
    isNew: boolean("is_new").default(false),
    isOnSale: boolean("is_on_sale").default(false),
    gender: varchar("gender", { length: 50 }),
  },
  (t) => ({ idx_slug: index("idx_products_slug").on(t.slug) })
);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 255 }).unique().notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  total: integer("total").default(0),
});
export const carts = pgTable("carts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
});

export const cartItems = pgTable("cart_items", {
  id: serial("id").primaryKey(),
  cartId: integer("cart_id")
    .notNull()
    .references(() => carts.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  qty: integer("qty").notNull(),
  size: varchar("size", { length: 50 }),
});
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  total: numeric("total").notNull(),
  status: varchar("status", { length: 50 }).default("placed"),
  createdAt: timestamp("created_at").defaultNow(),
  shipTo: varchar("ship_to", { length: 255 }),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  qty: integer("qty").notNull(),
  pricePaid: numeric("price_paid").notNull(),
  size: varchar("size", { length: 50 }),
});
export const follows = pgTable("follows", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  artistId: integer("artist_id")
    .notNull()
    .references(() => artists.id, { onDelete: "cascade" }),
});

export const usersRelations = relations(users, ({ many }) => ({
  carts: many(carts),
  follows: many(follows),
  orders: many(orders),
}));
export const cartsRelations = relations(carts, ({ many, one }) => ({
  items: many(cartItems),
  user: one(users, { fields: [carts.userId], references: [users.id] }),
}));
export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  user: one(users, { fields: [orders.userId], references: [users.id] }),
}));
