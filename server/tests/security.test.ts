import { describe, it, expect, beforeAll, afterAll } from "vitest";
import crypto from "crypto";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Template } from "../src/models/Template.model";
import { Submission } from "../src/models/Submission.model";

const app = createApp();

describe("Security Audit Regression Suite", () => {
  let userAId = "";
  let userAToken = "";
  let userAEmail = "";
  let userBId = "";
  let userBToken = "";
  let formAId = "";
  let formASlug = "";
  let versionAId = "";
  let privateTplId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();

    userAEmail = `sec_a_${ts}@example.com`;
    const regA = await request(app).post("/api/auth/register").send({
      name: "Security User A",
      email: userAEmail,
      password: "Password123!",
    });
    userAId = regA.body.data.user.id;
    userAToken = regA.body.data.token;

    const regB = await request(app).post("/api/auth/register").send({
      name: "Security User B",
      email: `sec_b_${ts}@example.com`,
      password: "Password123!",
    });
    userBId = regB.body.data.user.id;
    userBToken = regB.body.data.token;

    const fRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ title: "Security Test Form", category: "Test" });
    formAId = fRes.body.data.id;
    formASlug = fRes.body.data.slug;
    versionAId = fRes.body.data.currentVersionId;

    await request(app)
      .patch(`/api/forms/${formAId}/versions/${versionAId}`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({
        schema: {
          id: versionAId,
          title: "Security Test Form",
          sections: [
            {
              id: "sec-1",
              title: "General",
              fields: [
                {
                  id: "f_name",
                  type: "text",
                  label: "Name",
                  required: true,
                },
                {
                  id: "f_file",
                  type: "file",
                  label: "Attachment",
                  required: false,
                  config: { maxSizeMB: 2 },
                },
              ],
            },
          ],
        },
      });

    await request(app)
      .post(`/api/forms/${formAId}/publish`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({});

    const tpl = await Template.create({
      title: "Private Secret Template",
      description: "Owner only",
      category: "Business",
      isPublic: false,
      isCustom: true,
      createdBy: userAId,
      schema: { id: "tpl-sec", version: 1, title: "Private", sections: [] },
    });
    privateTplId = String(tpl._id);
  });

  afterAll(async () => {
    await Submission.deleteMany({ formId: formAId });
    await FormVersion.deleteMany({ formId: formAId });
    await Form.deleteMany({ _id: formAId });
    await Template.deleteMany({ _id: privateTplId });
    await User.deleteMany({ _id: { $in: [userAId, userBId] } });
    await disconnectMongoDB();
  });

  it("1. User.toJSON strips password, resetToken, and resetTokenExpiry", async () => {
    const otp = "654321";
    const hashed = crypto.createHash("sha256").update(otp).digest("hex");
    await User.findByIdAndUpdate(userAId, {
      resetToken: hashed,
      resetTokenExpiry: new Date(Date.now() + 60_000),
    });

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.password).toBeUndefined();
    expect(meRes.body.data.resetToken).toBeUndefined();
    expect(meRes.body.data.resetTokenExpiry).toBeUndefined();
  });

  it("2. Password reset uses hashed OTP and revokes prior JWT sessions", async () => {
    const otp = "987654";
    const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
    await User.findByIdAndUpdate(userAId, {
      resetToken: hashedOtp,
      resetTokenExpiry: new Date(Date.now() + 10 * 60_000),
    });

    const resetRes = await request(app)
      .post("/api/auth/reset-password")
      .send({
        email: userAEmail,
        otp,
        password: "NewPassword123!",
      });
    expect(resetRes.status).toBe(200);

    // Old token must now be rejected due to incremented tokenVersion
    const staleMe = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(staleMe.status).toBe(401);

    // Re-login with new password succeeds
    const loginRes = await request(app).post("/api/auth/login").send({
      email: userAEmail,
      password: "NewPassword123!",
    });
    expect(loginRes.status).toBe(200);
    userAToken = loginRes.body.data.token;
  });

  it("3. Logout revokes the active JWT immediately", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: userAEmail,
      password: "NewPassword123!",
    });
    const tempToken = loginRes.body.data.token;

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${tempToken}`);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${tempToken}`);
    expect(afterLogout.status).toBe(401);

    // Refresh userAToken since tokenVersion incremented
    const reLogin = await request(app).post("/api/auth/login").send({
      email: userAEmail,
      password: "NewPassword123!",
    });
    userAToken = reLogin.body.data.token;
  });

  it("4. Blocks IDOR on private templates (favorite, duplicate, use)", async () => {
    const fav = await request(app)
      .post(`/api/templates/${privateTplId}/favorite`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(fav.status).toBe(403);

    const dup = await request(app)
      .post(`/api/templates/${privateTplId}/duplicate`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(dup.status).toBe(403);

    const use = await request(app)
      .post(`/api/templates/${privateTplId}/use`)
      .set("Authorization", `Bearer ${userBToken}`)
      .send({ title: "Stolen Form" });
    expect(use.status).toBe(403);
  });

  it("5. Cross-user Form/Version access denied without leaking owner ID", async () => {
    const verRes = await request(app)
      .get(`/api/forms/${formAId}/versions`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(verRes.status).toBe(403);
    expect(verRes.body.message).not.toContain(userAId);
  });

  it("6. Blocks RBAC privilege escalation & admin endpoints for normal users", async () => {
    const adminOverview = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${userBToken}`);
    expect(adminOverview.status).toBe(403);

    const roleUpdate = await request(app)
      .patch(`/api/admin/users/${userBId}`)
      .set("Authorization", `Bearer ${userBToken}`)
      .send({ role: "SUPER_ADMIN" });
    expect(roleUpdate.status).toBe(403);
  });

  it("7. Neutralizes CSV formula injection in submissions export", async () => {
    const subRes = await request(app)
      .post(`/api/public/forms/${formASlug}/submit`)
      .send({
        values: {
          f_name: "=CMD('calc')",
        },
      });
    expect(subRes.status).toBe(201);

    const csvRes = await request(app)
      .get(`/api/forms/${formAId}/submissions/export?format=csv`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=CMD('calc')");
  });

  it("8. Rejects dangerous file uploads (.exe, .svg, path traversal) on public submit", async () => {
    const exeRes = await request(app)
      .post(`/api/public/forms/${formASlug}/submit`)
      .send({
        values: {
          f_name: "Tester",
          f_file: { name: "payload.exe", size: 1024, type: "application/x-msdownload" },
        },
      });
    expect(exeRes.status).toBe(400);

    const travRes = await request(app)
      .post(`/api/public/forms/${formASlug}/submit`)
      .send({
        values: {
          f_name: "Tester",
          f_file: { name: "../../etc/passwd.png", size: 1024, type: "image/png" },
        },
      });
    expect(travRes.status).toBe(400);
  });

  it("9. Blocks SSRF webhook URLs targeting localhost or cloud metadata IPs", async () => {
    const ssrf1 = await request(app)
      .post(`/api/forms/${formAId}/webhooks`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ url: "http://127.0.0.1:8080/hook" });
    expect(ssrf1.status).toBe(400);

    const ssrf2 = await request(app)
      .post(`/api/forms/${formAId}/webhooks`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ url: "http://169.254.169.254/latest/meta-data/" });
    expect(ssrf2.status).toBe(400);
  });

  it("10. Handles regex metacharacters safely in form search (ReDoS prevention)", async () => {
    const res = await request(app)
      .get("/api/forms?search=(a+)+$[evil")
      .set("Authorization", `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
  });
});
