import { nanoid } from "nanoid";
import type { Country, ProviderActivation, Service } from "../types.js";
import type { SmsProvider } from "./smsProvider.js";

const countries: Country[] = [
  { code: "US", name: "United States", flag: "US", availableCount: 420 },
  { code: "GB", name: "United Kingdom", flag: "GB", availableCount: 180 },
  { code: "CA", name: "Canada", flag: "CA", availableCount: 156 },
  { code: "DE", name: "Germany", flag: "DE", availableCount: 92 },
  { code: "VN", name: "Vietnam", flag: "VN", availableCount: 74 }
];

const serviceNames = [
  ["google", "Google", "G"],
  ["telegram", "Telegram", "T"],
  ["whatsapp", "WhatsApp", "W"],
  ["facebook", "Facebook", "F"],
  ["instagram", "Instagram", "I"],
  ["microsoft", "Microsoft", "M"]
] as const;

const priceBaseByCountry: Record<string, number> = {
  US: 0.72,
  GB: 0.66,
  CA: 0.61,
  DE: 0.58,
  VN: 0.35
};

const serviceMultiplier: Record<string, number> = {
  google: 1.2,
  telegram: 1,
  whatsapp: 1.35,
  facebook: 0.9,
  instagram: 1.05,
  microsoft: 1.1
};

function buildServices(): Service[] {
  return countries.flatMap((country, countryIndex) =>
    serviceNames.map(([id, name, icon], serviceIndex) => ({
      id,
      name,
      icon,
      countryCode: country.code,
      price: Number(
        (priceBaseByCountry[country.code] * serviceMultiplier[id]).toFixed(2)
      ),
      availableCount: Math.max(8, country.availableCount - serviceIndex * 17),
      estimatedWaitSeconds: 8 + countryIndex * 3 + serviceIndex
    }))
  );
}

const services = buildServices();

export class MockSmsProvider implements SmsProvider {
  async listCountries(): Promise<Country[]> {
    return countries;
  }

  async listServices(countryCode?: string): Promise<Service[]> {
    if (!countryCode) return services;
    return services.filter((service) => service.countryCode === countryCode);
  }

  async createActivation(): Promise<ProviderActivation> {
    const now = Date.now();
    const phoneNumber = `+1 555 ${String(Math.floor(100 + Math.random() * 899))} ${String(
      Math.floor(1000 + Math.random() * 8999)
    )}`;
    const otpCode = String(Math.floor(100000 + Math.random() * 899999));

    return {
      phoneNumber,
      otpCode,
      availableAt: new Date(now + 8000).toISOString(),
      expiresAt: new Date(now + 20 * 60 * 1000).toISOString()
    };
  }

  async getActivationStatus(): Promise<"waiting" | "received" | "timeout"> {
    return "waiting";
  }

  async cancelActivation(input: { activationId: string }): Promise<void> {
    if (!input.activationId) {
      throw new Error(`Invalid mock activation ${nanoid()}`);
    }
  }
}
