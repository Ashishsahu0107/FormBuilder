export interface PaymentFieldConfig {
  currency: string;
  amount: number;
  provider: "stripe" | "razorpay";
}
