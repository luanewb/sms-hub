import type { Country, ProviderActivation, Service } from "../types.js";

export type SmsProvider = {
  listCountries(): Promise<Country[]>;
  listServices(countryCode?: string): Promise<Service[]>;
  createActivation(input: {
    countryCode: string;
    serviceId: string;
  }): Promise<ProviderActivation>;
  getActivationStatus(input: {
    activationId: string;
  }): Promise<"waiting" | "received" | "timeout">;
  cancelActivation(input: { activationId: string }): Promise<void>;
};
