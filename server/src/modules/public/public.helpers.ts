import { Request } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { config } from "@/config";

export function computeVisitorHash(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  const ua = req.headers["user-agent"] || "unknown";
  const day = new Date().toISOString().slice(0, 10);
  return crypto
    .createHash("sha256")
    .update(`${ip}|${ua}|${day}`)
    .digest("hex")
    .slice(0, 24);
}

export function detectDevice(uaRaw: string | undefined): "desktop" | "mobile" | "tablet" {
  const ua = (uaRaw || "").toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(ua)) return "tablet";
  // cspell:ignore iemobile
  if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/.test(ua))
    return "mobile";
  return "desktop";
}

export function extractReferrer(req: Request, hasQr?: boolean): string {
  if (hasQr) return "qr_code";
  const ref =
    (typeof req.body?.referrer === "string" && req.body.referrer) ||
    req.headers.referer ||
    "";
  if (!ref) return "direct";
  try {
    const host = new URL(ref).hostname.toLowerCase();
    return host || "direct";
  } catch {
    return "direct";
  }
}

export function checkDomainRestriction(form: any, req: Request): boolean {
  const allowed: string[] = form.accessControl?.allowedDomains || [];
  if (allowed.length === 0) return true;
  const origin = req.headers.origin || req.headers.referer || "";
  if (!origin) return true; // direct navigation / server-to-server
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return allowed.some(
      (d) => hostname === d || hostname.endsWith(`.${d}`),
    );
  } catch {
    return false;
  }
}

export async function verifyCaptchaToken(
  form: any,
  token: string | undefined,
): Promise<boolean> {
  if (!form.accessControl?.captchaEnabled) return true;
  if (!token) return false;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (config.nodeEnv === "production") {
      return false;
    }
    // Configurable test/dev fallback when Turnstile secret is not configured
    return token.length >= 6;
  }
  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ secret, response: token }),
      },
    );
    const data: any = await res.json();
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export function checkFormAvailability(form: any): {
  available: boolean;
  reason?: string;
  message?: string;
  statusCode?: number;
} {
  if (!form) {
    return {
      available: false,
      reason: "not_found",
      message: "Form not found.",
      statusCode: 404,
    };
  }
  const customMsg = form.accessControl?.unavailableMessage;
  if (form.isSuspended) {
    return {
      available: false,
      reason: "suspended",
      message: customMsg || "This form has been suspended by an administrator.",
      statusCode: 403,
    };
  }
  if (form.status !== "ACTIVE") {
    if (
      form.status === "PUBLISHED" &&
      form.scheduledAt &&
      new Date(form.scheduledAt).getTime() > Date.now()
    ) {
      return {
        available: false,
        reason: "scheduled",
        message: customMsg || "This form is not open for submissions yet.",
        statusCode: 403,
      };
    }
    return {
      available: false,
      reason: "unpublished",
      message: customMsg || "This form is currently unpublished or inactive.",
      statusCode: 404,
    };
  }
  if (form.isPaused) {
    return {
      available: false,
      reason: "paused",
      message: customMsg || "Submissions for this form are currently paused.",
      statusCode: 403,
    };
  }
  const effectiveExpiry = form.expirySettings?.expiresAt || form.expiresAt;
  const expiryDisabled = form.expirySettings?.mode === "never" && !form.expiresAt;
  if (
    !expiryDisabled &&
    effectiveExpiry &&
    new Date(effectiveExpiry).getTime() < Date.now()
  ) {
    return {
      available: false,
      reason: "expired",
      message:
        form.expirySettings?.closedMessage ||
        customMsg ||
        "This form has expired and is no longer accepting responses.",
      statusCode: 403,
    };
  }
  if (
    typeof form.maxResponses === "number" &&
    form.maxResponses > 0 &&
    (form.responseCount || 0) >= form.maxResponses
  ) {
    return {
      available: false,
      reason: "limit_reached",
      message:
        customMsg || "This form has reached its maximum number of responses.",
      statusCode: 403,
    };
  }
  return { available: true };
}

export function extractOptionalUser(req: Request): { id?: string; email?: string } | null {
  const token = req.headers.authorization?.split(" ")[1] || req.cookies?.token;
  if (!token) return null;
  try {
    return jwt.verify(token, config.jwtSecret) as { id: string; email: string };
  } catch {
    return null;
  }
}

// GET /api/public/forms/:slug
