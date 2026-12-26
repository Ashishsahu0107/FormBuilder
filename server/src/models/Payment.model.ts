import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface IPayment {
  _id: string;
  userId: string;
  workspaceId: string;
  subscriptionId?: string;
  provider: "stripe" | "razorpay";
  providerPaymentId?: string;
  providerEventId?: string;
  amount: number;
  currency: string;
  status: "success" | "pending" | "failed" | "refunded";
  invoiceNumber: string;
  refundedAmount: number;
  refundedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    _id: { type: String, default: () => uuidv4() },
    userId: { type: String, ref: "User", required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    subscriptionId: { type: String, ref: "Subscription" },
    provider: {
      type: String,
      enum: ["stripe", "razorpay"],
      default: "stripe",
    },
    providerPaymentId: { type: String },
    providerEventId: { type: String, unique: true, sparse: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "USD" },
    status: {
      type: String,
      enum: ["success", "pending", "failed", "refunded"],
      default: "pending",
      index: true,
    },
    invoiceNumber: { type: String, required: true, unique: true },
    refundedAmount: { type: Number, default: 0 },
    refundedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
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

PaymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = model<IPayment>("Payment", PaymentSchema);
