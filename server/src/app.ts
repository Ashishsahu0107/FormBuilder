import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";

import { errorHandler, notFound } from "@/middleware/error.middleware";
import {
  sanitizeNoSql,
  requestContext,
} from "@/middleware/security.middleware";
import { config } from "@/config";

import authRoutes from "@/modules/auth/auth.routes";
import formsRoutes from "@/modules/forms/forms.routes";
import versionsRoutes from "@/modules/versions/versions.routes";
import workflowRoutes from "@/modules/workflow/workflow.routes";
import publicRoutes from "@/modules/public/public.routes";
import submissionsRoutes from "@/modules/submissions/submissions.routes";
import templatesRoutes from "@/modules/templates/templates.routes";
import fieldGroupsRoutes from "@/modules/field-groups/field-groups.routes";
import dashboardRoutes from "@/modules/dashboard/dashboard.routes";
import analyticsRoutes from "@/modules/analytics/analytics.routes";
import auditRoutes from "@/modules/audit/audit.routes";
import uiConfigRoutes from "@/modules/ui-config/ui-config.routes";
import themesRoutes, { formThemeRouter } from "@/modules/themes/themes.routes";
import automationsRoutes from "@/modules/automations/automations.routes";
import printRoutes from "@/modules/print/print.routes";
import accessAutomationRoutes from "@/modules/access-automation/access-automation.routes";
import adminRoutes from "@/modules/super-admin/admin.routes";
import paymentWebhooksRoutes from "@/modules/super-admin/payment-webhooks.routes";
import supportRoutes from "@/modules/support/support.routes";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.set("etag", false);
  app.use(
    helmet({
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      // cspell:ignore hsts
      hsts:
        config.nodeEnv === "production"
          ? { maxAge: 31536000, includeSubDomains: true }
          : false,
    }),
  );
  app.use(compression());
  app.use(requestContext);

  // Prevent stale browser/304 caching on authenticated dynamic API responses
  app.use(
    [
      "/api/auth",
      "/api/forms",
      "/api/templates",
      "/api/field-groups",
      "/api/dashboard",
      "/api/analytics",
      "/api/audit-logs",
      "/api/ui-config",
      "/api/admin",
      "/api/print-history",
    ],
    (_req, res, next) => {
      res.setHeader(
        "Cache-Control",
        "private, no-store, no-cache, must-revalidate",
      );
      res.setHeader("Pragma", "no-cache");
      next();
    },
  );

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || config.clientUrl)
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const isDevLocalOrigin = (origin: string) =>
    /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(
      origin,
    );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (config.nodeEnv !== "production" && isDevLocalOrigin(origin))
        ) {
          callback(null, true);
        } else {
          callback(new Error("Not allowed by CORS"));
        }
      },
      credentials: true,
    }),
  );

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many requests, please try again later.",
    },
  });
  app.use("/api", limiter);

  if (config.nodeEnv !== "test") {
    app.use(morgan(config.nodeEnv === "development" ? "dev" : "combined"));
  }
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(cookieParser());
  app.use(sanitizeNoSql);

  app.get("/api/health", (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      success: dbReady,
      status: dbReady ? "healthy" : "degraded",
      dbState: mongoose.connection.readyState,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      requestId: (req as any).requestId,
    });
  });

  app.get("/", (_req, res) => {
    res.json({ success: true, message: "Form Builder SaaS API" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/forms", formsRoutes);
  app.use("/api/forms", versionsRoutes);
  app.use("/api/forms", workflowRoutes);
  app.use("/api/forms", formThemeRouter);
  app.use("/api/forms", printRoutes);
  app.use("/api", accessAutomationRoutes);
  app.use("/api/forms/:id", automationsRoutes);
  app.use("/api/forms/:id/submissions", submissionsRoutes);
  app.use("/api/templates", templatesRoutes);
  app.use("/api/field-groups", fieldGroupsRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/analytics", analyticsRoutes);
  app.use("/api/audit-logs", auditRoutes);
  app.use("/api/ui-config", uiConfigRoutes);
  app.use("/api/themes", themesRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/webhooks/payments", paymentWebhooksRoutes);
  app.use("/api/support", supportRoutes);
  app.use("/api/public", publicRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
