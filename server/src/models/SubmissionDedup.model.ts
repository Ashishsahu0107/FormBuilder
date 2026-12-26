import mongoose, { Schema } from "mongoose";

export interface ISubmissionDedup {
  formId: string;
  keyType: "email" | "mobile";
  keyValue: string;
  submissionId?: string;
  createdAt: Date;
}

const submissionDedupSchema = new Schema<ISubmissionDedup>(
  {
    formId: { type: String, required: true },
    keyType: { type: String, enum: ["email", "mobile"], required: true },
    keyValue: { type: String, required: true },
    submissionId: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

submissionDedupSchema.index(
  { formId: 1, keyType: 1, keyValue: 1 },
  { unique: true },
);

export const SubmissionDedup = mongoose.model<ISubmissionDedup>(
  "SubmissionDedup",
  submissionDedupSchema,
);
