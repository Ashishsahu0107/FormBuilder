import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IEmailAutomation {
  _id: string;
  formId: string;
  name: string;
  trigger: "submission" | "conditional";
  recipientType: "owner" | "respondent" | "custom";
  recipientFieldId?: string;
  customEmail?: string;
  subject: string;
  bodyTemplate: string;
  conditionFieldId?: string;
  conditionOperator?: string;
  conditionValue?: string;
  delayMinutes: number;
  enabled: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailAutomationSchema = new Schema<IEmailAutomation>(
  {
    _id: { type: String, default: () => uuidv4() },
    formId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    trigger: {
      type: String,
      enum: ["submission", "conditional"],
      default: "submission",
    },
    recipientType: {
      type: String,
      enum: ["owner", "respondent", "custom"],
      default: "respondent",
    },
    recipientFieldId: { type: String },
    customEmail: { type: String },
    subject: { type: String, required: true },
    bodyTemplate: { type: String, required: true },
    conditionFieldId: { type: String },
    conditionOperator: { type: String },
    conditionValue: { type: String },
    delayMinutes: { type: Number, default: 0 },
    enabled: { type: Boolean, default: true },
    createdBy: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: any, ret: any) => {
        ret.id = ret._id;
        delete ret._id;
      },
    },
  },
);

export const EmailAutomation = model<IEmailAutomation>(
  "EmailAutomation",
  EmailAutomationSchema,
);

export interface IEmailLog {
  _id: string;
  automationId: string;
  formId: string;
  submissionId: string;
  to: string;
  subject: string;
  status: "sent" | "failed" | "queued";
  attempt: number;
  error?: string;
  createdAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    _id: { type: String, default: () => uuidv4() },
    automationId: { type: String, required: true, index: true },
    formId: { type: String, required: true, index: true },
    submissionId: { type: String, required: true },
    to: { type: String, required: true },
    subject: { type: String, required: true },
    status: {
      type: String,
      enum: ["sent", "failed", "queued"],
      default: "queued",
    },
    attempt: { type: Number, default: 1 },
    error: { type: String },
  },
  { timestamps: true },
);

EmailLogSchema.index({ formId: 1, createdAt: -1 });

export const EmailLog = model<IEmailLog>("EmailLog", EmailLogSchema);
