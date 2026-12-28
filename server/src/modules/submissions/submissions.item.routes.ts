import { Router, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { Form } from "@/models/Form.model";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { Submission } from "@/models/Submission.model";
import { sendSuccess, sendError } from "@/utils/response";
import { dispatchWebhooksInBackground } from "@/utils/automation-dispatcher";

const router = Router({ mergeParams: true });

const verifyFormAccess = async (
  formId: string,
  userId: string,
  role: string,
) => {
  const form = await Form.findOne({ _id: formId, deletedAt: null });
  if (!form) return null;
  if (
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    form.createdBy.toString() === userId
  ) {
    return form;
  }
  return null;
};

// GET /api/forms/:id/submissions/:subId
router.get("/:subId", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const formId = req.params.id as string;
    const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
    if (!form) return sendError(res, "Form not found or access denied", 404);

    const submission = await Submission.findOne({
      _id: req.params.subId as string,
      formId: form.id,
    });
    if (!submission) return sendError(res, "Submission not found", 404);

    const [prevDoc, nextDoc] = await Promise.all([
      Submission.findOne({
        formId: form.id,
        createdAt: { $gt: submission.createdAt },
      })
        .sort({ createdAt: 1 })
        .select("_id")
        .lean(),
      Submission.findOne({
        formId: form.id,
        createdAt: { $lt: submission.createdAt },
      })
        .sort({ createdAt: -1 })
        .select("_id")
        .lean(),
    ]);

    return sendSuccess(res, {
      submission,
      prevId: prevDoc ? String(prevDoc._id) : null,
      nextId: nextDoc ? String(nextDoc._id) : null,
    });
  } catch (error) {
    console.error("Fetch submission error:", error);
    return sendError(res, "Failed to fetch submission");
  }
});

// PATCH /api/forms/:id/submissions/:subId
router.patch(
  "/:subId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const formId = req.params.id as string;
      const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
      if (!form) return sendError(res, "Form not found or access denied", 404);

      const allowed: Record<string, unknown> = {};
      if (
        ["pending", "reviewed", "approved", "rejected"].includes(
          req.body.status,
        )
      ) {
        allowed.status = req.body.status;
      }
      if (typeof req.body.isRead === "boolean") allowed.isRead = req.body.isRead;
      if (typeof req.body.isStarred === "boolean") {
        allowed.isStarred = req.body.isStarred;
      }
      if (typeof req.body.isArchived === "boolean") {
        allowed.isArchived = req.body.isArchived;
      }

      const updated = await Submission.findOneAndUpdate(
        { _id: req.params.subId as string, formId: form.id },
        { $set: allowed },
        { new: true },
      );
      if (!updated) return sendError(res, "Submission not found", 404);

      dispatchWebhooksInBackground(form, updated, "form.submission.updated");
      return sendSuccess(res, updated, "Submission updated");
    } catch (error) {
      console.error("Update submission error:", error);
      return sendError(res, "Failed to update submission");
    }
  },
);

// POST /api/forms/:id/submissions/:subId/notes
router.post(
  "/:subId/notes",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const formId = req.params.id as string;
      const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
      if (!form) return sendError(res, "Form not found or access denied", 404);

      const text = String(req.body.text || "").trim();
      if (!text) return sendError(res, "Note text is required", 400);

      const note = {
        id: uuidv4(),
        text: text.slice(0, 2000),
        authorId: req.user!.id,
        authorName: req.user!.email,
        createdAt: new Date(),
      };

      const updated = await Submission.findOneAndUpdate(
        { _id: req.params.subId as string, formId: form.id },
        { $push: { notes: note } },
        { new: true },
      );
      if (!updated) return sendError(res, "Submission not found", 404);

      return sendSuccess(res, updated, "Note added");
    } catch (error) {
      console.error("Add note error:", error);
      return sendError(res, "Failed to add note");
    }
  },
);

// DELETE /api/forms/:id/submissions/:subId
router.delete(
  "/:subId",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const formId = req.params.id as string;
      const form = await verifyFormAccess(formId, req.user!.id, req.user!.role);
      if (!form) return sendError(res, "Form not found or access denied", 404);

      const deleted = await Submission.findOneAndDelete({
        _id: req.params.subId as string,
        formId: form.id,
      });
      if (!deleted) return sendError(res, "Submission not found", 404);

      await Form.updateOne(
        { _id: form.id, responseCount: { $gt: 0 } },
        { $inc: { responseCount: -1 } },
      );

      dispatchWebhooksInBackground(form, deleted, "form.submission.deleted");
      return sendSuccess(res, null, "Submission deleted");
    } catch (error) {
      console.error("Delete submission error:", error);
      return sendError(res, "Failed to delete submission");
    }
  },
);

export default router;
