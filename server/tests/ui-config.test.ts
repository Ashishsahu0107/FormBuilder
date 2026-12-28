import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";

const app = createApp();

describe("Backend-Driven Dynamic UI Config & Permissions", () => {
  let builderId = "";
  let builderToken = "";
  let supportId = "";
  let supportToken = "";
  let adminId = "";
  let adminToken = "";
  let formId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();

    const regBuilder = await request(app).post("/api/auth/register").send({
      name: "Builder User",
      email: `ui_builder_${ts}@example.com`,
      password: "Password123!",
    });
    builderId = regBuilder.body.data.user.id;
    builderToken = regBuilder.body.data.token;

    const regSupport = await request(app).post("/api/auth/register").send({
      name: "Support Admin",
      email: `ui_support_${ts}@example.com`,
      password: "Password123!",
    });
    supportId = regSupport.body.data.user.id;
    await User.updateOne({ _id: supportId }, { $set: { role: "SUPPORT_ADMIN" } });
    const loginSupport = await request(app).post("/api/auth/login").send({
      email: `ui_support_${ts}@example.com`,
      password: "Password123!",
    });
    supportToken = loginSupport.body.data.token;

    const regAdmin = await request(app).post("/api/auth/register").send({
      name: "Super Admin",
      email: `ui_admin_${ts}@example.com`,
      password: "Password123!",
    });
    adminId = regAdmin.body.data.user.id;
    await User.updateOne({ _id: adminId }, { $set: { role: "SUPER_ADMIN" } });
    const loginAdmin = await request(app).post("/api/auth/login").send({
      email: `ui_admin_${ts}@example.com`,
      password: "Password123!",
    });
    adminToken = loginAdmin.body.data.token;

    const fRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${builderToken}`)
      .send({ title: "Dynamic UI Test Form", category: "Business" });
    formId = fRes.body.data.id;
  });

  afterAll(async () => {
    if (formId) {
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    const uIds = [builderId, supportId, adminId].filter(Boolean);
    if (uIds.length > 0) {
      await User.deleteMany({ _id: { $in: uIds } });
    }
    await disconnectMongoDB();
  });

  it("blocks unauthenticated requests and returns role-scoped navigation, capabilities, statuses, and table schemas", async () => {
    const unauth = await request(app).get("/api/ui-config");
    expect(unauth.status).toBe(401);

    // 1. Standard Form Builder
    const builderCfg = await request(app)
      .get("/api/ui-config")
      .set("Authorization", `Bearer ${builderToken}`);
    expect(builderCfg.status).toBe(200);
    expect(builderCfg.body.data.capabilities.canAccessAdmin).toBe(false);
    expect(builderCfg.body.data.capabilities.canApproveForm).toBe(false);
    expect(builderCfg.body.data.adminNavigation).toHaveLength(0);
    expect(builderCfg.body.data.navigation.length).toBeGreaterThanOrEqual(8);
    expect(builderCfg.body.data.statuses.form.UNDER_REVIEW.allowedTransitions).toEqual([]);
    expect(builderCfg.body.data.tables.forms.columns.length).toBeGreaterThan(0);
    expect(builderCfg.body.data.fieldCatalog.length).toBeGreaterThan(10);

    // 2. Support Admin gets only permitted admin menus
    const supportCfg = await request(app)
      .get("/api/ui-config")
      .set("Authorization", `Bearer ${supportToken}`);
    expect(supportCfg.status).toBe(200);
    expect(supportCfg.body.data.capabilities.canAccessAdmin).toBe(true);
    const supportIds = supportCfg.body.data.adminNavigation.map((n: any) => n.id);
    expect(supportIds).toContain("admin-support");
    expect(supportIds).toContain("admin-users");
    expect(supportIds).not.toContain("admin-payments");
    expect(supportIds).not.toContain("admin-settings");

    // 3. Super Admin gets full admin menus & approval transitions
    const adminCfg = await request(app)
      .get("/api/ui-config")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminCfg.status).toBe(200);
    expect(adminCfg.body.data.capabilities.canApproveForm).toBe(true);
    expect(adminCfg.body.data.statuses.form.UNDER_REVIEW.allowedTransitions).toEqual([
      "approve",
      "reject",
    ]);
    const adminIds = adminCfg.body.data.adminNavigation.map((n: any) => n.id);
    expect(adminIds).toContain("admin-payments");
    expect(adminIds).toContain("admin-settings");
  });

  it("returns backend-computed availableActions per form in GET /api/forms", async () => {
    const formsRes = await request(app)
      .get("/api/forms")
      .set("Authorization", `Bearer ${builderToken}`);
    expect(formsRes.status).toBe(200);
    const target = formsRes.body.data.find((f: any) => f.id === formId);
    expect(target).toBeTruthy();
    expect(target.availableActions.edit).toBe(true);
    expect(target.availableActions.delete).toBe(true);
    expect(target.availableActions.submitReview).toBe(true);
    expect(target.availableActions.approve).toBe(false);
  });
});
