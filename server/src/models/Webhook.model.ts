import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IWebhook {
  _id: string;
  formId: string;
  workspaceId: string;
  url: string;
  events: string[];
  secret: string;
  enabled: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const WebhookSchema = new Schema<IWebhook>(
  {
    _id: { type: String, default: () => uuidv4() },
    formId: { type: String, required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    url: { type: String, required: true },
    events: { type: [String], default: ["submission.created"] },
    secret: { type: String, required: true },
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
        if (ret.secret && typeof ret.secret === "string") {
          ret.secretPreview = `${ret.secret.slice(0, 8)}••••${ret.secret.slice(-4)}`;
          delete ret.secret;
        }
      },
    },
  },
);

export const Webhook = model<IWebhook>("Webhook", WebhookSchema);

export interface IWebhookLog {
  _id: string;
  webhookId: string;
  formId: string;
  submissionId?: string;
  eventId: string;
  event: string;
  status: "pending" | "success" | "failed";
  statusCode?: number;
  attempt: number;
  idempotencyKey: string;
  payload?: Record<string, unknown>;
  responseBody?: string;
  error?: string;
  createdAt: Date;
}

const WebhookLogSchema = new Schema<IWebhookLog>(
  {
    _id: { type: String, default: () => uuidv4() },
    webhookId: { type: String, required: true, index: true },
    formId: { type: String, required: true, index: true },
    submissionId: { type: String, default: "" },
    eventId: { type: String, default: () => uuidv4() },
    event: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "success", "failed"],
      default: "pending",
    },
    statusCode: { type: Number },
    attempt: { type: Number, default: 1 },
    idempotencyKey: { type: String, required: true, index: true },
    payload: { type: Schema.Types.Mixed },
    responseBody: { type: String },
    error: { type: String },
  },
  { timestamps: true },
);

WebhookLogSchema.index({ formId: 1, createdAt: -1 });

export const WebhookLog = model<IWebhookLog>("WebhookLog", WebhookLogSchema);
