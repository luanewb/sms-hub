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

export type UserRole = "admin" | "user";

export type UserStatus = "active" | "disabled";

export type UserAccount = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
};

export type AuthSession = {
  user: UserAccount;
  token: string;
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

export type PurchaseRecord = {
  id: string;
  provider: "manual" | "google-play";
  productId: string;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "refunded";
  createdAt: string;
};

export type ProviderActivation = {
  phoneNumber: string;
  otpCode: string;
  availableAt: string;
  expiresAt: string;
};
