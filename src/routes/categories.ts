import { Router } from "express";
import { db } from "../db/drizzle";
import { categories as tCategories } from "../db/schema";
import { ok } from "../lib/responses";
const categories = Router();

categories.get("/", async (_req, res) => {
  const rows = await db.select().from(tCategories);
  return ok(res, rows);
});

export default categories;
