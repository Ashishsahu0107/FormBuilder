import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IPlan {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  limits: {
    maxForms: number; // -1 for unlimited
    maxSubmissions: number; // -1 for unlimited
    maxStorageMB: number;
    maxTeamMembers: number;
  };
  features: string[];
  trialDays: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PlanSchema = new Schema<IPlan>(
  {
    _id: { type: String, default: () => uuidv4() },
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String },
    monthlyPrice: { type: Number, required: true, default: 0 },
    yearlyPrice: { type: Number, required: true, default: 0 },
    currency: { type: String, default: "USD" },
    limits: {
      maxForms: { type: Number, default: 5 },
      maxSubmissions: { type: Number, default: 100 },
      maxStorageMB: { type: Number, default: 100 },
      maxTeamMembers: { type: Number, default: 1 },
    },
    features: { type: [String], default: [] },
    trialDays: { type: Number, default: 14 },
    isActive: { type: Boolean, default: true },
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

export const Plan = model<IPlan>("Plan", PlanSchema);
