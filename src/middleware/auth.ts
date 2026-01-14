import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { unauthorized } from "../lib/responses";

export type JWTPayload = { sub: number; email: string; name: string };

export function requireAuth(
  req: Request & { user?: JWTPayload },
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return unauthorized(res);
  const token = header.slice(7);
  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as unknown as JWTPayload;
    req.user = payload;
    next();
  } catch {
    return unauthorized(res);
  }
}
