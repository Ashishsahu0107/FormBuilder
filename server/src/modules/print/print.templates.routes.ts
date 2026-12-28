import { Router, Response } from "express";
import { Form } from "@/models/Form.model";
import { PrintTemplate } from "@/models/PrintTemplate.model";
import { PrintHistory } from "@/models/PrintHistory.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { printTemplateCreateSchema } from "./print.schema";

const router = Router();

async function authorizeFormAccess(req: AuthRequest, formId: string) {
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

// --- GET /api/forms/:id/print-templates ---
router.get(
  "/:id/print-templates",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const templates = await PrintTemplate.find({
        $or: [
          { workspaceId: access.form.workspaceId || "default" },
          { isPublic: true },
        ],
      })
        .sort({ updatedAt: -1 })
        .lean();

      return sendSuccess(
        res,
        templates.map((t: any) => ({ ...t, id: String(t._id) })),
      );
    } catch (error) {
      console.error("[GET /forms/:id/print-templates]", error);
      return sendError(res, "Failed to load print templates");
    }
  },
);

// --- POST /api/forms/:id/print-templates ---
router.post(
  "/:id/print-templates",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const parsed = printTemplateCreateSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid print template payload",
          400,
        );
      }

      const template = await PrintTemplate.create({
        ...parsed.data,
        formId: String(access.form._id),
        workspaceId: access.form.workspaceId || "default",
        createdBy: req.user!.id,
      });

      return sendSuccess(res, template, "Print template saved", 201);
    } catch (error) {
      console.error("[POST /forms/:id/print-templates]", error);
      return sendError(res, "Failed to create print template");
    }
  },
);

// --- PATCH /api/forms/:id/print-templates/:templateId ---
router.patch(
  "/:id/print-templates/:templateId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const template = await PrintTemplate.findOne({
        _id: req.params.templateId,
        workspaceId: access.form.workspaceId || "default",
      });
      if (!template) {
        return sendError(res, "Print template not found", 404);
      }

      if (req.body?.name) template.name = String(req.body.name);
      if (req.body?.description !== undefined) {
        template.description = String(req.body.description);
      }
      if (req.body?.category) template.category = String(req.body.category);
      if (req.body?.printSettings) {
        template.printSettings = req.body.printSettings;
        template.markModified("printSettings");
      }

      await template.save();
      return sendSuccess(res, template, "Print template updated");
    } catch (error) {
      console.error("[PATCH /forms/:id/print-templates/:templateId]", error);
      return sendError(res, "Failed to update print template");
    }
  },
);

// --- DELETE /api/forms/:id/print-templates/:templateId ---
router.delete(
  "/:id/print-templates/:templateId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const deleted = await PrintTemplate.findOneAndDelete({
        _id: req.params.templateId,
        workspaceId: access.form.workspaceId || "default",
      });
      if (!deleted) {
        return sendError(res, "Print template not found", 404);
      }

      return sendSuccess(res, { id: req.params.templateId }, "Template deleted");
    } catch (error) {
      console.error("[DELETE /forms/:id/print-templates/:templateId]", error);
      return sendError(res, "Failed to delete print template");
    }
  },
);

// --- GET /api/forms/:id/print-history ---
router.get(
  "/:id/print-history",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const history = await PrintHistory.find({
        formId: String(access.form._id),
      })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();

      return sendSuccess(
        res,
        history.map((h: any) => ({ ...h, id: String(h._id) })),
      );
    } catch (error) {
      console.error("[GET /forms/:id/print-history]", error);
      return sendError(res, "Failed to load print history");
    }
  },
);

export default router;
