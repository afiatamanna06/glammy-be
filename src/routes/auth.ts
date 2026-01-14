import { Router } from "express";
import { db } from "../db/drizzle";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";
import { loginSchema, registerSchema } from "../lib/validators";
import { badRequest, ok, unauthorized } from "../lib/responses";
import { hashPassword, verifyPassword } from "../lib/passwords";
import jwt from "jsonwebtoken";

const auth = Router();

auth.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.message);
  const { email, name, password } = parsed.data;
  const [exists] = await db.select().from(users).where(eq(users.email, email));
  if (exists) return badRequest(res, "Email already in use");
  const [inserted] = await db
    .insert(users)
    .values({ email, name, passwordHash: await hashPassword(password) })
    .returning();
  const token = jwt.sign(
    { sub: inserted.id, email, name },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );
  return ok(res, { token, user: { id: inserted.id, email, name } });
});

auth.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error.message);
  const { email, password } = parsed.data;
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user) return unauthorized(res, "Invalid credentials");
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return unauthorized(res, "Invalid credentials");
  const token = jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );
  return ok(res, {
    token,
    user: { id: user.id, email: user.email, name: user.name },
  });
});

auth.get("/me", async (req, res) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return unauthorized(res);
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET!);
    return ok(res, payload);
  } catch {
    return unauthorized(res);
  }
});

export default auth;
