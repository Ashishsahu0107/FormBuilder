import { Router, Request, Response } from "express";
import { z } from "zod";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { validate } from "@/middleware/validate.middleware";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import {
  computeSchemaFieldChanges,
  recordAuditEvent,
} from "@/utils/audit-logger";

const router = Router({ mergeParams: true }); // to access :id from parent router

const saveSchemaObj = z.object({
  schema: z.object({
    id: z.string().min(1),
    version: z.number().optional(),
    title: z.string().max(300).optional(),
    description: z.string().max(2000).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
    sections: z.array(
      z.object({
        id: z.string().min(1),
        title: z.string().optional(),
        description: z.string().optional(),
        collapsible: z.boolean().optional(),
        columns: z.number().min(1).max(4).optional(),
        fields: z.array(z.record(z.string(), z.unknown())),
      }),
    ),
    logic: z.array(z.record(z.string(), z.unknown())).optional(),
  }),
});

// --- GET /api/forms/:id/versions ---
router.get(
  "/:id/versions",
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
        return sendError(res, "Unauthorized to access this form", 403);
      }

      const versions = await FormVersion.find({ formId: req.params.id })
        .sort({ versionNumber: -1 })
        .populate("createdBy", "name")
        .populate("approvedBy", "name");
      return sendSuccess(res, versions);
    } catch (error) {
      console.error("[GET /versions]", error);
      return sendError(res, "Failed to fetch versions");
    }
  },
);

// --- POST /api/forms/:id/versions ---
router.post(
  "/:id/versions",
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
        return sendError(res, "Unauthorized to access this form", 403);
      }

      const latestVersion = await FormVersion.findOne({ formId: form.id }).sort(
        { versionNumber: -1 },
      );
      if (!latestVersion)
        return sendError(res, "No previous version found", 400);

      const newVersion = await FormVersion.create({
        formId: form.id,
        versionNumber: latestVersion.versionNumber + 1,
        createdBy: req.user!.id,
        schema: latestVersion.schema, // copy schema
        status: "DRAFT",
      });

      form.currentVersionId = newVersion.id;
      form.status = "DRAFT";
      await form.save();

      return sendSuccess(res, newVersion, "New draft version created", 201);
    } catch (error) {
      console.error("[POST /versions]", error);
      return sendError(res, "Failed to create version");
    }
  },
);

// --- GET /api/forms/:id/versions/:versionId ---
router.get(
  "/:id/versions/:versionId",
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
        return sendError(res, "Unauthorized to access this form", 403);
      }

      const version = await FormVersion.findOne({
        _id: req.params.versionId,
        formId: form.id,
      });
      if (!version) return sendError(res, "Version not found", 404);

      return sendSuccess(res, version);
    } catch (error) {
      console.error("[GET /versions/:versionId]", error);
      return sendError(res, "Failed to fetch version");
    }
  },
);

// --- PATCH /api/forms/:id/versions/:versionId ---
router.patch(
  "/:id/versions/:versionId",
  authenticate,
  validate(saveSchemaObj),
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      if (
        req.user!.role !== "ADMIN" &&
        req.user!.role !== "SUPER_ADMIN" &&
        form.createdBy.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to access this form", 403);
      }

      const version = await FormVersion.findOne({
        _id: req.params.versionId,
        formId: form.id,
      });
      if (!version) return sendError(res, "Version not found", 404);

      let targetVersion = version;
      if (targetVersion.status !== "DRAFT") {
        // Auto-branch into a DRAFT version when editing a published/reviewed version
        const existingDraft = await FormVersion.findOne({
          formId: form.id,
          status: "DRAFT",
        }).sort({ versionNumber: -1 });

        if (existingDraft) {
          targetVersion = existingDraft;
        } else {
          const latestVersion = await FormVersion.findOne({
            formId: form.id,
          }).sort({ versionNumber: -1 });
          targetVersion = await FormVersion.create({
            formId: form.id,
            versionNumber: (latestVersion?.versionNumber || 1) + 1,
            createdBy: req.user!.id,
            schema: req.body.schema,
            status: "DRAFT",
          });
        }
        form.currentVersionId = targetVersion.id;
      }

      const beforeSchema = targetVersion.schema;
      targetVersion.schema = req.body.schema;
      await targetVersion.save();

      const diff = computeSchemaFieldChanges(beforeSchema, req.body.schema);
      const changeSummary = [
        diff.added.length ? `+${diff.added.length} added` : "",
        diff.modified.length ? `~${diff.modified.length} modified` : "",
        diff.removed.length ? `-${diff.removed.length} deleted` : "",
      ]
        .filter(Boolean)
        .join(", ");

      recordAuditEvent({
        userId: req.user!.id,
        actorEmail: req.user!.email,
        tenantId: form.workspaceId || "default",
        module: "form_builder",
        action:
          diff.added.length > 0 && diff.removed.length === 0 && diff.modified.length === 0
            ? "FIELD_ADDED"
            : diff.removed.length > 0 && diff.added.length === 0
              ? "FIELD_DELETED"
              : diff.modified.length > 0
                ? "FIELD_MODIFIED"
                : "SCHEMA_SAVED",
        resource: "FormVersion",
        resourceId: targetVersion.id,
        formId: form.id,
        description: changeSummary
          ? `Updated form "${form.title}" fields (${changeSummary})`
          : `Saved schema for form "${form.title}"`,
        before: { fieldCount: (beforeSchema?.sections || []).reduce((a: number, s: any) => a + (s.fields?.length || 0), 0) },
        after: {
          fieldCount: (req.body.schema?.sections || []).reduce((a: number, s: any) => a + (s.fields?.length || 0), 0),
          ...diff,
        },
        req,
      }).catch(() => {});

      // Keep parent form updatedAt & title/description in sync
      if (req.body.schema.title && req.body.schema.title !== form.title) {
        form.title = String(req.body.schema.title).slice(0, 300);
      }
      if (req.body.schema.description !== undefined) {
        form.description = String(req.body.schema.description).slice(0, 2000);
      }
      if (req.body.schema.settings?.theme) {
        form.theme = String(req.body.schema.settings.theme);
      }
      form.updatedAt = new Date();
      await form.save();

      return sendSuccess(res, targetVersion, "Schema saved successfully");
    } catch (error) {
      console.error("[PATCH /versions/:versionId]", error);
      return sendError(res, "Failed to save schema");
    }
  },
);

export default router;
