import { Router, Response } from "express";
import crypto from "crypto";
import QRCode from "qrcode";
import PDFDocument from "pdfkit";
import { z } from "zod";
import printSchedulesRoutes from "./access-automation.print-schedules.routes";
import { Form } from "@/models/Form.model";
import { FormSchedule } from "@/models/FormSchedule.model";
import { PrintHistory } from "@/models/PrintHistory.model";
import { User } from "@/models/User.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { config } from "@/config";
import { sendSuccess, sendError } from "@/utils/response";
import { escapeRegex, sanitizeSpreadsheetCell } from "@/utils/sanitize";
import { dispatchFormLifecycleWebhook } from "@/utils/automation-dispatcher";
import { processDueSchedules } from "@/workers/scheduler.worker";

const router = Router();

async function verifyFormAccess(req: AuthRequest, formId: string) {
  const form = await Form.findOne({ _id: formId, deletedAt: null });
  if (!form) return { error: "Form not found", status: 404 as const };
  const isPrivileged =
    req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
  const isOwner = String(form.createdBy) === req.user!.id;
  if (!isPrivileged && !isOwner) {
    return { error: "Unauthorized to access this form", status: 403 as const };
  }
  return { form };
}

function buildQrPublicUrl(form: any): string {
  const slug = form.slug || form.publicId || String(form._id);
  const token = form.qrSettings?.token || "";
  const base = `${config.clientUrl.replace(/\/$/, "")}/f/${slug}`;
  return token ? `${base}?qr=${encodeURIComponent(token)}` : `${base}?qr=1`;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeQrHex(val: unknown, fallback: string): string {
  return typeof val === "string" && HEX_COLOR_RE.test(val.trim())
    ? val.trim()
    : fallback;
}

function formatQrResponse(form: any, qrUrl: string, svg: string) {
  const qr = form.qrSettings || {};
  const scanCount = qr.scanCount || 0;
  const views = form.views || 0;
  const responseCount = form.responseCount || 0;
  const scanConversionRate =
    scanCount > 0
      ? Math.min(100, Math.round((responseCount / scanCount) * 1000) / 10)
      : 0;
  const overallConversionRate =
    views > 0
      ? Math.min(100, Math.round((responseCount / views) * 1000) / 10)
      : 0;

  return {
    enabled: qr.enabled ?? true,
    token: qr.token,
    scanCount,
    views,
    responseCount,
    scanConversionRate,
    overallConversionRate,
    lastScannedAt: qr.lastScannedAt || null,
    publicUrl: qrUrl,
    directUrl: `${config.clientUrl.replace(/\/$/, "")}/f/${form.slug || form.publicId || String(form._id)}`,
    fgColor: sanitizeQrHex(qr.fgColor, "#111827"),
    bgColor: sanitizeQrHex(qr.bgColor, "#ffffff"),
    size: typeof qr.size === "number" ? qr.size : 320,
    logoUrl: qr.logoUrl || "",
    posterTitle: qr.posterTitle || "",
    posterSubtitle: qr.posterSubtitle || "",
    svg,
  };
}

// ==========================================
// 1. QR CODE FORM ACCESS
// ==========================================
router.get(
  "/forms/:id/qr",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      if (!form.qrSettings?.token) {
        form.qrSettings = {
          enabled: form.qrSettings?.enabled ?? true,
          token: crypto.randomBytes(8).toString("hex"),
          scanCount: form.qrSettings?.scanCount || 0,
          lastScannedAt: form.qrSettings?.lastScannedAt,
          fgColor: "#111827",
          bgColor: "#ffffff",
          size: 320,
        };
        await form.save();
      }

      const qrUrl = buildQrPublicUrl(form);
      const fg = sanitizeQrHex(form.qrSettings.fgColor, "#111827");
      const bg = sanitizeQrHex(form.qrSettings.bgColor, "#ffffff");
      const width = Math.max(160, Math.min(1024, form.qrSettings.size || 320));
      const svg = await QRCode.toString(qrUrl, {
        type: "svg",
        margin: 1,
        width,
        color: { dark: fg, light: bg },
      });

      return sendSuccess(res, formatQrResponse(form, qrUrl, svg));
    } catch (error) {
      console.error("[GET /forms/:id/qr]", error);
      return sendError(res, "Failed to load QR settings");
    }
  },
);

router.patch(
  "/forms/:id/qr",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      const current = form.qrSettings || {
        enabled: true,
        token: crypto.randomBytes(8).toString("hex"),
        scanCount: 0,
      };

      if (typeof req.body?.enabled === "boolean") {
        current.enabled = req.body.enabled;
      }
      if (req.body?.regenerate === true) {
        current.token = crypto.randomBytes(8).toString("hex");
      }
      if (req.body?.fgColor !== undefined) {
        current.fgColor = sanitizeQrHex(req.body.fgColor, current.fgColor || "#111827");
      }
      if (req.body?.bgColor !== undefined) {
        current.bgColor = sanitizeQrHex(req.body.bgColor, current.bgColor || "#ffffff");
      }
      if (typeof req.body?.size === "number") {
        current.size = Math.max(160, Math.min(1024, Math.round(req.body.size)));
      }
      if (typeof req.body?.logoUrl === "string") {
        current.logoUrl = req.body.logoUrl.slice(0, 500_000);
      }
      if (typeof req.body?.posterTitle === "string") {
        current.posterTitle = req.body.posterTitle.trim().slice(0, 120);
      }
      if (typeof req.body?.posterSubtitle === "string") {
        current.posterSubtitle = req.body.posterSubtitle.trim().slice(0, 300);
      }

      form.qrSettings = current;
      form.markModified("qrSettings");
      await form.save();

      const qrUrl = buildQrPublicUrl(form);
      const fg = sanitizeQrHex(current.fgColor, "#111827");
      const bg = sanitizeQrHex(current.bgColor, "#ffffff");
      const width = Math.max(160, Math.min(1024, current.size || 320));
      const svg = await QRCode.toString(qrUrl, {
        type: "svg",
        margin: 1,
        width,
        color: { dark: fg, light: bg },
      });

      return sendSuccess(res, formatQrResponse(form, qrUrl, svg));
    } catch (error) {
      console.error("[PATCH /forms/:id/qr]", error);
      return sendError(res, "Failed to update QR settings");
    }
  },
);

router.get(
  "/forms/:id/qr/download",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      const format = String(req.query.format || "png").toLowerCase();
      const isPoster = format === "poster" || req.query.poster === "true";
      const qrUrl = buildQrPublicUrl(form);
      const safeSlug = (form.slug || "form").replace(/[^a-zA-Z0-9_-]/g, "_");
      const fg = sanitizeQrHex(form.qrSettings?.fgColor, "#111827");
      const bg = sanitizeQrHex(form.qrSettings?.bgColor, "#ffffff");
      const size = Math.max(160, Math.min(1024, form.qrSettings?.size || 420));

      if (format === "svg") {
        const svg = await QRCode.toString(qrUrl, {
          type: "svg",
          margin: 2,
          width: size,
          color: { dark: fg, light: bg },
        });
        res.setHeader("Content-Type", "image/svg+xml");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${safeSlug}-qr.svg"`,
        );
        return res.send(svg);
      }

      if (format === "pdf" || isPoster) {
        const pngBuffer = await QRCode.toBuffer(qrUrl, {
          margin: 2,
          width: Math.max(420, size),
          color: { dark: fg, light: bg },
        });
        const doc = new PDFDocument({ size: "A4", margin: 50 });
        const chunks: Buffer[] = [];
        doc.on("data", (c: Buffer) => chunks.push(c));

        if (isPoster) {
          // Printable QR Poster Layout
          doc.rect(0, 0, doc.page.width, 16).fill("#1d4ed8");
          doc.moveDown(2);
          doc
            .font("Helvetica-Bold")
            .fontSize(26)
            .fillColor("#111827")
            .text(
              form.qrSettings?.posterTitle || form.title || "Scan to Open Form",
              { align: "center" },
            );
          doc.moveDown(0.6);
          doc
            .font("Helvetica")
            .fontSize(12)
            .fillColor("#4b5563")
            .text(
              form.qrSettings?.posterSubtitle ||
                "Point your smartphone camera at the QR code below to access and submit this form.",
              { align: "center" },
            );
          doc.moveDown(2);

          const qrSize = 290;
          const qrX = (doc.page.width - qrSize) / 2;
          const qrY = doc.y;
          doc
            .roundedRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 16)
            .lineWidth(1.5)
            .strokeColor("#e5e7eb")
            .stroke();
          doc.image(pngBuffer, qrX, qrY, { width: qrSize, height: qrSize });

          // Optional center logo overlay
          const logoUri = form.qrSettings?.logoUrl;
          if (typeof logoUri === "string" && logoUri.startsWith("data:image/")) {
            const b64 = logoUri.split(",")[1];
            if (b64) {
              try {
                const logoSize = 54;
                const lx = qrX + (qrSize - logoSize) / 2;
                const ly = qrY + (qrSize - logoSize) / 2;
                doc
                  .roundedRect(lx - 4, ly - 4, logoSize + 8, logoSize + 8, 8)
                  .fill("#ffffff");
                doc.image(Buffer.from(b64, "base64"), lx, ly, {
                  fit: [logoSize, logoSize],
                });
              } catch {
                // ignore malformed logo
              }
            }
          }

          doc.y = qrY + qrSize + 36;
          doc
            .font("Helvetica-Bold")
            .fontSize(10)
            .fillColor("#1d4ed8")
            .text(qrUrl, { align: "center" });
        } else {
          doc.fontSize(20).text(form.title || "Form QR Code", { align: "center" });
          doc.moveDown(0.5);
          doc
            .fontSize(10)
            .fillColor("#6b7280")
            .text("Scan this QR code to open and fill the form", {
              align: "center",
            });
          doc.moveDown(1.5);
          doc.image(pngBuffer, (doc.page.width - 260) / 2, doc.y, {
            width: 260,
            height: 260,
          });
          doc.moveDown(15);
          doc
            .fontSize(9)
            .fillColor("#374151")
            .text(qrUrl, { align: "center" });
        }

        const pdfBuffer = await new Promise<Buffer>((resolve) => {
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.end();
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${safeSlug}-${isPoster ? "poster" : "qr"}.pdf"`,
        );
        return res.send(pdfBuffer);
      }

      const pngBuffer = await QRCode.toBuffer(qrUrl, {
        margin: 2,
        width: size,
        color: { dark: fg, light: bg },
      });
      res.setHeader("Content-Type", "image/png");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeSlug}-qr.png"`,
      );
      return res.send(pngBuffer);
    } catch (error) {
      console.error("[GET /forms/:id/qr/download]", error);
      return sendError(res, "Failed to download QR code");
    }
  },
);

// ==========================================
// 2. EXPIRY, DUPLICATE PREVENTION & OFFLINE SETTINGS
// ==========================================
const accessSettingsSchema = z.object({
  expirySettings: z
    .object({
      mode: z.enum(["never", "date", "duration"]).default("never"),
      expiresAt: z.string().nullable().optional(),
      durationValue: z.number().min(1).max(8760).optional(),
      durationUnit: z.enum(["hours", "days"]).optional(),
      closedMessage: z.string().max(500).optional(),
    })
    .optional(),
  duplicatePrevention: z
    .object({
      mode: z.enum(["none", "email", "mobile", "both"]).default("none"),
      message: z.string().max(500).optional(),
      requireVerification: z.boolean().optional(),
    })
    .optional(),
  offlineSettings: z
    .object({
      enabled: z.boolean().default(true),
      maxCachedDays: z.number().min(1).max(90).optional(),
    })
    .optional(),
});

router.get(
  "/forms/:id/access-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);
      const form = access.form;
      return sendSuccess(res, {
        status: form.status,
        expiresAt: form.expiresAt || form.expirySettings?.expiresAt || null,
        expirySettings: form.expirySettings || { mode: "never" },
        duplicatePrevention: form.duplicatePrevention || {
          mode: "none",
          requireVerification: false,
        },
        offlineSettings: form.offlineSettings || {
          enabled: true,
          maxCachedDays: 7,
        },
      });
    } catch (error) {
      console.error("[GET /forms/:id/access-settings]", error);
      return sendError(res, "Failed to load access settings");
    }
  },
);

router.patch(
  "/forms/:id/access-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const parsed = accessSettingsSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid access settings",
          400,
        );
      }

      const form = access.form;
      if (parsed.data.expirySettings) {
        const exp = parsed.data.expirySettings;
        let computedExpiry: Date | undefined;

        if (exp.mode === "date" && exp.expiresAt) {
          computedExpiry = new Date(exp.expiresAt);
        } else if (exp.mode === "duration" && exp.durationValue) {
          const ms =
            exp.durationUnit === "hours"
              ? exp.durationValue * 3600 * 1000
              : exp.durationValue * 24 * 3600 * 1000;
          computedExpiry = new Date(Date.now() + ms);
        }

        form.expirySettings = {
          mode: exp.mode,
          expiresAt: computedExpiry,
          durationValue: exp.durationValue,
          durationUnit: exp.durationUnit || "days",
          closedMessage: exp.closedMessage,
          manuallyReopenedAt: form.expirySettings?.manuallyReopenedAt,
        };
        form.expiresAt = computedExpiry;
        form.markModified("expirySettings");
      }

      if (parsed.data.duplicatePrevention) {
        form.duplicatePrevention = {
          mode: parsed.data.duplicatePrevention.mode,
          message: parsed.data.duplicatePrevention.message,
          requireVerification: Boolean(
            parsed.data.duplicatePrevention.requireVerification,
          ),
        };
        form.markModified("duplicatePrevention");
      }

      if (parsed.data.offlineSettings) {
        form.offlineSettings = {
          enabled: parsed.data.offlineSettings.enabled,
          maxCachedDays: parsed.data.offlineSettings.maxCachedDays || 7,
        };
        form.markModified("offlineSettings");
      }

      await form.save();
      return sendSuccess(res, {
        status: form.status,
        expiresAt: form.expiresAt || null,
        expirySettings: form.expirySettings,
        duplicatePrevention: form.duplicatePrevention,
        offlineSettings: form.offlineSettings,
      });
    } catch (error) {
      console.error("[PATCH /forms/:id/access-settings]", error);
      return sendError(res, "Failed to update access settings");
    }
  },
);

router.post(
  "/forms/:id/reopen",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await verifyFormAccess(req, String(req.params.id));
      if ("error" in access) return sendError(res, access.error, access.status);

      const form = access.form;
      const extendHours = Number(req.body?.extendHours || 0);
      let nextExpiresAt: Date | undefined = undefined;

      if (extendHours > 0) {
        nextExpiresAt = new Date(Date.now() + extendHours * 3600 * 1000);
      } else if (req.body?.expiresAt) {
        nextExpiresAt = new Date(req.body.expiresAt);
      }

      form.status = "ACTIVE";
      form.isPaused = false;
      form.expiresAt = nextExpiresAt;
      form.expirySettings = {
        mode: nextExpiresAt ? "date" : "never",
        expiresAt: nextExpiresAt,
        closedMessage: form.expirySettings?.closedMessage,
        manuallyReopenedAt: new Date(),
      };
      form.markModified("expirySettings");
      await form.save();

      dispatchFormLifecycleWebhook(form, "form.published", {
        reopenedAt: new Date().toISOString(),
      });

      return sendSuccess(res, {
        status: form.status,
        expiresAt: form.expiresAt || null,
        expirySettings: form.expirySettings,
      });
    } catch (error) {
      console.error("[POST /forms/:id/reopen]", error);
      return sendError(res, "Failed to reopen form");
    }
  },
);

router.use(printSchedulesRoutes);

export default router;
