import { Request } from "express";
import { AuditLog, type AuditModule } from "@/models/AuditLog.model";
import { Notification } from "@/models/Notification.model";

// cspell:ignore passwordhash otphash accesstoken refreshtoken apikey cardnumber
const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "otp",
  "otphash",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "privatekey",
  "apikey",
  "cardnumber",
  "cvv",
  "authorization",
]);

export function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[MAX_DEPTH]";
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitizeAuditValue(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export interface RecordAuditInput {
  userId?: string;
  actorEmail?: string;
  tenantId?: string;
  module: AuditModule;
  action: string;
  resource: string;
  resourceId?: string;
  formId?: string;
  description: string;
  status?: "success" | "failure";
  severity?: "info" | "warning" | "critical";
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  details?: Record<string, unknown>;
  req?: Request;
}

export async function recordAuditEvent(input: RecordAuditInput): Promise<void> {
  try {
    const ipAddress =
      input.req?.ip || input.req?.socket?.remoteAddress || undefined;
    const userAgent =
      typeof input.req?.headers?.["user-agent"] === "string"
        ? input.req.headers["user-agent"].slice(0, 240)
        : undefined;

    const status = input.status || "success";
    const severity = input.severity || (status === "failure" ? "warning" : "info");

    await AuditLog.create({
      userId: input.userId,
      actorEmail: input.actorEmail,
      tenantId: input.tenantId || "default",
      module: input.module,
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId,
      formId: input.formId,
      description: input.description,
      status,
      severity,
      before: input.before
        ? (sanitizeAuditValue(input.before) as Record<string, unknown>)
        : undefined,
      after: input.after
        ? (sanitizeAuditValue(input.after) as Record<string, unknown>)
        : undefined,
      details: input.details
        ? (sanitizeAuditValue(input.details) as Record<string, unknown>)
        : undefined,
      ipAddress,
      userAgent,
    });

    // Security alert escalation on critical events or repeated failed logins
    if (severity === "critical" && input.userId) {
      await Notification.create({
        userId: input.userId,
        title: `Security Alert: ${input.action}`,
        message: input.description,
        type: "error",
        link: "/audit-logs",
      }).catch(() => {});
    }
  } catch (err) {
    console.error("[AuditLogger] Failed to write audit log:", err);
  }
}

export function computeSchemaFieldChanges(
  beforeSchema: any,
  afterSchema: any,
): {
  added: string[];
  removed: string[];
  modified: string[];
} {
  const getFields = (s: any) => {
    const map = new Map<string, any>();
    for (const sec of s?.sections || []) {
      for (const f of sec?.fields || []) {
        if (f?.id) map.set(f.id, f);
      }
    }
    return map;
  };

  const prevMap = getFields(beforeSchema);
  const nextMap = getFields(afterSchema);

  const added: string[] = [];
  const removed: string[] = [];
  const modified: string[] = [];

  for (const [id, f] of nextMap.entries()) {
    if (!prevMap.has(id)) {
      added.push(f.label || id);
    } else if (JSON.stringify(prevMap.get(id)) !== JSON.stringify(f)) {
      modified.push(f.label || id);
    }
  }
  for (const [id, f] of prevMap.entries()) {
    if (!nextMap.has(id)) {
      removed.push(f.label || id);
    }
  }

  return { added, removed, modified };
}
