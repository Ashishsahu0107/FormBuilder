import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import { Webhook, WebhookLog } from "@/models/Webhook.model";
import { EmailAutomation, EmailLog } from "@/models/EmailAutomation.model";
import { User } from "@/models/User.model";
import { sendEmail } from "@/utils/email";
import { validateWebhookUrl } from "@/utils/ssrf-guard";

export const SUPPORTED_WEBHOOK_EVENTS = [
  "form.submission.created",
  "form.submission.updated",
  "form.submission.deleted",
  "form.published",
  "form.closed",
  "form.expired",
  "form.scheduled.opened",
  "form.scheduled.closed",
  "submission.created",
] as const;

function signPayload(secret: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function evaluateSimpleCondition(
  operator: string | undefined,
  actual: unknown,
  expected: string | undefined,
): boolean {
  const strActual = String(actual ?? "");
  const strExp = String(expected ?? "");
  switch (operator) {
    case "equals":
      return strActual === strExp;
    case "not_equals":
      return strActual !== strExp;
    case "contains":
      return strActual.includes(strExp);
    case "is_not_empty":
      return strActual.trim().length > 0;
    case "is_empty":
      return strActual.trim().length === 0;
    case "greater_than":
      return Number(actual) > Number(expected);
    case "less_than":
      return Number(actual) < Number(expected);
    default:
      return true;
  }
}

function interpolateTemplate(
  tpl: string,
  form: any,
  submission: any,
): string {
  let out = tpl
    .replace(/\{\{referenceNumber\}\}/g, String(submission.referenceNumber || ""))
    .replace(/\{\{formTitle\}\}/g, String(form.title || ""));
  const data = submission.data || {};
  out = out.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_m, key) => {
    const v = data[key];
    if (v === undefined || v === null) return "";
    return Array.isArray(v) ? v.join(", ") : String(v);
  });
  return out;
}

async function deliverWebhookWithBackoff(
  webhook: any,
  form: any,
  submission: any | null,
  event: string,
  idempotencyKey: string,
  extraPayload?: Record<string, unknown>,
) {
  const ssrf = await validateWebhookUrl(webhook.url);
  const eventId = uuidv4();
  const timestamp = new Date().toISOString();
  const payloadObj = {
    eventId,
    event,
    timestamp,
    idempotencyKey,
    formId: String(form.id || form._id),
    formTitle: form.title,
    ...(submission
      ? {
          submissionId: String(submission._id || submission.id),
          referenceNumber: submission.referenceNumber,
          submittedAt: submission.submittedAt || timestamp,
          data: submission.data,
        }
      : {}),
    ...(extraPayload || {}),
  };

  if (!ssrf.valid) {
    await WebhookLog.create({
      webhookId: String(webhook.id || webhook._id),
      formId: String(form.id || form._id),
      submissionId: submission ? String(submission._id || submission.id) : "",
      eventId,
      event,
      status: "failed",
      attempt: 1,
      idempotencyKey,
      payload: payloadObj,
      error: ssrf.reason || "Blocked by SSRF protection",
    });
    return;
  }

  const payload = JSON.stringify(payloadObj);

  const delays = [0, 1000, 3000]; // exponential backoff
  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) await sleep(delays[i]);
    const attempt = i + 1;
    const signature = signPayload(webhook.secret, payload);

    try {
      const res = await fetch(webhook.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-FormBuilder-Event": event,
          "X-FormBuilder-Event-Id": eventId,
          "X-FormBuilder-Timestamp": timestamp,
          "X-FormBuilder-Idempotency-Key": idempotencyKey,
          "X-FormBuilder-Signature": `sha256=${signature}`,
        },
        body: payload,
        signal: AbortSignal.timeout(5000),
      });
      const text = await res.text().catch(() => "");

      await WebhookLog.create({
        webhookId: String(webhook.id || webhook._id),
        formId: String(form.id || form._id),
        submissionId: submission ? String(submission._id || submission.id) : "",
        eventId,
        event,
        status: res.ok ? "success" : "failed",
        statusCode: res.status,
        attempt,
        idempotencyKey,
        payload: payloadObj,
        responseBody: text.slice(0, 500),
        error: res.ok ? undefined : `HTTP ${res.status}`,
      });

      if (res.ok) return;
    } catch (err: any) {
      await WebhookLog.create({
        webhookId: String(webhook.id || webhook._id),
        formId: String(form.id || form._id),
        submissionId: submission ? String(submission._id || submission.id) : "",
        eventId,
        event,
        status: "failed",
        attempt,
        idempotencyKey,
        payload: payloadObj,
        error: err?.message || "Network error",
      });
    }
  }
}

export function dispatchWebhooksInBackground(
  form: any,
  submission: any,
  event = "form.submission.created",
) {
  setImmediate(async () => {
    try {
      const formId = String(form.id || form._id);
      const matchEvents =
        event === "form.submission.created" || event === "submission.created"
          ? ["form.submission.created", "submission.created"]
          : [event];

      const webhooks = await Webhook.find({
        formId,
        enabled: true,
        events: { $in: matchEvents },
      });
      for (const wh of webhooks) {
        if (!/^https?:\/\//i.test(wh.url)) continue;
        const idempotencyKey = `${wh.id}_${String(submission._id || submission.id)}_${event}`;
        deliverWebhookWithBackoff(wh, form, submission, event, idempotencyKey).catch(
          () => {},
        );
      }
    } catch (err) {
      console.error("[Webhook Dispatch Error]", err);
    }
  });
}

export function dispatchFormLifecycleWebhook(
  form: any,
  event:
    | "form.published"
    | "form.closed"
    | "form.expired"
    | "form.scheduled.opened"
    | "form.scheduled.closed",
  extraPayload?: Record<string, unknown>,
) {
  setImmediate(async () => {
    try {
      const formId = String(form.id || form._id);
      const webhooks = await Webhook.find({
        formId,
        enabled: true,
        events: event,
      });
      for (const wh of webhooks) {
        if (!/^https?:\/\//i.test(wh.url)) continue;
        const idempotencyKey = `${wh.id}_${formId}_${event}_${Date.now()}`;
        deliverWebhookWithBackoff(
          wh,
          form,
          null,
          event,
          idempotencyKey,
          extraPayload,
        ).catch(() => {});
      }
    } catch (err) {
      console.error("[Webhook Lifecycle Dispatch Error]", err);
    }
  });
}

export async function retryWebhookLog(logId: string, form: any, submission: any | null) {
  const log = await WebhookLog.findById(logId);
  if (!log) throw new Error("Webhook log not found");
  const wh = await Webhook.findById(log.webhookId);
  if (!wh) throw new Error("Webhook not found");
  await deliverWebhookWithBackoff(
    wh,
    form,
    submission,
    log.event,
    log.idempotencyKey || uuidv4(),
    log.payload || undefined,
  );
}

export function dispatchEmailAutomationsInBackground(form: any, submission: any) {
  setImmediate(async () => {
    try {
      const automations = await EmailAutomation.find({
        formId: form.id,
        enabled: true,
      });
      if (!automations.length) return;

      const owner = await User.findById(form.createdBy).select("email").lean();

      for (const auto of automations) {
        if (auto.trigger === "conditional" && auto.conditionFieldId) {
          const val = submission.data?.[auto.conditionFieldId];
          if (
            !evaluateSimpleCondition(
              auto.conditionOperator,
              val,
              auto.conditionValue,
            )
          ) {
            continue;
          }
        }

        let toEmail = "";
        if (auto.recipientType === "owner") {
          toEmail = owner?.email || "";
        } else if (auto.recipientType === "respondent" && auto.recipientFieldId) {
          toEmail = String(submission.data?.[auto.recipientFieldId] || "");
        } else if (auto.recipientType === "custom" && auto.customEmail) {
          toEmail = auto.customEmail;
        }

        if (!toEmail || !toEmail.includes("@")) continue;

        const subject = interpolateTemplate(auto.subject, form, submission);
        const body = interpolateTemplate(auto.bodyTemplate, form, submission);

        try {
          await sendEmail(toEmail, subject, body, `<p>${body.replace(/\n/g, "<br/>")}</p>`);
          await EmailLog.create({
            automationId: auto.id,
            formId: form.id,
            submissionId: String(submission._id),
            to: toEmail,
            subject,
            status: "sent",
            attempt: 1,
          });
        } catch (err: any) {
          await EmailLog.create({
            automationId: auto.id,
            formId: form.id,
            submissionId: String(submission._id),
            to: toEmail,
            subject,
            status: "failed",
            attempt: 1,
            error: err?.message || "Email delivery failed",
          });
        }
      }
    } catch (err) {
      console.error("[Email Automation Dispatch Error]", err);
    }
  });
}
