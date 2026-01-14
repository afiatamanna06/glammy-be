import { Router } from "express";
import { ok } from "../lib/responses";
const health = Router();
health.get("/", (req, res) =>
  ok(res, { status: "healthy", ts: new Date().toISOString() })
);
export default health;
