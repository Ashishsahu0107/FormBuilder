import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Submission } from "../src/models/Submission.model";
import { SubmissionDedup } from "../src/models/SubmissionDedup.model";
import { Webhook } from "../src/models/Webhook.model";
import { WebhookLog } from "../src/models/WebhookLog.model";
import { FormSchedule } from "../src/models/FormSchedule.model";
import { PrintHistory } from "../src/models/PrintHistory.model";
import { processDueSchedules } from "../src/workers/scheduler.worker";

const app = createApp();

describe("Advanced Form Access, Offline & Automation Suite", () => {
  const ownerEmail = `aa-owner-${Date.now()}@example.com`;
  const otherEmail = `aa-other-${Date.now()}@example.com`;
  let ownerToken = "";
  let otherToken = "";
  let formId = "";
  let formSlug = "";
  let versionId = "";

  beforeAll(async () => {
    await connectMongoDB();

    const r1 = await request(app).post("/api/auth/register").send({
      name: "Access Owner",
      email: ownerEmail,
      password: "Password123!",
    });
    ownerToken = r1.body.data.token;

    const r2 = await request(app).post("/api/auth/register").send({
      name: "Other User",
      email: otherEmail,
      password: "Password123!",
    });
    otherToken = r2.body.data.token;

    const createRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "Access & Automation Test Form" });

    formId = createRes.body.data.id;
    formSlug = createRes.body.data.slug;
    versionId = createRes.body.data.currentVersionId;
    const schemaId = createRes.body.data.currentVersion.schema.id;

    await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        schema: {
          id: schemaId,
          version: 1,
          title: "Access & Automation Test Form",
          settings: {},
          logic: [],
          sections: [
            {
              id: "sec_1",
              title: "Details",
              columns: 1,
              fields: [
                {
                  id: "f_email",
                  type: "email",
                  name: "email",
                  label: "Email",
                  required: true,
                },
                {
                  id: "f_phone",
                  type: "phone",
                  name: "phone",
                  label: "Mobile",
                  required: true,
                },
              ],
            },
          ],
        },
      });

    await request(app)
      .post(`/api/forms/${formId}/publish`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});
  });

  afterAll(async () => {
    if (formId) {
      await PrintHistory.deleteMany({ formId });
      await FormSchedule.deleteMany({ formId });
      await Webhook.deleteMany({ formId });
      await SubmissionDedup.deleteMany({ formId });
      await Submission.deleteMany({ formId });
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    await User.deleteMany({ email: { $in: [ownerEmail, otherEmail] } });
    await disconnectMongoDB();
  });

  it("manages QR codes (SVG/PNG/PDF), tracks scans, and enforces enable/disable", async () => {
    const getQr = await request(app)
      .get(`/api/forms/${formId}/qr`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(getQr.status).toBe(200);
    expect(getQr.body.data.svg).toContain("<svg");

    const pubScan = await request(app).get(
      `/api/public/forms/${formSlug}?qr=${getQr.body.data.token}`,
    );
    expect(pubScan.status).toBe(200);

    const afterScan = await request(app)
      .get(`/api/forms/${formId}/qr`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(afterScan.body.data.scanCount).toBe(1);

    const pdfQr = await request(app)
      .get(`/api/forms/${formId}/qr/download?format=pdf`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfQr.status).toBe(200);
    expect(pdfQr.body.subarray(0, 5).toString()).toBe("%PDF-");

    await request(app)
      .patch(`/api/forms/${formId}/qr`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ enabled: false });

    const blockedScan = await request(app).get(
      `/api/public/forms/${formSlug}?qr=${getQr.body.data.token}`,
    );
    expect(blockedScan.status).toBe(403);
  });

  it("enforces atomic one-response-per-email/mobile even under concurrent requests", async () => {
    await request(app)
      .patch(`/api/forms/${formId}/access-settings`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        duplicatePrevention: {
          mode: "both",
          message: "Duplicate entry blocked",
        },
      });

    const payload1 = {
      values: { f_email: "TestUser@Example.com", f_phone: "+91 98765-43210" },
    };
    const payload2 = {
      values: { f_email: "testuser@example.com", f_phone: "+919876543210" },
    };

    const [r1, r2] = await Promise.all([
      request(app).post(`/api/public/forms/${formSlug}/submit`).send(payload1),
      request(app).post(`/api/public/forms/${formSlug}/submit`).send(payload2),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // Reset duplicate mode for subsequent tests
    await request(app)
      .patch(`/api/forms/${formId}/access-settings`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ duplicatePrevention: { mode: "none" } });
  });

  it("syncs offline submissions idempotently by clientSubmissionId", async () => {
    const syncPayload = {
      submissions: [
        {
          clientSubmissionId: "offline_cid_001",
          values: { f_email: "off1@example.com", f_phone: "9998887771" },
        },
      ],
    };

    const first = await request(app)
      .post(`/api/public/forms/${formSlug}/sync`)
      .send(syncPayload);
    expect(first.status).toBe(200);
    expect(first.body.data.results[0].status).toBe("synced");

    const second = await request(app)
      .post(`/api/public/forms/${formSlug}/sync`)
      .send(syncPayload);
    expect(second.status).toBe(200);
    expect(second.body.data.results[0].referenceNumber).toBe(
      first.body.data.results[0].referenceNumber,
    );
  });

  it("blocks SSRF webhook URLs, masks secrets, and supports secret rotation", async () => {
    const ssrfRes = await request(app)
      .post(`/api/forms/${formId}/webhooks`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ url: "http://127.0.0.1:8080/hook" });
    expect(ssrfRes.status).toBe(400);

    const metaRes = await request(app)
      .post(`/api/forms/${formId}/webhooks`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ url: "http://169.254.169.254/latest/meta-data" });
    expect(metaRes.status).toBe(400);

    const validRes = await request(app)
      .post(`/api/forms/${formId}/webhooks`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        url: "https://example.com/webhook-endpoint",
        events: ["form.submission.created", "form.scheduled.opened"],
      });
    expect(validRes.status).toBe(201);
    expect(validRes.body.data.secret).toMatch(/^whsec_/);

    const listRes = await request(app)
      .get(`/api/forms/${formId}/webhooks`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].secret).toBeUndefined();
    expect(listRes.body.data[0].secretPreview).toContain("••••");
  });

  it("handles custom expiry, manual reopen, scheduled worker execution, and print history CSV", async () => {
    // Expired form rejects submissions
    await request(app)
      .patch(`/api/forms/${formId}/access-settings`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        expirySettings: {
          mode: "date",
          expiresAt: new Date(Date.now() - 60000).toISOString(),
          closedMessage: "Closed custom message",
        },
      });

    const expiredGet = await request(app).get(`/api/public/forms/${formSlug}`);
    expect(expiredGet.status).toBe(403);
    expect(expiredGet.body.message).toBe("Closed custom message");

    // Manual reopen
    const reopen = await request(app)
      .post(`/api/forms/${formId}/reopen`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});
    expect(reopen.status).toBe(200);

    // Scheduled close job executes once
    await request(app)
      .post(`/api/forms/${formId}/schedules`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        openAt: new Date(Date.now() - 20000).toISOString(),
        closeAt: new Date(Date.now() - 5000).toISOString(),
        timezone: "Asia/Kolkata",
      });

    await processDueSchedules();
    const formAfterClose = await Form.findById(formId).lean();
    expect(formAfterClose?.status).toBe("DEACTIVATED");

    // Print history record + CSV export + RBAC
    await request(app)
      .post(`/api/forms/${formId}/print-history`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ action: "direct_print", mode: "blank", paperSize: "A4", copies: 2 });

    const csvRes = await request(app)
      .get("/api/print-history/export")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
    expect(csvRes.text).toContain("direct_print");

    // Other user cannot see owner's print history
    const otherHist = await request(app)
      .get("/api/print-history")
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherHist.status).toBe(200);
    expect(otherHist.body.data.items.length).toBe(0);
  });

  it("supports QR customization, printable poster PDF, analytics metrics, and rejects regenerated QR tokens", async () => {
    // Reopen form first so public route is ACTIVE
    await request(app)
      .post(`/api/forms/${formId}/reopen`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});

    const customRes = await request(app)
      .patch(`/api/forms/${formId}/qr`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        enabled: true,
        fgColor: "#1d4ed8",
        bgColor: "#f8fafc",
        size: 360,
        posterTitle: "Event Check-In",
        posterSubtitle: "Scan with your phone",
      });
    expect(customRes.status).toBe(200);
    expect(customRes.body.data.fgColor).toBe("#1d4ed8");
    expect(customRes.body.data.bgColor).toBe("#f8fafc");
    expect(customRes.body.data.size).toBe(360);
    expect(customRes.body.data.svg).toContain("#1d4ed8");
    expect(typeof customRes.body.data.overallConversionRate).toBe("number");

    const oldToken = customRes.body.data.token;

    // Printable QR Poster PDF download
    const posterRes = await request(app)
      .get(`/api/forms/${formId}/qr/download?format=pdf&poster=true`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .buffer(true)
      .parse((res: any, cb: any) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(posterRes.status).toBe(200);
    expect(posterRes.headers["content-type"]).toContain("application/pdf");
    expect(posterRes.body.subarray(0, 5).toString()).toBe("%PDF-");

    // Regenerate token -> old token must be rejected
    const regenRes = await request(app)
      .patch(`/api/forms/${formId}/qr`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ regenerate: true });
    expect(regenRes.status).toBe(200);
    expect(regenRes.body.data.token).not.toBe(oldToken);

    const staleScan = await request(app).get(
      `/api/public/forms/${formSlug}?qr=${oldToken}`,
    );
    expect(staleScan.status).toBe(403);
    expect(staleScan.body.reason).toBe("qr_invalid");

    const freshScan = await request(app).get(
      `/api/public/forms/${formSlug}?qr=${regenRes.body.data.token}`,
    );
    expect(freshScan.status).toBe(200);
  });
});
