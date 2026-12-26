import { Router, Response } from "express";
import { z } from "zod";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Theme } from "@/models/Theme.model";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { AuditLog } from "@/models/AuditLog.model";
import { sendSuccess, sendError } from "@/utils/response";
import {
  themeConfigSchema,
  sanitizeCustomCss,
} from "@/utils/theme-validation";

const router = Router();

const createThemePayload = z.object({
  name: z.string().min(1, "Theme name is required").max(100),
  config: themeConfigSchema,
});

const updateThemePayload = z.object({
  name: z.string().min(1).max(100).optional(),
  config: themeConfigSchema.optional(),
});

// GET /api/themes
router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const customThemes = await Theme.find({ userId: req.user!.id }).sort({
      updatedAt: -1,
    });
    return sendSuccess(res, customThemes);
  } catch (error) {
    console.error("[GET /themes]", error);
    return sendError(res, "Failed to fetch custom themes");
  }
});

// POST /api/themes
router.post("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createThemePayload.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid theme payload",
        400,
      );
    }

    const config = {
      ...parsed.data.config,
      customCss: sanitizeCustomCss(parsed.data.config.customCss),
    };

    const theme = await Theme.create({
      name: parsed.data.name,
      userId: req.user!.id,
      config,
    });

    return sendSuccess(res, theme, "Custom theme saved", 201);
  } catch (error) {
    console.error("[POST /themes]", error);
    return sendError(res, "Failed to create theme");
  }
});

// PATCH /api/themes/:id
router.patch("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = updateThemePayload.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, "Invalid theme update", 400);
    }

    const theme = await Theme.findById(req.params.id);
    if (!theme) return sendError(res, "Theme not found", 404);
    if (
      theme.userId !== req.user!.id &&
      req.user!.role !== "ADMIN" &&
      req.user!.role !== "SUPER_ADMIN"
    ) {
      return sendError(res, "Unauthorized to update this theme", 403);
    }

    if (parsed.data.name) theme.name = parsed.data.name;
    if (parsed.data.config) {
      theme.config = {
        ...parsed.data.config,
        customCss: sanitizeCustomCss(parsed.data.config.customCss),
      };
    }
    await theme.save();

    return sendSuccess(res, theme, "Theme updated");
  } catch (error) {
    console.error("[PATCH /themes/:id]", error);
    return sendError(res, "Failed to update theme");
  }
});

// DELETE /api/themes/:id
router.delete(
  "/:id",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const theme = await Theme.findById(req.params.id);
      if (!theme) return sendError(res, "Theme not found", 404);
      if (
        theme.userId !== req.user!.id &&
        req.user!.role !== "ADMIN" &&
        req.user!.role !== "SUPER_ADMIN"
      ) {
        return sendError(res, "Unauthorized to delete this theme", 403);
      }

      await Theme.deleteOne({ _id: theme._id });
      return sendSuccess(res, null, "Theme deleted");
    } catch (error) {
      console.error("[DELETE /themes/:id]", error);
      return sendError(res, "Failed to delete theme");
    }
  },
);

// PATCH /api/forms/:id/theme (mounted via formThemeRouter or directly)
export const formThemeRouter = Router();

formThemeRouter.patch(
  "/:id/theme",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const parsed = z
        .object({ themeConfig: themeConfigSchema })
        .safeParse(req.body);
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid theme configuration",
          400,
        );
      }

      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      if (
        req.user!.role !== "ADMIN" &&
        req.user!.role !== "SUPER_ADMIN" &&
        form.createdBy.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to update form theme", 403);
      }

      const cleanConfig = {
        ...parsed.data.themeConfig,
        customCss: sanitizeCustomCss(parsed.data.themeConfig.customCss),
      };

      form.themeConfig = cleanConfig;
      if (cleanConfig.name) form.theme = cleanConfig.name;
      await form.save();

      // Also sync into draft currentVersion schema settings if DRAFT
      if (form.currentVersionId) {
        const version = await FormVersion.findById(form.currentVersionId);
        if (version && version.status === "DRAFT" && version.schema) {
          version.schema = {
            ...version.schema,
            settings: {
              ...(version.schema.settings || {}),
              themeConfig: cleanConfig,
            },
          };
          await version.save();
        }
      }

      await AuditLog.create({
        userId: req.user!.id,
        action: "FORM_THEME_UPDATED",
        resource: "FORM",
        resourceId: form.id,
      });

      return sendSuccess(
        res,
        { themeConfig: form.themeConfig },
        "Form theme updated",
      );
    } catch (error) {
      console.error("[PATCH /forms/:id/theme]", error);
      return sendError(res, "Failed to update form theme");
    }
  },
);

formThemeRouter.post(
  "/:id/theme/reset",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      if (
        req.user!.role !== "ADMIN" &&
        req.user!.role !== "SUPER_ADMIN" &&
        form.createdBy.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to reset form theme", 403);
      }

      form.themeConfig = undefined;
      form.theme = "default";
      await form.save();

      if (form.currentVersionId) {
        const version = await FormVersion.findById(form.currentVersionId);
        if (version && version.status === "DRAFT" && version.schema?.settings) {
          const nextSettings = { ...version.schema.settings };
          delete nextSettings.themeConfig;
          version.schema = { ...version.schema, settings: nextSettings };
          await version.save();
        }
      }

      return sendSuccess(res, null, "Form theme reset to default");
    } catch (error) {
      console.error("[POST /forms/:id/theme/reset]", error);
      return sendError(res, "Failed to reset form theme");
    }
  },
);

export default router;
