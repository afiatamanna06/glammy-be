import "dotenv/config";
import { db } from "./drizzle";
import { artists, categories, products, users } from "./schema";
import { eq } from "drizzle-orm";
import { hashPassword } from "../lib/passwords";

async function main() {
  const adminEmail = "demo@glammy.test";
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, adminEmail));
  if (!existing) {
    await db.insert(users).values({
      email: adminEmail,
      name: "Demo User",
      passwordHash: await hashPassword("password"),
    });
  }

  await db
    .insert(artists)
    .values([
      {
        handle: "street_collective",
        displayName: "Street Art Collective",
        location: "Berlin, Germany",
        bio: "Urban art meets fashion.",
        followers: 31200,
        products: 63,
        rating: "4.6",
        categories: ["Street Art", "Graffiti"],
        avatar: "https://picsum.photos/seed/a/200",
        cover: "https://picsum.photos/seed/b/1200/400",
      },
      {
        handle: "neon_dreams",
        displayName: "Neon Dreams",
        location: "Miami, USA",
        bio: "Synthwave & retrowave.",
        followers: 23400,
        products: 47,
        rating: "4.7",
        categories: ["Synthwave", "Retro"],
        avatar: "https://picsum.photos/seed/c/200",
        cover: "https://picsum.photos/seed/d/1200/400",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(categories)
    .values([
      { key: "digital-art", title: "Digital Art", total: 1250 },
      { key: "photography", title: "Photography", total: 890 },
      { key: "painting", title: "Painting", total: 567 },
    ])
    .onConflictDoNothing();

  await db
    .insert(products)
    .values([
      {
        slug: "premium-cotton-tshirt",
        title: "Premium Cotton T-Shirt",
        brand: "Urban Style",
        rating: "4.8",
        ratingCount: 124,
        price: "29.99",
        listPrice: "39.99",
        tags: ["T-Shirts", "Casual"],
        sizes: ["S", "M", "L", "XL"],
        image: "https://picsum.photos/seed/p1/800/800",
        artistHandle: "street_collective",
        inventory: 42,
        isOnSale: true,
        gender: "Unisex",
      },
      {
        slug: "designer-denim-jacket",
        title: "Designer Denim Jacket",
        brand: "Vintage Co",
        rating: "4.9",
        ratingCount: 156,
        price: "89.99",
        tags: ["Jackets", "Denim", "Vintage"],
        sizes: ["S", "M", "L"],
        image: "https://picsum.photos/seed/p2/800/800",
        artistHandle: "neon_dreams",
        inventory: 12,
        isNew: true,
        gender: "Unisex",
      },
      {
        slug: "high-waisted-skinny-jeans",
        title: "High-Waisted Skinny Jeans",
        brand: "Denim Co",
        rating: "4.7",
        ratingCount: 203,
        price: "79.99",
        listPrice: "99.99",
        tags: ["Jeans", "Skinny"],
        sizes: ["24", "26", "28", "30", "32"],
        image: "https://picsum.photos/seed/p3/800/800",
        inventory: 0,
        isOnSale: true,
        gender: "Women",
        isNew: true,
      },
    ])
    .onConflictDoNothing();

  console.log("✅ Seed complete");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
