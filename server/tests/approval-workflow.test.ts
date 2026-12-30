import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { FormApproval } from "../src/models/FormApproval.model";
import { Notification } from "../src/models/Notification.model";

const app = createApp();

describe("Form Approval & Review Workflow", () => {
  const ts = Date.now();
  let ownerId = "";
  let ownerToken = "";
  let reviewerId = "";
  let reviewerToken = "";
  let otherUserId = "";
  let otherUserToken = "";
  let formId = "";
  let versionId = "";

  beforeAll(async () => {
    await connectMongoDB();

    const ownerReg = await request(app).post("/api/auth/register").send({
      name: "Form Owner",
      email: `wf_owner_${ts}@example.com`,
      password: "Password123!",
    });
    ownerId = ownerReg.body.data.user.id;
    ownerToken = ownerReg.body.data.token;

    const reviewerReg = await request(app).post("/api/auth/register").send({
      name: "Form Reviewer",
      email: `wf_reviewer_${ts}@example.com`,
      password: "Password123!",
    });
    reviewerId = reviewerReg.body.data.user.id;
    await User.findByIdAndUpdate(reviewerId, { role: "APPROVER" });
    const reviewerLogin = await request(app).post("/api/auth/login").send({
      email: `wf_reviewer_${ts}@example.com`,
      password: "Password123!",
    });
    reviewerToken = reviewerLogin.body.data.token;

    const otherReg = await request(app).post("/api/auth/register").send({
      name: "Other Builder",
      email: `wf_other_${ts}@example.com`,
      password: "Password123!",
    });
    otherUserId = otherReg.body.data.user.id;
    otherUserToken = otherReg.body.data.token;

    const formRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: `Approval Test Form ${ts}` });
    formId = formRes.body.data.id;
    versionId = formRes.body.data.currentVersionId;
  });

  afterAll(async () => {
    if (formId) {
      await FormApproval.deleteMany({ formId });
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    const ids = [ownerId, reviewerId, otherUserId].filter(Boolean);
    if (ids.length > 0) {
      await Notification.deleteMany({ userId: { $in: ids } });
      await User.deleteMany({ _id: { $in: ids } });
    }
    await disconnectMongoDB();
  });

  it("1. Owner submits DRAFT form -> SUBMITTED and notifies reviewers", async () => {
    const res = await request(app)
      .post(`/api/forms/${formId}/submit-review`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ comment: "Ready for initial review" });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("SUBMITTED");

    const notifs = await Notification.find({ userId: reviewerId }).lean();
    expect(notifs.some((n) => n.title.includes("Submitted"))).toBe(true);
  });

  it("2. Blocks unauthorized users from starting review, approving, rejecting, or mass-assigning status", async () => {
    const startFail = await request(app)
      .post(`/api/forms/${formId}/start-review`)
      .set("Authorization", `Bearer ${otherUserToken}`);
    expect(startFail.status).toBe(403);

    const approveFail = await request(app)
      .post(`/api/forms/${formId}/approve`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(approveFail.status).toBe(403);

    const patchStatusFail = await request(app)
      .patch(`/api/forms/${formId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ status: "APPROVED" });
    expect(patchStatusFail.status).toBe(200);
    const checkForm = await Form.findById(formId).lean();
    expect(checkForm!.status).toBe("SUBMITTED");
  });

  it("3. Reviewer moves SUBMITTED -> UNDER_REVIEW and adds comment", async () => {
    const startRes = await request(app)
      .post(`/api/forms/${formId}/start-review`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ comment: "Starting compliance check" });
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe("UNDER_REVIEW");

    const commentRes = await request(app)
      .post(`/api/forms/${formId}/approval-comment`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ comment: "Please double-check required fields" });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.data.action).toBe("COMMENT");
  });

  it("4. Reject requires a reason, sets REJECTED, and allows editing & resubmission", async () => {
    const missingReason = await request(app)
      .post(`/api/forms/${formId}/reject`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ comment: "   " });
    expect(missingReason.status).toBe(400);

    const rejectRes = await request(app)
      .post(`/api/forms/${formId}/reject`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ comment: "Missing privacy consent field" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe("REJECTED");

    // Owner edits the rejected form
    const editRes = await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        schema: {
          id: formId,
          version: 1,
          title: `Approval Test Form ${ts}`,
          sections: [
            {
              id: "sec1",
              title: "Main",
              fields: [
                {
                  id: "f1",
                  type: "text",
                  name: "consent",
                  label: "Consent",
                },
              ],
            },
          ],
          logic: [],
        },
      });
    expect(editRes.status).toBe(200);

    // Owner resubmits -> SUBMITTED
    const resubmitRes = await request(app)
      .post(`/api/forms/${formId}/submit-review`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ comment: "Added consent field" });
    expect(resubmitRes.status).toBe(200);
    expect(resubmitRes.body.data.status).toBe("SUBMITTED");
  });

  it("5. Approves form, records full history, and updates dashboard & ui-config", async () => {
    const approveRes = await request(app)
      .post(`/api/forms/${formId}/approve`)
      .set("Authorization", `Bearer ${reviewerToken}`)
      .send({ comment: "Looks great, approved!" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe("APPROVED");

    const historyRes = await request(app)
      .get(`/api/forms/${formId}/approvals`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(historyRes.status).toBe(200);
    const actions = historyRes.body.data.map((e: any) => e.action);
    expect(actions).toContain("SUBMITTED");
    expect(actions).toContain("UNDER_REVIEW");
    expect(actions).toContain("COMMENT");
    expect(actions).toContain("REJECTED");
    expect(actions).toContain("RESUBMITTED");
    expect(actions).toContain("APPROVED");

    const uiConfigRes = await request(app)
      .get("/api/ui-config")
      .set("Authorization", `Bearer ${reviewerToken}`);
    expect(uiConfigRes.status).toBe(200);
    expect(uiConfigRes.body.data.statuses.form.SUBMITTED).toBeTruthy();
    expect(uiConfigRes.body.data.statuses.form.REJECTED).toBeTruthy();

    const dashRes = await request(app)
      .get("/api/dashboard/overview")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(dashRes.status).toBe(200);
    expect(typeof dashRes.body.data.approvedForms).toBe("number");
    expect(typeof dashRes.body.data.rejectedForms).toBe("number");
    expect(typeof dashRes.body.data.submittedForms).toBe("number");
  });
});
