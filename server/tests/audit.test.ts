import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { config } from "../src/config";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Submission } from "../src/models/Submission.model";
import { Theme } from "../src/models/Theme.model";
import { Template } from "../src/models/Template.model";
import { Webhook } from "../src/models/Webhook.model";
import { EmailAutomation } from "../src/models/EmailAutomation.model";
import { SupportTicket } from "../src/models/SupportTicket.model";
import { AuditLog } from "../src/models/AuditLog.model";
import { Notification } from "../src/models/Notification.model";

const app = createApp();

describe("Complete API Audit — Every Route Group", () => {
  let userId = "";
  let saId = "";
  let userToken = "";
  let saToken = "";
  let formId = "";
  let formSlug = "";
  let versionId = "";
  let subId = "";
  let themeId = "";
  let tplId = "";
  let whId = "";
  let autoId = "";
  let ticketId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();
    const reg = await request(app).post("/api/auth/register").send({
      name: "Audit User",
      email: `audit_u_${ts}@example.com`,
      password: "Password123!",
    });
    userId = reg.body.data.user.id;
    userToken = reg.body.data.token;

    const sa = await User.create({
      name: "Audit SA",
      email: `audit_sa_${ts}@example.com`,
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
      await Webhook.deleteMany({ formId });
      await EmailAutomation.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    if (themeId) await Theme.deleteMany({ _id: themeId });
    if (tplId) await Template.deleteMany({ _id: tplId });
    if (ticketId) await SupportTicket.deleteMany({ _id: ticketId });
    await AuditLog.deleteMany({ userId: { $in: [userId, saId] } });
    await Notification.deleteMany({ userId: { $in: [userId, saId] } });
    await User.deleteMany({ _id: { $in: [userId, saId] } });
    await disconnectMongoDB();
  });

  it("Auth: /me with valid, missing, invalid, and expired tokens", async () => {
    const valid = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${userToken}`);
    expect(valid.status).toBe(200);

    const missing = await request(app).get("/api/auth/me");
    expect(missing.status).toBe(401);

    const invalid = await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer bad.token.here");
    expect(invalid.status).toBe(401);

    const expiredToken = jwt.sign(
      { id: userId, email: "x@x.com", role: "FORM_BUILDER" },
      config.jwtSecret,
      { expiresIn: "-1s" },
    );
    const expired = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);
  });

  it("Forms, Versions & Workflow: create, save, submit-review, approve, publish", async () => {
    const c = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ title: "Audit Form" });
    expect(c.status).toBe(201);
    formId = c.body.data.id;
    formSlug = c.body.data.slug;
    versionId = c.body.data.currentVersionId;

    const save = await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        schema: {
          id: c.body.data.currentVersion.schema.id,
          version: 1,
          title: "Audit Form",
          sections: [
            {
              id: "s1",
              title: "S1",
              fields: [
                { id: "f1", type: "text", name: "n", label: "Name", required: true },
              ],
            },
          ],
          logic: [],
        },
      });
    expect(save.status).toBe(200);

    expect(
      (
        await request(app)
          .post(`/api/forms/${formId}/submit-review`)
          .set("Authorization", `Bearer ${userToken}`)
      ).status,
    ).toBe(200);

    expect(
      (
        await request(app)
          .post(`/api/forms/${formId}/approve`)
          .set("Authorization", `Bearer ${saToken}`)
      ).status,
    ).toBe(200);

    expect(
      (
        await request(app)
          .post(`/api/forms/${formId}/publish`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({})
      ).status,
    ).toBe(200);

    const qr = await request(app)
      .get(`/api/forms/${formId}/qrcode`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(qr.status).toBe(200);
  });

  it("Themes, Automations, Webhooks, Public Submit & Exports", async () => {
    const th = await request(app)
      .post("/api/themes")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Audit Theme", config: { colors: { primary: "#111111" } } });
    expect(th.status).toBe(201);
    themeId = th.body.data.id;

    expect(
      (
        await request(app)
          .patch(`/api/forms/${formId}/theme`)
          .set("Authorization", `Bearer ${userToken}`)
          .send({ themeConfig: { colors: { primary: "#111111" } } })
      ).status,
    ).toBe(200);

    const wh = await request(app)
      .post(`/api/forms/${formId}/webhooks`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ url: "https://example.com/hook" });
    expect(wh.status).toBe(201);
    whId = wh.body.data.id;

    const au = await request(app)
      .post(`/api/forms/${formId}/automations`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        name: "Auto",
        recipientType: "owner",
        subject: "Sub",
        bodyTemplate: "Body",
      });
    expect(au.status).toBe(201);
    autoId = au.body.data.id;

    const pubSub = await request(app)
      .post(`/api/public/forms/${formSlug}/submit`)
      .send({ values: { f1: "Audit Tester" } });
    expect(pubSub.status).toBe(201);
    subId = pubSub.body.data.submissionId;

    const subList = await request(app)
      .get(`/api/forms/${formId}/submissions`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(subList.status).toBe(200);
    expect(subList.body.counts.all).toBe(1);

    const subDetail = await request(app)
      .get(`/api/forms/${formId}/submissions/${subId}`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(subDetail.status).toBe(200);

    for (const fmt of ["csv", "xlsx", "pdf", "json"]) {
      const exp = await request(app)
        .get(`/api/forms/${formId}/submissions/export?format=${fmt}`)
        .set("Authorization", `Bearer ${userToken}`);
      expect(exp.status).toBe(200);
    }
  });

  it("Dashboard, Templates, Support & Super Admin APIs", async () => {
    for (const ep of [
      "/api/dashboard/overview",
      "/api/dashboard/analytics?period=daily",
      "/api/dashboard/recent-forms",
      "/api/dashboard/activities",
      "/api/dashboard/notifications",
      "/api/dashboard/responses",
      "/api/dashboard/team",
    ]) {
      const r = await request(app)
        .get(ep)
        .set("Authorization", `Bearer ${userToken}`);
      expect(r.status).toBe(200);
    }

    const tpl = await request(app)
      .post("/api/templates")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        title: "Audit Tpl",
        category: "Business",
        schema: { id: "t", version: 1, title: "T", sections: [], logic: [] },
      });
    expect(tpl.status).toBe(201);
    tplId = tpl.body.data.id;

    const tkt = await request(app)
      .post("/api/support/tickets")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ subject: "Audit Ticket", message: "Testing support endpoint" });
    expect(tkt.status).toBe(201);
    ticketId = tkt.body.data.id;

    for (const ep of [
      "/api/admin/overview",
      "/api/admin/users",
      "/api/admin/workspaces",
      "/api/admin/forms",
      "/api/admin/plans",
      "/api/admin/subscriptions",
      "/api/admin/payments",
      "/api/admin/revenue",
      "/api/admin/templates",
      "/api/admin/tickets",
      "/api/admin/audit-logs",
      "/api/admin/settings",
    ]) {
      const r = await request(app)
        .get(ep)
        .set("Authorization", `Bearer ${saToken}`);
      expect(r.status).toBe(200);
    }
  });
});
