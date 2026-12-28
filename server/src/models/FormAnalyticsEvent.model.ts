import { Schema, model, Document } from "mongoose";

export interface IFormAnalyticsEvent extends Document {
  formId: string;
  workspaceId: string;
  visitorHash: string;
  sessionId?: string;
  eventType: "view" | "step" | "submit" | "abandon";
  stepIndex?: number;
  stepTitle?: string;
  device: "desktop" | "mobile" | "tablet";
  referrer: string;
  durationMs?: number;
  createdAt: Date;
}

const FormAnalyticsEventSchema = new Schema<IFormAnalyticsEvent>(
  {
    formId: { type: String, required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    visitorHash: { type: String, required: true, index: true },
    sessionId: { type: String, index: true },
    eventType: {
      type: String,
      enum: ["view", "step", "submit", "abandon"],
      required: true,
      index: true,
    },
    stepIndex: { type: Number },
    stepTitle: { type: String, maxlength: 160 },
    device: {
      type: String,
      enum: ["desktop", "mobile", "tablet"],
      default: "desktop",
    },
    referrer: { type: String, default: "direct", maxlength: 200 },
    durationMs: { type: Number, min: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

FormAnalyticsEventSchema.index({ formId: 1, createdAt: -1 });
FormAnalyticsEventSchema.index({ formId: 1, eventType: 1, visitorHash: 1 });
FormAnalyticsEventSchema.index({ workspaceId: 1, createdAt: -1 });
FormAnalyticsEventSchema.index({ formId: 1, sessionId: 1, eventType: 1, stepIndex: 1 });

export const FormAnalyticsEvent = model<IFormAnalyticsEvent>(
  "FormAnalyticsEvent",
  FormAnalyticsEventSchema,
);
