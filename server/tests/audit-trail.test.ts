import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { AuditLog } from "../src/models/AuditLog.model";
import { recordAuditEvent } from "../src/utils/audit-logger";

const app = createApp();

describe("Form Audit Trail & Activity Logs", () => {
  let userAId = "";
  let userAToken = "";
  let userAEmail = "";
  let userBId = "";
  let userBToken = "";
  let formId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();
    userAEmail = `aud_a_${ts}@example.com`;

    const regA = await request(app).post("/api/auth/register").send({
      name: "Audit User A",
      email: userAEmail,
      password: "Password123!",
    });
    userAId = regA.body.data.user.id;
    userAToken = regA.body.data.token;

    const regB = await request(app).post("/api/auth/register").send({
      name: "Audit User B",
      email: `aud_b_${ts}@example.com`,
      password: "Password123!",
    });
    userBId = regB.body.data.user.id;
    userBToken = regB.body.data.token;
  });

  afterAll(async () => {
    if (formId) {
      await AuditLog.deleteMany({ formId });
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    const uIds = [userAId, userBId].filter(Boolean);
    if (uIds.length > 0) {
      await AuditLog.deleteMany({ userId: { $in: uIds } });
      await User.deleteMany({ _id: { $in: uIds } });
    }
    await disconnectMongoDB();
  });

  it("tracks failed logins without exposing passwords, tracks form/field edits with before/after, and redacts secrets", async () => {
    // 1. Failed login
    const failLogin = await request(app).post("/api/auth/login").send({
      email: userAEmail,
      password: "WrongPassword999!",
    });
    expect(failLogin.status).toBe(401);

    await new Promise((r) => setTimeout(r, 100));

    const failLog = await AuditLog.findOne({
      userId: userAId,
      action: "LOGIN_FAILED",
    })
      .sort({ createdAt: -1 })
      .lean();
    expect(failLog).toBeTruthy();
    expect(failLog?.status).toBe("failure");
    expect(JSON.stringify(failLog)).not.toContain("WrongPassword999!");

    // 2. Form creation & update with before/after
    const fRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ title: "Audit Form v1", category: "HR" });
    expect(fRes.status).toBe(201);
    formId = fRes.body.data.id;
    const versionId = fRes.body.data.currentVersionId;

    await request(app)
      .patch(`/api/forms/${formId}`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ title: "Audit Form v2" });

    // 3. Field addition
    await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({
        schema: {
          id: versionId,
          title: "Audit Form v2",
          sections: [
            {
              id: "sec-1",
              title: "General",
              fields: [
                {
                  id: "f_emp_name",
                  type: "text",
                  name: "emp_name",
                  label: "Employee Name",
                  required: true,
                },
              ],
            },
          ],
          logic: [],
        },
      });

    await new Promise((r) => setTimeout(r, 120));

    // 4. Secret redaction
    await recordAuditEvent({
      userId: userAId,
      module: "security",
      action: "SECRET_TEST",
      resource: "Config",
      formId,
      description: "Testing redaction",
      details: { apiKey: "sk_live_secret_123", password: "myPassword", safe: "ok" },
    });

    const listA = await request(app)
      .get("/api/audit-logs")
      .query({ formId })
      .set("Authorization", `Bearer ${userAToken}`);
    expect(listA.status).toBe(200);
    const actions = listA.body.data.map((l: any) => l.action);
    expect(actions).toContain("FORM_CREATED");
    expect(actions).toContain("FORM_UPDATED");
    expect(actions).toContain("FIELD_ADDED");

    const secretLog = listA.body.data.find((l: any) => l.action === "SECRET_TEST");
    expect(secretLog.details.apiKey).toBe("[REDACTED]");
    expect(secretLog.details.password).toBe("[REDACTED]");
    expect(secretLog.details.safe).toBe("ok");

    // 5. Tenant isolation: User B cannot view User A's form logs
    const listB = await request(app)
      .get("/api/audit-logs")
      .query({ formId })
      .set("Authorization", `Bearer ${userBToken}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.length).toBe(0);

    // 6. Append-only enforcement
    const logId = listA.body.data[0]._id;
    const patchLog = await request(app)
      .patch(`/api/audit-logs/${logId}`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ action: "TAMPERED" });
    expect(patchLog.status).toBe(403);

    const delLog = await request(app)
      .delete(`/api/audit-logs/${logId}`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(delLog.status).toBe(403);

    // 7. Non-admin cannot change retention policy
    const retForbidden = await request(app)
      .patch("/api/audit-logs/retention")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ retentionDays: 90, archiveAfterDays: 30, autoArchiveEnabled: true });
    expect(retForbidden.status).toBe(403);

    // 8. Export CSV & PDF
    const csvRes = await request(app)
      .get("/api/audit-logs/export")
      .query({ format: "csv", formId })
      .set("Authorization", `Bearer ${userAToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("FORM_CREATED");

    const pdfRes = await request(app)
      .get("/api/audit-logs/export")
      .query({ format: "pdf", formId })
      .set("Authorization", `Bearer ${userAToken}`)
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
