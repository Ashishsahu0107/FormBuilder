import { Router, Request, Response } from "express";
import crypto from "crypto";
import { Payment } from "@/models/Payment.model";
import { Subscription } from "@/models/Subscription.model";
import { PlatformSettings } from "@/models/PlatformSettings.model";
import { AuditLog } from "@/models/AuditLog.model";
import { decryptSecret } from "@/utils/crypto";
import { sendSuccess, sendError } from "@/utils/response";

const router = Router();

function verifyHmacSignature(
  payload: string,
  signature: string | undefined,
  secret: string,
): boolean {
  if (!signature || !secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected),
    );
  } catch {
    return false;
  }
}

// POST /api/webhooks/payments/stripe
router.post("/stripe", async (req: Request, res: Response) => {
  try {
    const settings = await PlatformSettings.findById("global").lean();
    const secret =
      decryptSecret(settings?.encryptedStripeWebhookSecret) ||
      process.env.STRIPE_WEBHOOK_SECRET ||
      "whsec_test_secret";

    const sig = req.headers["stripe-signature"] as string | undefined;
    const rawBody = JSON.stringify(req.body);
    if (!verifyHmacSignature(rawBody, sig, secret)) {
      return sendError(res, "Invalid Stripe webhook signature", 401);
    }

    const { id: eventId, type, data } = req.body || {};
    if (!eventId) return sendError(res, "Missing event ID", 400);

    // Idempotent duplicate protection
    const existing = await Payment.findOne({ providerEventId: eventId }).lean();
    if (existing) {
      return sendSuccess(res, { duplicate: true }, "Event already processed");
    }

    if (type === "payment_intent.succeeded" || type === "invoice.paid") {
      const obj = data?.object || {};
      const payment = await Payment.create({
        userId: obj.userId || "unknown",
        workspaceId: obj.workspaceId || "default",
        subscriptionId: obj.subscriptionId,
        provider: "stripe",
        providerPaymentId: obj.id,
        providerEventId: eventId,
        amount: Number(obj.amount || 0),
        currency: obj.currency || "USD",
        status: "success",
        invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      });

      if (obj.subscriptionId) {
        await Subscription.updateOne(
          { _id: obj.subscriptionId },
          { $set: { status: "active" } },
        );
      }

      await AuditLog.create({
        userId: obj.userId,
        action: "PAYMENT_SUCCEEDED",
        resource: "PAYMENT",
        resourceId: payment.id,
        details: { provider: "stripe", amount: payment.amount },
      });
    }

    return sendSuccess(res, { received: true });
  } catch (error) {
    console.error("[Stripe Webhook Error]", error);
    return sendError(res, "Webhook processing failed");
  }
});

// POST /api/webhooks/payments/razorpay
router.post("/razorpay", async (req: Request, res: Response) => {
  try {
    const settings = await PlatformSettings.findById("global").lean();
    const secret =
      decryptSecret(settings?.encryptedRazorpayWebhookSecret) ||
      process.env.RAZORPAY_WEBHOOK_SECRET ||
      "rzp_test_secret";

    const sig = req.headers["x-razorpay-signature"] as string | undefined;
    const rawBody = JSON.stringify(req.body);
    if (!verifyHmacSignature(rawBody, sig, secret)) {
      return sendError(res, "Invalid Razorpay webhook signature", 401);
    }

    const { id: eventId, event, payload } = req.body || {};
    if (!eventId) return sendError(res, "Missing event ID", 400);

    const existing = await Payment.findOne({ providerEventId: eventId }).lean();
    if (existing) {
      return sendSuccess(res, { duplicate: true }, "Event already processed");
    }

    if (event === "payment.captured") {
      const entity = payload?.payment?.entity || {};
      const payment = await Payment.create({
        userId: entity.notes?.userId || "unknown",
        workspaceId: entity.notes?.workspaceId || "default",
        subscriptionId: entity.notes?.subscriptionId,
        provider: "razorpay",
        providerPaymentId: entity.id,
        providerEventId: eventId,
        amount: Number(entity.amount || 0),
        currency: entity.currency || "INR",
        status: "success",
        invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      });

      await AuditLog.create({
        userId: entity.notes?.userId,
        action: "PAYMENT_SUCCEEDED",
        resource: "PAYMENT",
        resourceId: payment.id,
        details: { provider: "razorpay", amount: payment.amount },
      });
    }

    return sendSuccess(res, { received: true });
  } catch (error) {
    console.error("[Razorpay Webhook Error]", error);
    return sendError(res, "Webhook processing failed");
  }
});

export default router;
