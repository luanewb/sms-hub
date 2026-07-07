import { HeroSmsProvider } from "./heroSmsProvider.js";
import { LocalSmsProvider } from "./localSmsProvider.js";
import type { SmsProvider } from "./smsProvider.js";

export type ProviderMode = "herosms" | "local";

export function getProviderMode(): ProviderMode {
  return process.env.SMS_PROVIDER === "herosms" ? "herosms" : "local";
}

export function createSmsProvider(): SmsProvider {
  if (getProviderMode() === "herosms") {
    return new HeroSmsProvider();
  }

  return new LocalSmsProvider();
}
