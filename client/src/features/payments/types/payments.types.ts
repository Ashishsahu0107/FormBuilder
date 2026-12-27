export interface PaymentTransaction {
  id: string;
  userId?: string;
  amount: number;
  currency?: string;
  status: "success" | "pending" | "failed" | "refunded" | string;
  provider?: "stripe" | "razorpay" | string;
  createdAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  isActive?: boolean;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
  status: string;
  billingCycle?: "monthly" | "yearly";
  expiresAt?: string;
}
