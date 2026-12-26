import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IFormDraft {
  _id: string;
  formId: string;
  formSlug: string;
  token: string;
  values: Record<string, unknown>;
  currentStep: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FormDraftSchema = new Schema<IFormDraft>(
  {
    _id: { type: String, default: () => uuidv4() },
    formId: { type: String, required: true, index: true },
    formSlug: { type: String, required: true, index: true },
    token: { type: String, required: true, unique: true, index: true },
    values: { type: Schema.Types.Mixed, default: {} },
    currentStep: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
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

// MongoDB TTL index to auto-delete expired drafts
FormDraftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const FormDraft = model<IFormDraft>("FormDraft", FormDraftSchema);
