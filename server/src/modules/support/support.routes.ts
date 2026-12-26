import { Router, Response } from "express";
import { z } from "zod";
import { authenticate, AuthRequest } from "@/middleware/auth.middleware";
import { SupportTicket } from "@/models/SupportTicket.model";
import { sendSuccess, sendError } from "@/utils/response";

const router = Router();

const createTicketSchema = z.object({
  subject: z.string().min(3).max(150),
  message: z.string().min(5).max(3000),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

router.get("/tickets", authenticate, async (req: AuthRequest, res: Response) => {
  const tickets = await SupportTicket.find({ userId: req.user!.id }).sort({
    updatedAt: -1,
  });
  return sendSuccess(res, tickets);
});

router.post(
  "/tickets",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    const parsed = createTicketSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        parsed.error.issues[0]?.message || "Invalid ticket",
        400,
      );
    }
    const ticket = await SupportTicket.create({
      ...parsed.data,
      userId: req.user!.id,
    });
    return sendSuccess(res, ticket, "Support ticket submitted", 201);
  },
);

export default router;
