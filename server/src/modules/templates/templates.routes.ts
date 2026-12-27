import { Router, Response } from "express";
import slugify from "slugify";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { Template } from "@/models/Template.model";
import { Form } from "@/models/Form.model";
import { FormVersion } from "@/models/FormVersion.model";
import { validate } from "@/middleware/validate.middleware";
import {
  authenticate,
  AuthRequest,
  authorize,
} from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";

const router = Router();

const createTemplateSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  category: z.string().min(1, "Category is required"),
  thumbnail: z.string().optional(),
  schema: z.any(),
  isPublic: z.boolean().optional(),
  isCustom: z.boolean().optional(),
});

// GET /api/templates
router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const category = req.query.category as string;
    const search = req.query.search as string;
    const favorite = req.query.favorite === "true";

    const query: any = {
      $or: [{ isPublic: true }, { createdBy: req.user!.id }],
    };

    if (category && category !== "ALL") query.category = category;
    if (search) query.title = { $regex: search, $options: "i" };
    if (favorite) query.favorites = req.user!.id;

    const templates = await Template.find(query).sort({ createdAt: -1 });
    return sendSuccess(res, templates);
  } catch {
    return sendError(res, "Failed to fetch templates");
  }
});

// POST /api/templates
router.post(
  "/",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN", "FORM_BUILDER"),
  validate(createTemplateSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const template = await Template.create({
        ...req.body,
        createdBy: req.user!.id,
      });
      return sendSuccess(res, template, "Template created successfully", 201);
    } catch (error) {
      console.error("[POST /templates]", error);
      return sendError(res, "Failed to create template");
    }
  },
);

// POST /api/templates/:id/favorite
router.post(
  "/:id/favorite",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const template = await Template.findById(req.params.id);
      if (!template) return sendError(res, "Template not found", 404);
      const isPrivileged =
        req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
      if (
        !template.isPublic &&
        !isPrivileged &&
        template.createdBy?.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to access this template", 403);
      }

      const userId = req.user!.id;
      const idx = template.favorites.indexOf(userId);
      if (idx === -1) template.favorites.push(userId);
      else template.favorites.splice(idx, 1);

      await template.save();
      return sendSuccess(res, template, "Favorite updated");
    } catch {
      return sendError(res, "Failed to update favorite");
    }
  },
);

// POST /api/templates/:id/duplicate
router.post(
  "/:id/duplicate",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const orig = await Template.findById(req.params.id);
      if (!orig) return sendError(res, "Template not found", 404);
      const isPrivileged =
        req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
      if (
        !orig.isPublic &&
        !isPrivileged &&
        orig.createdBy?.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to duplicate this template", 403);
      }

      const copy = await Template.create({
        title: `${orig.title} (Copy)`,
        description: orig.description,
        category: orig.category,
        thumbnail: orig.thumbnail,
        schema: orig.schema,
        isPublic: false,
        isCustom: true,
        createdBy: req.user!.id,
      });
      return sendSuccess(res, copy, "Template duplicated", 201);
    } catch {
      return sendError(res, "Failed to duplicate template");
    }
  },
);

// POST /api/templates/:id/use
router.post(
  "/:id/use",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const template = await Template.findById(req.params.id);
      if (!template) return sendError(res, "Template not found", 404);
      const isPrivileged =
        req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN";
      if (
        !template.isPublic &&
        !isPrivileged &&
        template.createdBy?.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized to use this template", 403);
      }

      const title =
        (req.body?.title as string)?.trim() || `${template.title} (Copy)`;
      let baseSlug = slugify(title, { lower: true, strict: true }) || "form";
      let slug = baseSlug;
      let counter = 1;
      while (await Form.findOne({ slug })) {
        slug = `${baseSlug}-${counter++}`;
      }

      const form = await Form.create({
        title,
        slug,
        description: template.description,
        category: template.category,
        createdBy: req.user!.id,
      });

      const clonedSchema =
        template.schema && Array.isArray(template.schema.sections)
          ? { ...template.schema, id: uuidv4(), title, version: 1 }
          : {
              id: uuidv4(),
              version: 1,
              title,
              description: template.description || "",
              settings: {
                submitButtonText: "Submit",
                successMessage: "Thank you for your submission!",
              },
              sections: [{ id: uuidv4(), title: "General", fields: [] }],
              logic: [],
            };

      const version = await FormVersion.create({
        formId: form.id,
        versionNumber: 1,
        createdBy: req.user!.id,
        schema: clonedSchema,
        status: "DRAFT",
      });

      await Form.findByIdAndUpdate(form.id, { currentVersionId: version.id });
      await Template.updateOne(
        { _id: template._id },
        { $inc: { usageCount: 1 } },
      );

      const populated = await Form.findById(form.id).populate(
        "currentVersionId",
      );
      return sendSuccess(res, populated, "Form created from template", 201);
    } catch {
      return sendError(res, "Failed to create form from template");
    }
  },
);

// DELETE /api/templates/:id
router.delete(
  "/:id",
  authenticate,
  authorize("SUPER_ADMIN", "ADMIN", "FORM_BUILDER"),
  async (req: AuthRequest, res: Response) => {
    try {
      const template = await Template.findById(req.params.id);
      if (!template) return sendError(res, "Template not found", 404);
      if (
        req.user!.role === "FORM_BUILDER" &&
        template.createdBy.toString() !== req.user!.id
      ) {
        return sendError(res, "Unauthorized", 403);
      }
      await template.deleteOne();
      return sendSuccess(res, null, "Template deleted");
    } catch {
      return sendError(res, "Failed to delete template");
    }
  },
);

export default router;
