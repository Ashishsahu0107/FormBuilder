import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IFieldGroup {
  _id: string;
  name: string;
  description?: string;
  fields: Record<string, unknown>[];
  usageCount: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const fieldGroupSchema = new Schema<IFieldGroup>(
  {
    _id: { type: String, default: () => uuidv4() },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500 },
    fields: { type: Schema.Types.Mixed, required: true, default: () => [] },
    usageCount: { type: Number, default: 0 },
    createdBy: { type: String, ref: "User", required: true, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: unknown, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret._id;
      },
    },
  },
);

fieldGroupSchema.index({ createdBy: 1, updatedAt: -1 });

export const FieldGroup = mongoose.model<IFieldGroup>(
  "FieldGroup",
  fieldGroupSchema,
);
