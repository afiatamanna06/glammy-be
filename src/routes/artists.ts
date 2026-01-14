import { Router } from "express";
import { db } from "../db/drizzle";
import { artists as tArtists, follows, users } from "../db/schema";
import { and, eq } from "drizzle-orm";
import { badRequest, notFound, ok } from "../lib/responses";
import { requireAuth } from "../middleware/auth";

const artists = Router();

artists.get("/", async (req, res) => {
  const rows = await db.select().from(tArtists);
  return ok(res, rows);
});

artists.get("/:handle", async (req, res) => {
  const [art] = await db
    .select()
    .from(tArtists)
    .where(eq(tArtists.handle, req.params.handle));
  if (!art) return notFound(res, "Artist not found");
  return ok(res, art);
});

// Follow/unfollow
artists.post("/:handle/follow", requireAuth, async (req: any, res) => {
  const [art] = await db
    .select()
    .from(tArtists)
    .where(eq(tArtists.handle, req.params.handle));
  if (!art) return notFound(res, "Artist not found");
  const [existing] = await db
    .select()
    .from(follows)
    .where(
      and(eq(follows.userId, req.user!.sub), eq(follows.artistId, art.id))
    );
  if (existing) return badRequest(res, "Already following");
  await db.insert(follows).values({ userId: req.user!.sub, artistId: art.id });
  return ok(res, { followed: true });
});

artists.delete("/:handle/follow", requireAuth, async (req: any, res) => {
  const [art] = await db
    .select()
    .from(tArtists)
    .where(eq(tArtists.handle, req.params.handle));
  if (!art) return notFound(res, "Artist not found");
  await db
    .delete(follows)
    .where(
      and(eq(follows.userId, req.user!.sub), eq(follows.artistId, art.id))
    );
  return ok(res, { followed: false });
});

export default artists;
