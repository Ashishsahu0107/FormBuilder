import { Router, Response } from "express";
import { z } from "zod";
import { v4 as uuidv4 } from "uuid";
import { FieldGroup } from "@/models/FieldGroup.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { sendSuccess, sendError } from "@/utils/response";
import { escapeRegex } from "@/utils/sanitize";

const router = Router();

const createFieldGroupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(120),
  description: z.string().trim().max(500).optional(),
  fields: z
    .array(z.record(z.string(), z.any()))
    .min(1, "At least one field is required in a field group"),
});

const updateFieldGroupSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  fields: z.array(z.record(z.string(), z.any())).min(1).optional(),
});

function cloneFieldWithUniqueId(
  field: Record<string, unknown>,
): Record<string, unknown> {
  const cloned = JSON.parse(JSON.stringify(field)) as Record<string, unknown>;
  cloned.id = `fld_${uuidv4().slice(0, 8)}`;
  return cloned;
}

// GET /api/field-groups
router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const query: Record<string, unknown> = {
      createdBy: req.user!.id,
    };

    if (search) {
      const safeRegex = { $regex: escapeRegex(search), $options: "i" };
      query.$or = [{ name: safeRegex }, { description: safeRegex }];
    }

    const groups = await FieldGroup.find(query).sort({ updatedAt: -1 });
    return sendSuccess(res, groups);
  } catch {
    return sendError(res, "Failed to fetch field groups");
  }
});

// POST /api/field-groups
router.post("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createFieldGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid field group payload",
        400,
      );
    }

    const sanitizedFields = parsed.data.fields.map((f) =>
      JSON.parse(JSON.stringify(f)),
    );

    const group = await FieldGroup.create({
      name: parsed.data.name,
      description: parsed.data.description,
      fields: sanitizedFields,
      createdBy: req.user!.id,
    });

    return sendSuccess(res, group, "Field group created", 201);
  } catch {
    return sendError(res, "Failed to create field group");
  }
});

// PATCH /api/field-groups/:id
router.patch("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = updateFieldGroupSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid field group update payload",
        400,
      );
    }

    const group = await FieldGroup.findById(req.params.id);
    if (!group) {
      return sendError(res, "Field group not found", 404);
    }

    if (group.createdBy !== req.user!.id) {
      return sendError(res, "Unauthorized to edit this field group", 403);
    }

    if (parsed.data.name !== undefined) group.name = parsed.data.name;
    if (parsed.data.description !== undefined) {
      group.description = parsed.data.description;
    }
    if (parsed.data.fields !== undefined) {
      group.fields = parsed.data.fields.map((f) =>
        JSON.parse(JSON.stringify(f)),
      );
    }

    await group.save();
    return sendSuccess(res, group, "Field group updated");
  } catch {
    return sendError(res, "Failed to update field group");
  }
});

// POST /api/field-groups/:id/duplicate
router.post(
  "/:id/duplicate",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const orig = await FieldGroup.findById(req.params.id);
      if (!orig) {
        return sendError(res, "Field group not found", 404);
      }

      if (orig.createdBy !== req.user!.id) {
        return sendError(
          res,
          "Unauthorized to duplicate this field group",
          403,
        );
      }

      const copy = await FieldGroup.create({
        name: `${orig.name} (Copy)`.slice(0, 120),
        description: orig.description,
        fields: orig.fields.map((f) => cloneFieldWithUniqueId(f)),
        createdBy: req.user!.id,
      });

      return sendSuccess(res, copy, "Field group duplicated", 201);
    } catch {
      return sendError(res, "Failed to duplicate field group");
    }
  },
);

// POST /api/field-groups/:id/use
router.post(
  "/:id/use",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const group = await FieldGroup.findById(req.params.id);
      if (!group) {
        return sendError(res, "Field group not found", 404);
      }

      if (group.createdBy !== req.user!.id) {
        return sendError(res, "Unauthorized to use this field group", 403);
      }

      group.usageCount += 1;
      await group.save();

      const clonedFields = group.fields.map((f) => cloneFieldWithUniqueId(f));
      return sendSuccess(
        res,
        { group, fields: clonedFields },
        "Field group prepared",
      );
    } catch {
      return sendError(res, "Failed to use field group");
    }
  },
);

// DELETE /api/field-groups/:id
router.delete("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const group = await FieldGroup.findById(req.params.id);
    if (!group) {
      return sendError(res, "Field group not found", 404);
    }

    if (group.createdBy !== req.user!.id) {
      return sendError(res, "Unauthorized to delete this field group", 403);
    }

    await group.deleteOne();
    return sendSuccess(res, null, "Field group deleted");
  } catch {
    return sendError(res, "Failed to delete field group");
  }
});

export default router;
