import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Submission } from "../src/models/Submission.model";
import { Notification } from "../src/models/Notification.model";
import {
  WorkflowAutomation,
  WorkflowExecution,
} from "../src/models/WorkflowAutomation.model";
import { enqueueWorkflowTrigger } from "../src/utils/workflow-engine";

const app = createApp();

describe("No-Code Form Automation & Notification Workflow Builder", () => {
  let ownerId = "";
  let ownerToken = "";
  let otherId = "";
  let otherToken = "";
  let formId = "";
  let formSlug = "";
  let workflowId = "";
  let failingWorkflowId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();

    const regA = await request(app).post("/api/auth/register").send({
      name: "Workflow Owner",
      email: `wf_owner_${ts}@example.com`,
      password: "Password123!",
    });
    ownerId = regA.body.data.user.id;
    ownerToken = regA.body.data.token;

    const regB = await request(app).post("/api/auth/register").send({
      name: "Workflow Other",
      email: `wf_other_${ts}@example.com`,
      password: "Password123!",
    });
    otherId = regB.body.data.user.id;
    otherToken = regB.body.data.token;

    const fRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ title: "Expense Approval Form", category: "Business" });
    formId = fRes.body.data.id;
    formSlug = fRes.body.data.slug;
    const versionId = fRes.body.data.currentVersionId;

    await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        schema: {
          id: versionId,
          title: "Expense Approval Form",
          sections: [
            {
              id: "sec-1",
              title: "Details",
              fields: [
                {
                  id: "f_amount",
                  type: "number",
                  name: "amount",
                  label: "Amount",
                  required: true,
                },
                {
                  id: "f_dept",
                  type: "text",
                  name: "department",
                  label: "Department",
                  required: true,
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
      await WorkflowExecution.deleteMany({ formId });
      await WorkflowAutomation.deleteMany({ formId });
      await Notification.deleteMany({ userId: ownerId });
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

  it("blocks SSRF webhook URLs in workflow nodes and enforces tenant isolation", async () => {
    const ssrfRes = await request(app)
      .post(`/api/forms/${formId}/workflows`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "SSRF Test",
        triggerType: "form_submitted",
        nodes: [
          {
            id: "n1",
            kind: "trigger",
            label: "Submitted",
            position: { x: 0, y: 0 },
            config: {},
          },
          {
            id: "n2",
            kind: "action",
            label: "Webhook",
            position: { x: 0, y: 100 },
            config: {
              actionType: "send_webhook",
              url: "http://127.0.0.1:9000/hook",
            },
          },
        ],
        edges: [{ id: "e1", source: "n1", target: "n2", branch: "default" }],
      });
    expect(ssrfRes.status).toBe(400);

    const otherList = await request(app)
      .get(`/api/forms/${formId}/workflows`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(otherList.status).toBe(404);
  });

  it("creates, tests, activates, executes on submission with branching, deduplicates by idempotencyKey, and retries failures", async () => {
    // 1. Create branching workflow: amount > 100 AND dept contains "eng" -> update status to approved + notify
    const createRes = await request(app)
      .post(`/api/forms/${formId}/workflows`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "High Expense Auto-Approve",
        enabled: false,
        triggerType: "form_submitted",
        nodes: [
          {
            id: "trig",
            kind: "trigger",
            label: "Form Submitted",
            position: { x: 40, y: 40 },
            config: {},
          },
          {
            id: "cond",
            kind: "condition",
            label: "Amount > 100 & Eng",
            position: { x: 40, y: 160 },
            config: {
              logicOperator: "AND",
              rules: [
                { fieldId: "f_amount", operator: "greater_than", value: "100" },
                { fieldId: "f_dept", operator: "contains", value: "eng" },
              ],
            },
          },
          {
            id: "act_approve",
            kind: "action",
            label: "Approve Submission",
            position: { x: 40, y: 280 },
            config: {
              actionType: "update_submission_status",
              status: "approved",
            },
          },
          {
            id: "act_notify",
            kind: "action",
            label: "Notify Owner",
            position: { x: 240, y: 280 },
            config: {
              actionType: "create_notification",
              title: "High Expense Approved",
              message: "Approved {{referenceNumber}}",
            },
          },
        ],
        edges: [
          { id: "e1", source: "trig", target: "cond", branch: "default" },
          { id: "e2", source: "cond", target: "act_approve", branch: "true" },
          { id: "e3", source: "act_approve", target: "act_notify", branch: "default" },
        ],
      });

    expect(createRes.status).toBe(201);
    workflowId = createRes.body.data.id;

    // 2. Test before publishing/activating
    const testRes = await request(app)
      .post(`/api/forms/${formId}/workflows/${workflowId}/test`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ sampleData: { f_amount: 500, f_dept: "Engineering" } });
    expect(testRes.status).toBe(200);
    expect(testRes.body.data.status).toBe("success");
    expect(testRes.body.data.isTest).toBe(true);
    expect(testRes.body.data.stepLogs.length).toBe(4);

    // 3. Activate workflow
    const activateRes = await request(app)
      .patch(`/api/forms/${formId}/workflows/${workflowId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ enabled: true });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.enabled).toBe(true);

    // 4. Submit form -> triggers async workflow execution
    const subRes = await request(app)
      .post(`/api/public/forms/${formSlug}/submit`)
      .send({ values: { f_amount: 250, f_dept: "Engineering" } });
    expect(subRes.status).toBe(201);
    const submissionId = subRes.body.data.submissionId;

    // Wait for async job queue execution to finish
    for (let i = 0; i < 30; i++) {
      const done = await WorkflowExecution.findOne({
        workflowId,
        idempotencyKey: `sub_${submissionId}`,
        status: { $in: ["success", "failed"] },
      }).lean();
      if (done) break;
      await new Promise((r) => setTimeout(r, 100));
    }

    const updatedSub = await Submission.findById(submissionId).lean();
    expect(updatedSub?.status).toBe("approved");

    // 5. Idempotency check: duplicate enqueue with same idempotencyKey must NOT create another execution
    const formDoc = await Form.findById(formId).lean();
    await enqueueWorkflowTrigger({
      form: formDoc!,
      submission: updatedSub,
      triggerType: "form_submitted",
      idempotencyKey: `sub_${submissionId}`,
    });

    const execsForSub = await WorkflowExecution.find({
      workflowId,
      idempotencyKey: `sub_${submissionId}`,
    }).lean();
    expect(execsForSub).toHaveLength(1);
    expect(execsForSub[0].status).toBe("success");

    // 6. Retry & failure scenario
    const failRes = await request(app)
      .post(`/api/forms/${formId}/workflows`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "Failing Action Workflow",
        enabled: true,
        triggerType: "form_updated",
        nodes: [
          {
            id: "t1",
            kind: "trigger",
            label: "Updated",
            position: { x: 0, y: 0 },
            config: {},
          },
          {
            id: "a1",
            kind: "action",
            label: "Invalid Status",
            position: { x: 0, y: 120 },
            config: {
              actionType: "update_submission_status",
              status: "invalid_status",
            },
          },
        ],
        edges: [{ id: "ef1", source: "t1", target: "a1", branch: "default" }],
      });
    failingWorkflowId = failRes.body.data.id;

    const failKey = `fail_test_${Date.now()}`;
    await enqueueWorkflowTrigger({
      form: formDoc!,
      triggerType: "form_updated",
      idempotencyKey: failKey,
    });

    for (let i = 0; i < 30; i++) {
      const done = await WorkflowExecution.findOne({
        workflowId: failingWorkflowId,
        idempotencyKey: failKey,
        status: { $in: ["success", "failed"] },
      }).lean();
      if (done) break;
      await new Promise((r) => setTimeout(r, 100));
    }

    const failedExec = await WorkflowExecution.findOne({
      workflowId: failingWorkflowId,
      idempotencyKey: failKey,
    }).lean();
    expect(failedExec?.status).toBe("failed");
    expect(failedExec?.attempts).toBe(3);
    expect(failedExec?.error).toContain("Invalid target submission status");
  });
});
