import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { config } from "../src/config";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Submission } from "../src/models/Submission.model";
import { Payment } from "../src/models/Payment.model";
import { AuditLog } from "../src/models/AuditLog.model";
import { Notification } from "../src/models/Notification.model";

const app = createApp();

describe("FormBuilder SaaS Production Suite", () => {
  let ownerId = "";
  let otherId = "";
  let saId = "";
  let ownerToken = "";
  let otherToken = "";
  let saToken = "";
  let formId = "";
  let formSlug = "";
  let versionId = "";
  let paymentId = "";

  beforeAll(async () => {
    await connectMongoDB();

    const ts = Date.now();
    const r1 = await request(app).post("/api/auth/register").send({
      name: "Vitest Owner",
      email: `vt_owner_${ts}@example.com`,
      password: "Password123!",
    });
    ownerId = r1.body.data.user.id;
    ownerToken = r1.body.data.token;

    const r2 = await request(app).post("/api/auth/register").send({
      name: "Vitest Other",
      email: `vt_other_${ts}@example.com`,
      password: "Password123!",
    });
    otherId = r2.body.data.user.id;
    otherToken = r2.body.data.token;

    const sa = await User.create({
      name: "Vitest SA",
      email: `vt_sa_${ts}@example.com`,
      password: "Password123!",
      role: "SUPER_ADMIN",
    });
    saId = sa._id;
    saToken = jwt.sign(
      { id: sa._id, email: sa.email, role: sa.role },
      config.jwtSecret,
      { expiresIn: "1h" },
    );
  });

  afterAll(async () => {
    if (formId) {
      await Submission.deleteMany({ formId });
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    if (paymentId) await Payment.deleteMany({ _id: paymentId });
    await AuditLog.deleteMany({ userId: { $in: [ownerId, otherId, saId] } });
    await Notification.deleteMany({ userId: { $in: [ownerId, otherId, saId] } });
    await User.deleteMany({ _id: { $in: [ownerId, otherId, saId] } });
    await disconnectMongoDB();
  });

  it("GET /api/health returns healthy status and X-Request-Id", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("Rejects unauthenticated private requests with 401", async () => {
    const res = await request(app).get("/api/dashboard/overview");
    expect(res.status).toBe(401);
  });

  it("Sanitizes NoSQL operators on login", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: { $ne: "" }, password: "x" });
    expect(res.status).toBe(400);
  });

  it("Creates a form, saves schema, and enforces IDOR protection", async () => {
    const createRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "Vitest Production Form" });
    expect(createRes.status).toBe(201);
    formId = createRes.body.data.id;
    formSlug = createRes.body.data.slug;
    versionId = createRes.body.data.currentVersionId;

    // Non-owner cannot view or edit
    const idorGet = await request(app)
      .get(`/api/forms/${formId}`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(idorGet.status).toBe(403);

    // Owner saves valid schema
    const saveRes = await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        schema: {
          id: createRes.body.data.currentVersion.schema.id,
          version: 1,
          title: "Vitest Production Form",
          sections: [
            {
              id: "s1",
              title: "Info",
              fields: [
                {
                  id: "f_email",
                  type: "email",
                  name: "email",
                  label: "Email",
                  required: true,
                },
              ],
            },
          ],
          logic: [],
        },
      });
    expect(saveRes.status).toBe(200);
  });

  it("Publishes form, validates public submission, and exports CSV", async () => {
    const pub = await request(app)
      .post(`/api/forms/${formId}/publish`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({});
    expect(pub.status).toBe(200);

    const badSub = await request(app)
      .post(`/api/public/forms/${formSlug}/submit`)
      .send({ values: { f_email: "bad" } });
    expect(badSub.status).toBe(400);

    const start = Date.now();
    const goodSub = await request(app)
      .post(`/api/public/forms/${formSlug}/submit`)
      .send({ values: { f_email: "alice@example.com" } });
    const latency = Date.now() - start;
    expect(goodSub.status).toBe(201);
    expect(latency).toBeLessThan(2000);

    const csvRes = await request(app)
      .get(`/api/forms/${formId}/submissions/export?format=csv`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(csvRes.status).toBe(200);
  });

  it("Enforces Super Admin RBAC and verifies idempotent Stripe webhooks", async () => {
    const denied = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(denied.status).toBe(403);

    const allowed = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${saToken}`);
    expect(allowed.status).toBe(200);

    const evt = {
      id: `evt_vt_${Date.now()}`,
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: `pi_vt_${Date.now()}`,
          userId: ownerId,
          amount: 49,
          currency: "USD",
        },
      },
    };
    const raw = JSON.stringify(evt);
    const sig = crypto
      .createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET || "whsec_test_secret")
      .update(raw)
      .digest("hex");

    const wh1 = await request(app)
      .post("/api/webhooks/payments/stripe")
      .set("stripe-signature", sig)
      .send(evt);
    expect(wh1.status).toBe(200);

    const wh2 = await request(app)
      .post("/api/webhooks/payments/stripe")
      .set("stripe-signature", sig)
      .send(evt);
    expect(wh2.status).toBe(200);
    expect(wh2.body.data.duplicate).toBe(true);

    const pDoc = await Payment.findOne({ providerEventId: evt.id }).lean();
    paymentId = pDoc ? String(pDoc._id) : "";
    expect(paymentId).toBeTruthy();
  });
});
