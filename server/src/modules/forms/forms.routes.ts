import { Router, Request, Response } from "express";
import { z } from "zod";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { enforceFormLimit } from "@/utils/plan-limits";
import { Submission } from "@/models/Submission.model";
import { AuditLog } from "@/models/AuditLog.model";
import { Notification } from "@/models/Notification.model";
import { validate } from "@/middleware/validate.middleware";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError, sendPaginated } from "@/utils/response";
import { escapeRegex } from "@/utils/sanitize";
import { enqueueWorkflowTrigger } from "@/utils/workflow-engine";
import { recordAuditEvent } from "@/utils/audit-logger";
import slugify from "slugify";
import { v4 as uuidv4 } from "uuid";

const router = Router();

const createFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  category: z.string().optional(),
});

const updateFormSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

// --- POST /api/forms ---
router.post(
  "/",
  authenticate,
  validate(createFormSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const limitCheck = await enforceFormLimit(req.user!.id);
      if (!limitCheck.allowed) {
        return sendError(res, limitCheck.message || "Plan form limit reached", 403);
      }

      const { title, description, category } = req.body;

      // Generate unique slug
      let baseSlug = slugify(title, { lower: true, strict: true });
      if (!baseSlug) baseSlug = "form";
      let slug = baseSlug;
      let counter = 1;
      while (await Form.findOne({ slug })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }

      // Create Form
      const form = await Form.create({
        title,
        slug,
        description,
        category,
        createdBy: req.user!.id,
      });

      // Create Initial Draft Version
      const version = await FormVersion.create({
        formId: form.id,
        versionNumber: 1,
        createdBy: req.user!.id,
        schema: {
          id: uuidv4(),
          version: 1,
          title,
          description: description || "",
          settings: {
            submitButtonText: "Submit",
            successMessage: "Thank you for your submission!",
            isMultiStep: false,
          },
          sections: [{ id: uuidv4(), title: "", fields: [] }],
          logic: [],
        },
      });

      // Update form with current version
      await Form.findByIdAndUpdate(form.id, { currentVersionId: version.id });

      await AuditLog.create({
        userId: req.user!.id,
        action: "FORM_CREATED",
        resource: "FORM",
        resourceId: form.id,
        details: { title: form.title },
      });

      await Notification.create({
        userId: req.user!.id,
        title: "Form Created",
        message: `"${form.title}" was created as a draft.`,
        type: "info",
        link: `/forms/${form.id}/builder`,
      });

      const updatedForm = await Form.findById(form.id).populate(
        "currentVersionId",
      );
      recordAuditEvent({
        userId: req.user!.id,
        actorEmail: req.user!.email,
        tenantId: form.workspaceId || "default",
        module: "forms",
        action: "FORM_CREATED",
        resource: "Form",
        resourceId: form.id,
        formId: form.id,
        description: `Created form "${form.title}"`,
        after: { title: form.title, category: form.category, status: form.status },
        req,
      }).catch(() => {});
      const formJson: any = updatedForm ? updatedForm.toJSON() : null;
      if (formJson && typeof formJson.currentVersionId === "object") {
        formJson.currentVersion = formJson.currentVersionId;
        formJson.currentVersionId = formJson.currentVersion.id;
      }

      return sendSuccess(res, formJson, "Form created successfully", 201);
    } catch (error) {
      console.error("[POST /forms]", error);
      return sendError(res, "Failed to create form");
    }
  },
);

// --- GET /api/forms ---
router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);
    const status = req.query.status as string;
    const search = req.query.search as string;
    const category = req.query.category as string;
    const sortBy = (req.query.sortBy as string) || "updatedAt";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;

    const allowedSortFields = ["updatedAt", "createdAt", "title", "views"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "updatedAt";

    const query: any = { deletedAt: null };

    // Non-admins can see their own forms; Approvers can also see forms in the review queue
    if (req.user!.role === "APPROVER") {
      query.$or = [
        { createdBy: req.user!.id },
        { status: { $in: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED"] } },
      ];
    } else if (req.user!.role !== "ADMIN" && req.user!.role !== "SUPER_ADMIN") {
      query.createdBy = req.user!.id;
    }

    if (status && status !== "ALL") {
      if (status === "PUBLISHED") {
        query.status = { $in: ["PUBLISHED", "ACTIVE"] };
      } else {
        query.status = status;
      }
    }
    if (category) query.category = category;
    if (search) {
      const safeSearch = escapeRegex(search);
      query.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { slug: { $regex: safeSearch, $options: "i" } },
      ];
    }

    const forms = await Form.find(query)
      .sort({ [sortField]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("createdBy", "name email")
      .populate("currentVersionId", "versionNumber status")
      .lean();

    const formIds = forms.map((f: any) => String(f._id));
    const counts =
      formIds.length > 0
        ? await Submission.aggregate([
            { $match: { formId: { $in: formIds } } },
            { $group: { _id: "$formId", count: { $sum: 1 } } },
          ])
        : [];
    const countMap = new Map(counts.map((c) => [c._id, c.count]));

    const isApprover = ["SUPER_ADMIN", "ADMIN", "APPROVER"].includes(
      req.user!.role,
    );
    const isAdminRole = ["SUPER_ADMIN", "ADMIN"].includes(req.user!.role);

    const enrichedForms = forms.map((f: any) => {
      const ownerId =
        typeof f.createdBy === "object" && f.createdBy?._id
          ? String(f.createdBy._id)
          : String(f.createdBy);
      const isOwnerOrAdmin = isAdminRole || ownerId === req.user!.id;
      const canMutate = isOwnerOrAdmin && req.user!.role !== "VIEWER";

      return {
        ...f,
        id: String(f._id),
        submissionCount: countMap.get(String(f._id)) || 0,
        availableActions: {
          edit: canMutate,
          design: canMutate,
          preview: true,
          share: canMutate && ["PUBLISHED", "ACTIVE"].includes(f.status),
          viewSubmissions: isOwnerOrAdmin || isApprover,
          duplicate: canMutate,
          submitReview:
            canMutate && (f.status === "DRAFT" || f.status === "REJECTED"),
          startReview: isApprover && f.status === "SUBMITTED",
          approve:
            isApprover &&
            (f.status === "SUBMITTED" || f.status === "UNDER_REVIEW"),
          reject:
            isApprover &&
            (f.status === "SUBMITTED" || f.status === "UNDER_REVIEW"),
          archive: canMutate && f.status !== "ARCHIVED",
          delete: canMutate,
        },
      };
    });

    const total = await Form.countDocuments(query);

    return sendPaginated(res, enrichedForms, total, page, limit);
  } catch (error) {
    console.error("[GET /forms]", error);
    return sendError(res, "Failed to fetch forms");
  }
});

// --- GET /api/forms/:id ---
router.get("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const form = await Form.findOne({ _id: req.params.id, deletedAt: null })
      .populate("createdBy", "name email")
      .populate("currentVersionId");

    if (!form) return sendError(res, "Form not found", 404);

    // Security check
    const isApproverViewer =
      req.user!.role === "APPROVER" &&
      ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED"].includes(form.status);
    if (
      req.user!.role !== "ADMIN" &&
      req.user!.role !== "SUPER_ADMIN" &&
      !isApproverViewer &&
      ((form.createdBy as any)._id || form.createdBy).toString() !== req.user!.id
    ) {
      return sendError(res, "Unauthorized to view this form", 403);
    }

    const formJson: any = form.toJSON();
    if (formJson.currentVersionId && typeof formJson.currentVersionId === "object") {
      formJson.currentVersion = formJson.currentVersionId;
      formJson.currentVersionId = formJson.currentVersion.id;
    }

    return sendSuccess(res, formJson);
  } catch (error) {
    console.error("[GET /forms/:id]", error);
    return sendError(res, "Failed to fetch form");
  }
});

// --- PATCH /api/forms/:id ---
router.patch(
  "/:id",
  authenticate,
  validate(updateFormSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!form) return sendError(res, "Form not found", 404);

      if (
        req.user!.role !== "ADMIN" &&
        req.user!.role !== "SUPER_ADMIN" &&
        ((form.createdBy as any)._id || form.createdBy).toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to edit this form", 403);
      }

      const beforeSnap = {
        title: form.title,
        description: form.description,
        category: form.category,
        status: form.status,
      };
      const { title, description, category, tags } = req.body;
      if (title !== undefined) form.title = title;
      if (description !== undefined) form.description = description;
      if (category !== undefined) form.category = category;
      if (tags !== undefined) form.tags = tags;
      await form.save();

      recordAuditEvent({
        userId: req.user!.id,
        actorEmail: req.user!.email,
        tenantId: form.workspaceId || "default",
        module: "forms",
        action: "FORM_UPDATED",
        resource: "Form",
        resourceId: form.id,
        formId: form.id,
        description: `Updated form "${form.title}"`,
        before: beforeSnap,
        after: {
          title: form.title,
          description: form.description,
          category: form.category,
          status: form.status,
        },
        req,
      }).catch(() => {});

      enqueueWorkflowTrigger({
        form,
        triggerType: "form_updated",
        idempotencyKey: `form_updated_${form.id}_${Date.now()}`,
      }).catch(() => {});

      return sendSuccess(res, form, "Form updated successfully");
    } catch (error) {
      console.error("[PATCH /forms/:id]", error);
      return sendError(res, "Failed to update form");
    }
  },
);

// --- DELETE /api/forms/:id ---
router.delete("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const form = await Form.findOne({ _id: req.params.id, deletedAt: null });
    if (!form) return sendError(res, "Form not found", 404);

    if (
      req.user!.role !== "ADMIN" &&
      req.user!.role !== "SUPER_ADMIN" &&
      ((form.createdBy as any)._id || form.createdBy).toString() !== req.user!.id
    ) {
      return sendError(res, "Unauthorized to delete this form", 403);
    }

    form.deletedAt = new Date();
    await form.save();

    await AuditLog.create({
      userId: req.user!.id,
      action: "FORM_DELETED",
      resource: "FORM",
      resourceId: form.id,
      details: { title: form.title },
    });

    return sendSuccess(res, null, "Form deleted successfully");
  } catch (error) {
    console.error("[DELETE /forms/:id]", error);
    return sendError(res, "Failed to delete form");
  }
});

// --- POST /api/forms/:id/duplicate ---
router.post(
  "/:id/duplicate",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const orig = await Form.findOne({ _id: req.params.id, deletedAt: null });
      if (!orig) return sendError(res, "Form not found", 404);

      if (
        req.user!.role !== "ADMIN" &&
        req.user!.role !== "SUPER_ADMIN" &&
        orig.createdBy.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to duplicate this form", 403);
      }

      const origVersion = orig.currentVersionId
        ? await FormVersion.findById(orig.currentVersionId)
        : null;

      const copyTitle = `${orig.title} (Copy)`;
      let baseSlug = slugify(copyTitle, { lower: true, strict: true }) || "form";
      let slug = baseSlug;
      let counter = 1;
      while (await Form.findOne({ slug })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }

      const duplicated = await Form.create({
        title: copyTitle,
        slug,
        description: orig.description,
        category: orig.category,
        tags: orig.tags,
        status: "DRAFT",
        createdBy: req.user!.id,
      });

      const clonedSchema = origVersion?.schema
        ? { ...origVersion.schema, id: uuidv4(), title: copyTitle, version: 1 }
        : {
            id: uuidv4(),
            version: 1,
            title: copyTitle,
            description: orig.description || "",
            settings: {
              submitButtonText: "Submit",
              successMessage: "Thank you for your submission!",
              isMultiStep: false,
            },
            sections: [{ id: uuidv4(), title: "", fields: [] }],
            logic: [],
          };

      const version = await FormVersion.create({
        formId: duplicated.id,
        versionNumber: 1,
        createdBy: req.user!.id,
        schema: clonedSchema,
        status: "DRAFT",
      });

      await Form.findByIdAndUpdate(duplicated.id, {
        currentVersionId: version.id,
      });

      await AuditLog.create({
        userId: req.user!.id,
        action: "FORM_DUPLICATED",
        resource: "FORM",
        resourceId: duplicated.id,
        details: { sourceFormId: orig.id, title: duplicated.title },
      });

      const populated = await Form.findById(duplicated.id).populate(
        "currentVersionId",
      );
      const dupJson: any = populated ? populated.toJSON() : null;
      if (dupJson && typeof dupJson.currentVersionId === "object") {
        dupJson.currentVersion = dupJson.currentVersionId;
        dupJson.currentVersionId = dupJson.currentVersion.id;
      }
      return sendSuccess(res, dupJson, "Form duplicated successfully", 201);
    } catch (error) {
      console.error("[POST /forms/:id/duplicate]", error);
      return sendError(res, "Failed to duplicate form");
    }
  },
);

// --- POST /api/forms/:id/archive ---
router.post(
  "/:id/archive",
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
        return sendError(res, "Unauthorized to archive this form", 403);
      }

      form.status = "ARCHIVED";
      await form.save();

      await AuditLog.create({
        userId: req.user!.id,
        action: "FORM_ARCHIVED",
        resource: "FORM",
        resourceId: form.id,
        details: { title: form.title },
      });

      return sendSuccess(res, form, "Form archived successfully");
    } catch (error) {
      console.error("[POST /forms/:id/archive]", error);
      return sendError(res, "Failed to archive form");
    }
  },
);

export default router;
