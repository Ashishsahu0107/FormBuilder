import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";

function stripDangerousKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) {
    return obj.map(stripDangerousKeys);
  }
  if (obj !== null && typeof obj === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      if (key.startsWith("$") || key.includes("\0")) {
        continue;
      }
      clean[key] = stripDangerousKeys(value);
    }
    return clean;
  }
  return obj;
}

export const sanitizeNoSql = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (req.body && typeof req.body === "object") {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.params && typeof req.params === "object") {
    for (const key of Object.keys(req.params)) {
      const val = req.params[key];
      if (typeof val === "string" && val.includes("$")) {
        req.params[key] = val.replace(/\$/g, "");
      }
    }
  }
  next();
};

export const requestContext = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const requestId =
    (req.headers["x-request-id"] as string) || uuidv4();
  (req as any).requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    if (durationMs > 1000) {
      console.warn(
        JSON.stringify({
          level: "warn",
          type: "SLOW_API",
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs,
        }),
      );
    }
  });
  next();
};
