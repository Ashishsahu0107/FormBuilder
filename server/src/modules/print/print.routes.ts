import { Router, Response } from "express";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { Submission } from "@/models/Submission.model";
import { PrintTemplate } from "@/models/PrintTemplate.model";
import { PrintHistory } from "@/models/PrintHistory.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import {
  printSettingsSchema,
  pdfExportBodySchema,
  printTemplateCreateSchema,
} from "./print.schema";
import {
  mergePrintSettings,
  computePaginatedLayout,
  generateFormPdfBuffer,
} from "./print.service";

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

// --- GET /api/forms/:id/print-settings ---
router.get(
  "/:id/print-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const settings = mergePrintSettings(access.form.printSettings);
      return sendSuccess(res, settings);
    } catch (error) {
      console.error("[GET /forms/:id/print-settings]", error);
      return sendError(res, "Failed to load print settings");
    }
  },
);

// --- PATCH /api/forms/:id/print-settings ---
router.patch(
  "/:id/print-settings",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const current = mergePrintSettings(access.form.printSettings);
      const mergedInput = {
        ...current,
        ...(req.body || {}),
        margins: {
          ...current.margins,
          ...(req.body?.margins || {}),
        },
        header: {
          ...current.header,
          ...(req.body?.header || {}),
        },
        footer: {
          ...current.footer,
          ...(req.body?.footer || {}),
        },
        pageNumbering: {
          ...current.pageNumbering,
          ...(req.body?.pageNumbering || {}),
        },
        pageBorder: {
          ...current.pageBorder,
          ...(req.body?.pageBorder || {}),
        },
        layout: {
          ...current.layout,
          ...(req.body?.layout || {}),
        },
      };

      const parsed = printSettingsSchema.safeParse(mergedInput);
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid print settings",
          400,
        );
      }

      access.form.printSettings = parsed.data;
      access.form.markModified("printSettings");
      await access.form.save();

      return sendSuccess(res, parsed.data, "Print settings saved");
    } catch (error) {
      console.error("[PATCH /forms/:id/print-settings]", error);
      return sendError(res, "Failed to save print settings");
    }
  },
);

// --- POST /api/forms/:id/print-preview ---
router.post(
  "/:id/print-preview",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const version = access.form.currentVersionId
        ? await FormVersion.findById(access.form.currentVersionId).lean()
        : null;
      if (!version) {
        return sendError(res, "Active form version not found", 404);
      }

      const mode = req.body?.mode === "filled" ? "filled" : "blank";
      const answers =
        req.body?.answers && typeof req.body.answers === "object"
          ? req.body.answers
          : {};
      const effectiveSettings = mergePrintSettings({
        ...(access.form.printSettings || {}),
        ...(req.body?.printSettings || {}),
      });

      const layout = computePaginatedLayout(
        version.schema,
        effectiveSettings,
        mode,
        answers,
      );

      await PrintHistory.create({
        formId: String(access.form._id),
        formTitle: access.form.title,
        workspaceId: access.form.workspaceId || "default",
        userId: req.user!.id,
        userName: req.user!.email,
        action: "print_preview",
        mode,
        paperSize: effectiveSettings.paperSize,
        layoutType: effectiveSettings.printTheme || "Standard",
        copies: 1,
        pageCount: layout.pageCount,
      });

      return sendSuccess(res, {
        ...layout,
        printSettings: effectiveSettings,
      });
    } catch (error) {
      console.error("[POST /forms/:id/print-preview]", error);
      return sendError(res, "Failed to compute print preview");
    }
  },
);

// --- GET /api/forms/:id/submissions/:submissionId/print ---
router.get(
  "/:id/submissions/:submissionId/print",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const submission = await Submission.findOne({
        _id: req.params.submissionId,
        formId: access.form._id,
        workspaceId: access.form.workspaceId || "default",
      }).lean();

      if (!submission) {
        return sendError(res, "Submission not found", 404);
      }

      const version =
        (submission.formVersionId
          ? await FormVersion.findById(submission.formVersionId).lean()
          : null) ||
        (access.form.currentVersionId
          ? await FormVersion.findById(access.form.currentVersionId).lean()
          : null);

      if (!version) {
        return sendError(res, "Form version not found", 404);
      }

      const printSettings = mergePrintSettings(access.form.printSettings);
      const layout = computePaginatedLayout(
        version.schema,
        printSettings,
        "filled",
        (submission.data as Record<string, unknown>) || {},
      );

      return sendSuccess(res, {
        form: {
          id: String(access.form._id),
          title: access.form.title,
          description: access.form.description,
        },
        schema: version.schema,
        printSettings,
        submission: {
          id: String(submission._id),
          data: submission.data || {},
          submittedAt: submission.submittedAt || submission.createdAt,
          respondentEmail: (submission as any).respondent?.email,
          respondentName: (submission as any).respondent?.name,
          status: submission.status,
        },
        layout,
      });
    } catch (error) {
      console.error("[GET /forms/:id/submissions/:submissionId/print]", error);
      return sendError(res, "Failed to prepare submission print data");
    }
  },
);

// --- POST /api/forms/:id/pdf/export ---
router.post(
  "/:id/pdf/export",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const access = await authorizeFormAccess(req, String(req.params.id));
      if ("error" in access) {
        return sendError(res, access.error, access.status);
      }

      const parsed = pdfExportBodySchema.safeParse(req.body || {});
      if (!parsed.success) {
        return sendError(
          res,
          parsed.error.issues[0]?.message || "Invalid PDF export request",
          400,
        );
      }

      const { mode, submissionId, answers: bodyAnswers, includeRespondentInfo } =
        parsed.data;

      let answers: Record<string, unknown> = bodyAnswers || {};
      let submissionMeta:
        | {
            id?: string;
            submittedAt?: string | Date;
            respondentEmail?: string;
            respondentName?: string;
          }
        | undefined;
      let versionIdToUse = access.form.currentVersionId;

      if (mode === "filled" && submissionId) {
        const submission = await Submission.findOne({
          _id: submissionId,
          formId: access.form._id,
          workspaceId: access.form.workspaceId || "default",
        }).lean();

        if (!submission) {
          return sendError(res, "Submission not found", 404);
        }

        answers = (submission.data as Record<string, unknown>) || {};
        if (submission.formVersionId) {
          versionIdToUse = submission.formVersionId;
        }
        if (includeRespondentInfo) {
          submissionMeta = {
            id: String(submission._id),
            submittedAt: submission.submittedAt || submission.createdAt,
            respondentEmail: (submission as any).respondent?.email,
            respondentName: (submission as any).respondent?.name,
          };
        }
      }

      const version = versionIdToUse
        ? await FormVersion.findById(versionIdToUse).lean()
        : null;
      if (!version) {
        return sendError(res, "Form version not found", 404);
      }

      const effectiveSettings = mergePrintSettings({
        ...(access.form.printSettings || {}),
        ...(parsed.data.printSettings || {}),
      });

      const { buffer, pageCount } = await generateFormPdfBuffer({
        formTitle: access.form.title,
        formDescription: access.form.description,
        schema: version.schema,
        printSettings: effectiveSettings,
        mode,
        answers,
        submissionMeta,
      });

      await PrintHistory.create({
        formId: String(access.form._id),
        formTitle: access.form.title,
        workspaceId: access.form.workspaceId || "default",
        userId: req.user!.id,
        userName: req.user!.email,
        submissionId,
        action: "pdf_export",
        mode,
        paperSize: effectiveSettings.paperSize,
        layoutType: effectiveSettings.printTheme || "Standard",
        copies: 1,
        pageCount,
      });

      const safeTitle = (access.form.slug || "form").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = `${safeTitle}-${mode}.pdf`;

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`,
      );
      res.setHeader("Content-Length", buffer.length);
      return res.send(buffer);
    } catch (error) {
      console.error("[POST /forms/:id/pdf/export]", error);
      return sendError(res, "Failed to generate PDF");
    }
  },
);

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
