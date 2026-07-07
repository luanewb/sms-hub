export type ActivationStatus = "waiting" | "received" | "timeout" | "canceled";

export type Country = {
  code: string;
  name: string;
  flag: string;
  availableCount: number;
};

export type Service = {
  id: string;
  name: string;
  icon: string;
  countryCode: string;
  price: number;
  availableCount: number;
  estimatedWaitSeconds: number;
};

export type Wallet = {
  balance: number;
  currency: string;
};

export type Activation = {
  id: string;
  serviceId: string;
  countryCode: string;
  phoneNumber: string;
  status: ActivationStatus;
  otpCode: string | null;
  price: number;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
};
