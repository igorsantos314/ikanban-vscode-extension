export interface PaymentInput {
  amount: number;
  currency: string;
}

export interface Payment {
  id: string;
  amount: number;
  currency: string;
}
