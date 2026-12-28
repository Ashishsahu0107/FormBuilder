import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Submission } from "../src/models/Submission.model";
import { PrintTemplate } from "../src/models/PrintTemplate.model";
import { PrintHistory } from "../src/models/PrintHistory.model";

const app = createApp();

describe("Printable Form Designer & PDF Export API Suite", () => {
  const ownerEmail = `print-owner-${Date.now()}@example.com`;
  const otherEmail = `print-other-${Date.now()}@example.com`;
  let ownerToken = "";
  let otherToken = "";
  let ownerId = "";
  let formId = "";
  let versionId = "";
  let submissionId = "";
  let templateId = "";

  beforeAll(async () => {
    await connectMongoDB();

    const r1 = await request(app).post("/api/auth/register").send({
      name: "Print Owner",
      email: ownerEmail,
      password: "Password123!",
    });
    ownerToken = r1.body.data.token;
    ownerId = r1.body.data.user.id;

    const r2 = await request(app).post("/api/auth/register").send({
      name: "Other User",
      email: otherEmail,
      password: "Password123!",
    });
    otherToken = r2.body.data.token;

    const createRes = await request(app)
      .post("/api/forms")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: "Admission Form / प्रवेश फॉर्म",
        description: "Multi-page printable test form",
      });

    formId = createRes.body.data.id;
    const formSlug = createRes.body.data.slug;
    versionId = createRes.body.data.currentVersionId;
    const schemaId = createRes.body.data.currentVersion.schema.id;

    await request(app)
      .patch(`/api/forms/${formId}/versions/${versionId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        schema: {
          id: schemaId,
          version: 1,
          title: "Admission Form / प्रवेश फॉर्म",
          settings: {},
          logic: [],
          sections: [
            {
              id: "sec_1",
              title: "Student Information",
              columns: 2,
              fields: [
                {
                  id: "f_name",
                  type: "text",
                  name: "full_name",
                  label: "Full Name / पूरा नाम",
                  required: true,
                },
                {
                  id: "f_phone",
                  type: "phone",
                  name: "phone",
                  label: "Phone Number",
                },
                {
                  id: "f_dob",
                  type: "dob",
                  name: "dob",
                  label: "Date of Birth",
                },
                {
                  id: "f_gender",
                  type: "radio",
                  name: "gender",
                  label: "Gender",
                  options: [
                    { label: "Male", value: "male" },
                    { label: "Female", value: "female" },
                  ],
                },
                {
                  id: "f_subjects",
                  type: "checkbox",
                  name: "subjects",
                  label: "Subjects",
                  options: [
                    { label: "Math", value: "math" },
                    { label: "Science", value: "science" },
                  ],
                },
                {
                  id: "f_break",
                  type: "page_break",
                  name: "break_1",
                  label: "Page Break",
                },
                {
                  id: "f_bio",
                  type: "textarea",
                  name: "bio",
                  label: "Statement of Purpose",
                },
                {
                  id: "f_table",
                  type: "repeater",
                  name: "academic_history",
                  label: "Academic History",
                },
                {
                  id: "f_sig",
                  type: "signature",
                  name: "signature",
                  label: "Applicant Signature",
                },
              ],
            },
          ],
        },
      });

    const sub = await Submission.create({
      formId,
      formSlug,
      formVersionId: versionId,
      workspaceId: "default",
      referenceNumber: "REF-PRINT-001",
      data: {
        f_name: "Aarav Sharma (आरव शर्मा)",
        f_phone: "9876543210",
        f_dob: "2005-08-15",
        f_gender: "male",
        f_subjects: ["math", "science"],
        f_bio: "Interested in computer science and engineering.",
        f_sig: "Aarav Sharma",
      },
    });
    submissionId = String(sub._id);
  });

  afterAll(async () => {
    if (formId) {
      await PrintHistory.deleteMany({ formId });
      await PrintTemplate.deleteMany({ formId });
      await Submission.deleteMany({ formId });
      await FormVersion.deleteMany({ formId });
      await Form.deleteMany({ _id: formId });
    }
    if (ownerId) {
      await User.deleteMany({ email: { $in: [ownerEmail, otherEmail] } });
    }
    await disconnectMongoDB();
  });

  it("enforces ownership/workspace isolation on print endpoints", async () => {
    const res = await request(app)
      .get(`/api/forms/${formId}/print-settings`)
      .set("Authorization", `Bearer ${otherToken}`);
    expect(res.status).toBe(403);
  });

  it("gets and updates print settings across paper sizes and field styles", async () => {
    const getRes = await request(app)
      .get(`/api/forms/${formId}/print-settings`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.paperSize).toBe("A4");

    const patchRes = await request(app)
      .patch(`/api/forms/${formId}/print-settings`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        paperSize: "Letter",
        orientation: "landscape",
        margins: { top: 12, right: 12, bottom: 12, left: 12 },
        fields: {
          f_name: { style: "char_boxes" },
          f_phone: { style: "digit_boxes" },
          f_dob: { style: "ddmmyyyy" },
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.paperSize).toBe("Letter");
    expect(patchRes.body.data.orientation).toBe("landscape");
    expect(patchRes.body.data.fields.f_name.style).toBe("char_boxes");
  });

  it("computes multi-page print preview pagination", async () => {
    const res = await request(app)
      .post(`/api/forms/${formId}/print-preview`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ mode: "blank" });
    expect(res.status).toBe(200);
    expect(res.body.data.pageCount).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(res.body.data.pages)).toBe(true);
  });

  it("exports sharp multi-page Blank PDF and Filled PDF with Unicode", async () => {
    const blankRes = await request(app)
      .post(`/api/forms/${formId}/pdf/export`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ mode: "blank" })
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(blankRes.status).toBe(200);
    expect(blankRes.headers["content-type"]).toContain("application/pdf");
    expect(blankRes.body.subarray(0, 5).toString()).toBe("%PDF-");

    const filledRes = await request(app)
      .post(`/api/forms/${formId}/pdf/export`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ mode: "filled", submissionId })
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(filledRes.status).toBe(200);
    expect(filledRes.body.subarray(0, 5).toString()).toBe("%PDF-");
    expect(filledRes.body.length).toBeGreaterThan(1000);
  });

  it("retrieves submission print payload and manages custom print templates + history", async () => {
    const subPrint = await request(app)
      .get(`/api/forms/${formId}/submissions/${submissionId}/print`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(subPrint.status).toBe(200);
    expect(subPrint.body.data.submission.data.f_name).toContain("Aarav");

    const createTpl = await request(app)
      .post(`/api/forms/${formId}/print-templates`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        name: "My A5 Custom Template",
        category: "Custom",
        printSettings: { paperSize: "A5", orientation: "portrait" },
      });
    expect(createTpl.status).toBe(201);
    templateId = createTpl.body.data.id;

    const listTpl = await request(app)
      .get(`/api/forms/${formId}/print-templates`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(listTpl.status).toBe(200);
    expect(listTpl.body.data.some((t: any) => t.id === templateId)).toBe(true);

    const patchTpl = await request(app)
      .patch(`/api/forms/${formId}/print-templates/${templateId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ name: "Updated A5 Template" });
    expect(patchTpl.status).toBe(200);

    const delTpl = await request(app)
      .delete(`/api/forms/${formId}/print-templates/${templateId}`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(delTpl.status).toBe(200);

    const histRes = await request(app)
      .get(`/api/forms/${formId}/print-history`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it("exports bulk submissions PDF, supports A3/A4/A5/Letter/Legal sizes & orientations, and blocks unauthorized downloads", async () => {
    const parsePdf = (res: any, cb: any) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    };

    // Unauthorized bulk export blocked
    const unauthBulk = await request(app)
      .post(`/api/forms/${formId}/pdf/export-bulk`)
      .set("Authorization", `Bearer ${otherToken}`)
      .send({ submissionIds: [submissionId] });
    expect(unauthBulk.status).toBe(403);

    // Bulk PDF export via print endpoint
    const bulkRes = await request(app)
      .post(`/api/forms/${formId}/pdf/export-bulk`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ submissionIds: [submissionId], includeRespondentInfo: true })
      .buffer(true)
      .parse(parsePdf);
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.headers["content-type"]).toContain("application/pdf");
    expect(bulkRes.body.subarray(0, 5).toString()).toBe("%PDF-");

    // Submissions export?format=pdf uses the printable renderer
    const subExportPdf = await request(app)
      .get(`/api/forms/${formId}/submissions/export`)
      .query({ format: "pdf", ids: submissionId })
      .set("Authorization", `Bearer ${ownerToken}`)
      .buffer(true)
      .parse(parsePdf);
    expect(subExportPdf.status).toBe(200);
    expect(subExportPdf.headers["content-type"]).toContain("application/pdf");
    expect(subExportPdf.body.subarray(0, 5).toString()).toBe("%PDF-");

    // Paper sizes & orientations smoke test
    for (const paperSize of ["A3", "A4", "A5", "Letter", "Legal"] as const) {
      const res = await request(app)
        .post(`/api/forms/${formId}/pdf/export`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({
          mode: "blank",
          printSettings: {
            paperSize,
            orientation: paperSize === "A5" ? "landscape" : "portrait",
          },
        })
        .buffer(true)
        .parse(parsePdf);
      expect(res.status).toBe(200);
      expect(res.body.subarray(0, 5).toString()).toBe("%PDF-");
    }
  });
});
