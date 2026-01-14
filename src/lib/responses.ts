export function ok(res: import("express").Response, data: unknown) {
  return res.status(200).json({ ok: true, data });
}
export function badRequest(res: import("express").Response, msg: string) {
  return res.status(400).json({ ok: false, error: msg });
}
export function unauthorized(
  res: import("express").Response,
  msg = "Unauthorized"
) {
  return res.status(401).json({ ok: false, error: msg });
}
export function forbidden(res: import("express").Response, msg = "Forbidden") {
  return res.status(403).json({ ok: false, error: msg });
}
export function notFound(res: import("express").Response, msg = "Not found") {
  return res.status(404).json({ ok: false, error: msg });
}
