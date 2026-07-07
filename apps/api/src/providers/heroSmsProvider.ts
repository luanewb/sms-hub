import type { Country, ProviderActivation, Service } from "../types.js";
import type { SmsProvider } from "./smsProvider.js";

export class HeroSmsProvider implements SmsProvider {
  async listCountries(): Promise<Country[]> {
    throw new Error("HeroSMS provider not configured");
  }

  async listServices(): Promise<Service[]> {
    throw new Error("HeroSMS provider not configured");
  }

  async createActivation(): Promise<ProviderActivation> {
    throw new Error("HeroSMS provider not configured");
  }

  async getActivationStatus(): Promise<"waiting" | "received" | "timeout"> {
    throw new Error("HeroSMS provider not configured");
  }

  async cancelActivation(): Promise<void> {
    throw new Error("HeroSMS provider not configured");
  }
}
