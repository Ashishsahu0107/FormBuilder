import { Schema, model } from "mongoose";
import { v4 as uuidv4 } from "uuid";

export interface ISubscription {
  _id: string;
  userId: string;
  workspaceId: string;
  planId: string;
  billingCycle: "monthly" | "yearly";
  status: "active" | "trialing" | "cancelled" | "expired" | "past_due";
  amount: number;
  startDate: Date;
  endDate?: Date;
  trialEndsAt?: Date;
  cancelledAt?: Date;
  history: Array<{
    action: string;
    fromPlanId?: string;
    toPlanId?: string;
    date: Date;
    by?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>(
  {
    _id: { type: String, default: () => uuidv4() },
    userId: { type: String, ref: "User", required: true, index: true },
    workspaceId: { type: String, default: "default", index: true },
    planId: { type: String, ref: "Plan", required: true, index: true },
    billingCycle: {
      type: String,
      enum: ["monthly", "yearly"],
      default: "monthly",
    },
    status: {
      type: String,
      enum: ["active", "trialing", "cancelled", "expired", "past_due"],
      default: "active",
      index: true,
    },
    amount: { type: Number, default: 0 },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date },
    trialEndsAt: { type: Date },
    cancelledAt: { type: Date },
    history: {
      type: [
        {
          action: String,
          fromPlanId: String,
          toPlanId: String,
          date: { type: Date, default: Date.now },
          by: String,
        },
      ],
      default: [],
    },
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

SubscriptionSchema.index({ userId: 1, status: 1 });

export const Subscription = model<ISubscription>(
  "Subscription",
  SubscriptionSchema,
);
