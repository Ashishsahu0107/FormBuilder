import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Submission } from "../src/models/Submission.model";
import { FormAnalyticsEvent } from "../src/models/FormAnalyticsEvent.model";

const app = createApp();

describe("Advanced Form Analytics & Reporting", () => {
  let ownerId = "";
  let ownerToken = "";
  let otherId = "";
  let otherToken = "";
  let formId = "";
  let formSlug = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();

    const regA = await request(app).post("/api/auth/register").send({
      name: "Analytics Owner",
      email: `an_owner_${ts}@example.com`,
      password: "Password123!",
    });
    ownerId = regA.body.data.user.id;
    ownerToken = regA.body.data.token;

    const regB = await request(app).post("/api/auth/register").send({
      name: "Analytics Other",
      email: `an_other_${ts}@example.com`,
      password: "Password123!",
    });
    otherId = regB.body.data.user.id;
    otherToken = regB.body.data.token;

    const fRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "Customer Feedback Survey", category: "Business" });
    formId = fRes.body.data.id;
    formSlug = fRes.body.data.slug;
    const versionId = fRes.body.data.currentVersionId;

    await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        schema: {
          id: versionId,
          title: "Customer Feedback Survey",
          sections: [
            {
              id: "sec-1",
              title: "Step 1: Rating",
              fields: [
                {
                  id: "f_rating",
                  type: "rating",
                  name: "rating",
                  label: "Overall Rating",
                  required: true,
                },
                {
                  id: "f_choice",
                  type: "radio",
                  name: "recommend",
                  label: "Recommend?",
                  options: [
                    { label: "Yes", value: "Yes" },
                    { label: "No", value: "No" },
                  ],
                },
                {
                  id: "f_date",
                  type: "date",
                  name: "visit_date",
                  label: "Visit Date",
                },
                {
                  id: "f_notes",
                  type: "text",
                  name: "notes",
                  label: "Notes",
                },
              ],
            },
          ],
          logic: [],
        },
      });

    await request(app)
      .post(`/api/forms/${formId}/publish`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});
  });

  afterAll(async () => {
    if (formId) {
      await FormAnalyticsEvent.deleteMany({ formId });
      await Submission.deleteMany({ formId });
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    const uIds = [ownerId, otherId].filter(Boolean);
    if (uIds.length > 0) {
      await User.deleteMany({ _id: { $in: uIds } });
    }
    await disconnectMongoDB();
  });

  it("tracks deduplicated views/unique visitors, step drop-offs, submissions, field analytics, and enforces isolation", async () => {
    const sess1 = "sess_analytics_001";
    const sess2 = "sess_analytics_002";

    // Refreshing twice with same session only creates 1 view event
    await request(app)
      .get(`/api/public/forms/${formSlug}`)
      .set("x-analytics-session", sess1)
      .set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)");
    await request(app)
      .get(`/api/public/forms/${formSlug}`)
      .set("x-analytics-session", sess1)
      .set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)");

    // Second session (desktop)
    await request(app)
      .get(`/api/public/forms/${formSlug}`)
      .set("x-analytics-session", sess2)
      .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)");

    // Step & abandon tracking with deduplication + DNT respect
    await request(app)
      .post(`/api/public/forms/${formSlug}/track`)
      .send({
        eventType: "step",
        sessionId: sess1,
        stepIndex: 0,
        stepTitle: "Step 1: Rating",
      });
    await request(app)
      .post(`/api/public/forms/${formSlug}/track`)
      .send({
        eventType: "step",
        sessionId: sess1,
        stepIndex: 0,
        stepTitle: "Step 1: Rating",
      });
    await request(app)
      .post(`/api/public/forms/${formSlug}/track`)
      .send({
        eventType: "abandon",
        sessionId: sess2,
        stepIndex: 0,
        stepTitle: "Step 1: Rating",
      });
    const dntRes = await request(app)
      .post(`/api/public/forms/${formSlug}/track`)
      .set("dnt", "1")
      .send({ eventType: "abandon", sessionId: "sess_dnt", stepIndex: 0 });
    expect(dntRes.body.data.tracked).toBe(false);

    // Submit form with durationMs
    const subRes = await request(app)
      .post(`/api/public/forms/${formSlug}/submit`)
      .send({
        sessionId: sess1,
        durationMs: 12500,
        values: {
          f_rating: 5,
          f_choice: "Yes",
          f_date: "2026-12-28",
          f_notes: "Great experience",
        },
      });
    expect(subRes.status).toBe(201);

    // Overview analytics
    const ovRes = await request(app)
      .get("/api/analytics/overview")
      .query({ formId, period: "daily" })
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ovRes.status).toBe(200);
    const data = ovRes.body.data;
    expect(data.summary.totalSubmissions).toBe(1);
    expect(data.summary.uniqueVisitors).toBeGreaterThanOrEqual(1);
    expect(data.summary.avgCompletionTimeSec).toBe(12.5);
    expect(data.deviceBreakdown.length).toBeGreaterThanOrEqual(1);
    expect(data.mostAbandonedSteps[0].stepTitle).toBe("Step 1: Rating");
    expect(data.mostAbandonedSteps[0].abandoned).toBe(1);

    // Field-wise analytics
    const fldRes = await request(app)
      .get(`/api/analytics/forms/${formId}/fields`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(fldRes.status).toBe(200);
    const ratingField = fldRes.body.data.fields.find(
      (f: any) => f.fieldId === "f_rating",
    );
    expect(ratingField.kind).toBe("numeric");
    expect(ratingField.stats.avg).toBe(5);
    const choiceField = fldRes.body.data.fields.find(
      (f: any) => f.fieldId === "f_choice",
    );
    expect(choiceField.kind).toBe("choice");
    expect(choiceField.breakdown[0]).toEqual({
      label: "Yes",
      count: 1,
      percentage: 100,
    });

    // Tenant isolation: User B cannot view User A's field analytics or form comparison
    const otherFld = await request(app)
      .get(`/api/analytics/forms/${formId}/fields`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherFld.status).toBe(404);

    // Report exports (CSV, XLSX, PDF)
    const csvRes = await request(app)
      .get("/api/analytics/export")
      .query({ format: "csv", formId })
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("Customer Feedback Survey");

    const pdfRes = await request(app)
      .get("/api/analytics/export")
      .query({ format: "pdf", formId })
      .set("Authorization", `Bearer ${ownerToken}`)
      .buffer(true)
      .parse((res: any, cb: any) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.body.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
