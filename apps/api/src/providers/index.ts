import { HeroSmsProvider } from "./heroSmsProvider.js";
import { MockSmsProvider } from "./mockSmsProvider.js";
import type { SmsProvider } from "./smsProvider.js";

export function createSmsProvider(): SmsProvider {
  if (process.env.SMS_PROVIDER === "herosms") {
    return new HeroSmsProvider();
  }

  return new MockSmsProvider();
}
