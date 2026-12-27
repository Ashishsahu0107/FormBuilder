import mongoose, { Schema } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export type UserRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "SUPPORT_ADMIN"
  | "FINANCE_ADMIN"
  | "FORM_BUILDER"
  | "APPROVER"
  | "VIEWER"
  | "USER";

export interface IUser {
  _id: string;
  email: string;
  password?: string;
  name: string;
  role: UserRole;
  workspaceId: string;
  planId?: string;
  isActive: boolean;
  isSuspended: boolean;
  isEmailVerified?: boolean;
  lastLoginAt?: Date;
  deletedAt?: Date;
  resetToken?: string;
  resetTokenExpiry?: Date;
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    _id: { type: String, default: () => uuidv4() },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    name: { type: String, required: true },
    role: {
      type: String,
      enum: [
        "SUPER_ADMIN",
        "ADMIN",
        "SUPPORT_ADMIN",
        "FINANCE_ADMIN",
        "FORM_BUILDER",
        "APPROVER",
        "VIEWER",
        "USER",
      ],
      default: "FORM_BUILDER",
    },
    workspaceId: { type: String, default: "default", index: true },
    planId: { type: String, ref: "Plan" },
    isActive: { type: Boolean, default: true },
    isSuspended: { type: Boolean, default: false, index: true },
    isEmailVerified: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    deletedAt: { type: Date },
    resetToken: { type: String },
    resetTokenExpiry: { type: Date },
    tokenVersion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: any, ret: any) => {
        ret.id = ret._id;
        delete ret._id;
        delete ret.password;
        delete ret.resetToken;
        delete ret.resetTokenExpiry;
        delete ret.__v;
      },
    },
  },
);

userSchema.index({ role: 1, isActive: 1, isSuspended: 1 });

export const User = mongoose.model<IUser>("User", userSchema);
