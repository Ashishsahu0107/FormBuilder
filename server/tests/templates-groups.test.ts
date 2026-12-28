import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { connectMongoDB, disconnectMongoDB } from "../src/config/mongodb";
import { User } from "../src/models/User.model";
import { Form } from "../src/models/Form.model";
import { FormVersion } from "../src/models/FormVersion.model";
import { Template } from "../src/models/Template.model";
import { FieldGroup } from "../src/models/FieldGroup.model";

const app = createApp();

describe("Templates & Reusable Field Groups", () => {
  let userAId = "";
  let userAToken = "";
  let userBId = "";
  let userBToken = "";
  let createdTemplateId = "";
  let duplicatedTemplateId = "";
  let createdFormId = "";
  let createdGroupId = "";
  let duplicatedGroupId = "";

  beforeAll(async () => {
    await connectMongoDB();
    const ts = Date.now();

    const regA = await request(app).post("/api/auth/register").send({
      name: "Template Owner A",
      email: `tpl_a_${ts}@example.com`,
      password: "Password123!",
    });
    userAId = regA.body.data.user.id;
    userAToken = regA.body.data.token;

    const regB = await request(app).post("/api/auth/register").send({
      name: "Template User B",
      email: `tpl_b_${ts}@example.com`,
      password: "Password123!",
    });
    userBId = regB.body.data.user.id;
    userBToken = regB.body.data.token;
  });

  afterAll(async () => {
    if (createdFormId) {
      await FormVersion.deleteMany({ formId: createdFormId });
      await Form.deleteMany({ _id: createdFormId });
    }
    const tplIds = [createdTemplateId, duplicatedTemplateId].filter(Boolean);
    if (tplIds.length > 0) {
      await Template.deleteMany({ _id: { $in: tplIds } });
    }
    const grpIds = [createdGroupId, duplicatedGroupId].filter(Boolean);
    if (grpIds.length > 0) {
      await FieldGroup.deleteMany({ _id: { $in: grpIds } });
    }
    const userIds = [userAId, userBId].filter(Boolean);
    if (userIds.length > 0) {
      await User.deleteMany({ _id: { $in: userIds } });
    }
    await disconnectMongoDB();
  });

  it("saves, searches, edits, duplicates, and uses a private Form Template while preserving layout and remapping IDs", async () => {
    const sampleSchema = {
      id: "schema_orig",
      version: 1,
      title: "Intake Form",
      settings: {
        paperLayout: {
          enabled: true,
          paperSize: "Letter",
          orientation: "landscape",
          margins: { top: 20, right: 20, bottom: 20, left: 20 },
        },
        headingSettings: {
          alignment: "center",
          fontSize: 24,
          organization: "Acme Corp",
        },
      },
      sections: [
        {
          id: "sec_orig_1",
          title: "Page 1",
          fields: [
            {
              id: "fld_orig_1",
              type: "text",
              name: "full_name",
              label: "Full Name",
              required: true,
              layout: { xPct: 10, widthPct: 45, minHeight: 90 },
              liveDisplay: { inputStyle: "outlined", labelPosition: "top" },
              printDisplay: { displayStyle: "writing_line", boxCount: 12 },
              validation: [{ type: "minLength", value: 2, message: "Too short" }],
            },
          ],
        },
      ],
      logic: [
        {
          id: "logic_orig_1",
          conditions: [{ fieldId: "fld_orig_1", operator: "isNotEmpty" }],
          actions: [{ type: "show", targetId: "fld_orig_1" }],
        },
      ],
    };

    const createRes = await request(app)
      .post("/api/templates")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({
        title: "Private Intake Template",
        category: "Business",
        description: "Preserves Letter landscape layout",
        isPublic: false,
        isCustom: true,
        schema: sampleSchema,
      });

    expect(createRes.status).toBe(201);
    createdTemplateId = createRes.body.data.id;

    // Owner sees it in search; User B does NOT
    const listARes = await request(app)
      .get("/api/templates")
      .query({ search: "Private Intake" })
      .set("Authorization", `Bearer ${userAToken}`);
    expect(listARes.status).toBe(200);
    expect(
      listARes.body.data.some((t: any) => t.id === createdTemplateId),
    ).toBe(true);

    const listBRes = await request(app)
      .get("/api/templates")
      .query({ search: "Private Intake" })
      .set("Authorization", `Bearer ${userBToken}`);
    expect(listBRes.status).toBe(200);
    expect(
      listBRes.body.data.some((t: any) => t.id === createdTemplateId),
    ).toBe(false);

    // User B cannot edit, duplicate, use, or delete User A's private template
    const editB = await request(app)
      .patch(`/api/templates/${createdTemplateId}`)
      .set("Authorization", `Bearer ${userBToken}`)
      .send({ title: "Hijacked" });
    expect(editB.status).toBe(403);

    const useB = await request(app)
      .post(`/api/templates/${createdTemplateId}/use`)
      .set("Authorization", `Bearer ${userBToken}`)
      .send({ title: "Stolen Form" });
    expect(useB.status).toBe(403);

    const delB = await request(app)
      .delete(`/api/templates/${createdTemplateId}`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(delB.status).toBe(403);

    // Owner edits template
    const editA = await request(app)
      .patch(`/api/templates/${createdTemplateId}`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ title: "Private Intake Template v2", category: "HR" });
    expect(editA.status).toBe(200);
    expect(editA.body.data.title).toBe("Private Intake Template v2");
    expect(editA.body.data.category).toBe("HR");

    // Owner duplicates template
    const dupA = await request(app)
      .post(`/api/templates/${createdTemplateId}/duplicate`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(dupA.status).toBe(201);
    duplicatedTemplateId = dupA.body.data.id;
    expect(dupA.body.data.title).toContain("(Copy)");

    // Owner creates form from template and verifies preserved settings + fresh unique IDs
    const useA = await request(app)
      .post(`/api/templates/${createdTemplateId}/use`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ title: "Cloned Intake Form" });
    expect(useA.status).toBe(201);
    createdFormId = useA.body.data.id;

    const clonedSchema = useA.body.data.currentVersionId.schema;
    expect(clonedSchema.settings.paperLayout.paperSize).toBe("Letter");
    expect(clonedSchema.settings.paperLayout.orientation).toBe("landscape");
    expect(clonedSchema.settings.headingSettings.organization).toBe("Acme Corp");

    const clonedField = clonedSchema.sections[0].fields[0];
    expect(clonedField.id).not.toBe("fld_orig_1");
    expect(clonedField.layout).toEqual({
      xPct: 10,
      widthPct: 45,
      minHeight: 90,
    });
    expect(clonedField.liveDisplay.inputStyle).toBe("outlined");
    expect(clonedField.printDisplay.displayStyle).toBe("writing_line");
    expect(clonedSchema.logic[0].conditions[0].fieldId).toBe(clonedField.id);
    expect(clonedSchema.logic[0].actions[0].targetId).toBe(clonedField.id);
  });

  it("creates, lists, edits, duplicates, uses with unique IDs, deletes, and isolates Reusable Field Groups", async () => {
    const groupFields = [
      {
        id: "fld_grp_1",
        type: "email",
        name: "work_email",
        label: "Work Email",
        required: true,
        layout: { xPct: 0, widthPct: 50, minHeight: 80 },
        liveDisplay: { inputStyle: "filled" },
        printDisplay: { displayStyle: "rectangle_box" },
      },
      {
        id: "fld_grp_2",
        type: "phone",
        name: "work_phone",
        label: "Work Phone",
        required: false,
        layout: { xPct: 50, widthPct: 50, minHeight: 80 },
      },
    ];

    const createRes = await request(app)
      .post("/api/field-groups")
      .set("Authorization", `Bearer ${userAToken}`)
      .send({
        name: "Contact Block",
        description: "Email and phone side by side",
        fields: groupFields,
      });

    expect(createRes.status).toBe(201);
    createdGroupId = createRes.body.data.id;
    expect(createRes.body.data.fields).toHaveLength(2);

    // Isolation: User B cannot see or access User A's group
    const listB = await request(app)
      .get("/api/field-groups")
      .set("Authorization", `Bearer ${userBToken}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.some((g: any) => g.id === createdGroupId)).toBe(
      false,
    );

    const editB = await request(app)
      .patch(`/api/field-groups/${createdGroupId}`)
      .set("Authorization", `Bearer ${userBToken}`)
      .send({ name: "Hijacked Group" });
    expect(editB.status).toBe(403);

    const useB = await request(app)
      .post(`/api/field-groups/${createdGroupId}/use`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(useB.status).toBe(403);

    const delB = await request(app)
      .delete(`/api/field-groups/${createdGroupId}`)
      .set("Authorization", `Bearer ${userBToken}`);
    expect(delB.status).toBe(403);

    // Owner edits group
    const editA = await request(app)
      .patch(`/api/field-groups/${createdGroupId}`)
      .set("Authorization", `Bearer ${userAToken}`)
      .send({ name: "Corporate Contact Block" });
    expect(editA.status).toBe(200);
    expect(editA.body.data.name).toBe("Corporate Contact Block");

    // Owner uses group -> receives fresh unique field IDs with preserved configs
    const useA = await request(app)
      .post(`/api/field-groups/${createdGroupId}/use`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(useA.status).toBe(200);
    const returnedFields = useA.body.data.fields;
    expect(returnedFields).toHaveLength(2);
    expect(returnedFields[0].id).not.toBe("fld_grp_1");
    expect(returnedFields[1].id).not.toBe("fld_grp_2");
    expect(returnedFields[0].id).not.toBe(returnedFields[1].id);
    expect(returnedFields[0].layout).toEqual({
      xPct: 0,
      widthPct: 50,
      minHeight: 80,
    });
    expect(returnedFields[0].liveDisplay.inputStyle).toBe("filled");

    // Owner duplicates and deletes
    const dupA = await request(app)
      .post(`/api/field-groups/${createdGroupId}/duplicate`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(dupA.status).toBe(201);
    duplicatedGroupId = dupA.body.data.id;

    const delDup = await request(app)
      .delete(`/api/field-groups/${duplicatedGroupId}`)
      .set("Authorization", `Bearer ${userAToken}`);
    expect(delDup.status).toBe(200);
    duplicatedGroupId = "";
  });
});
