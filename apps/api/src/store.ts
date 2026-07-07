import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import type { Activation, PurchaseRecord, Wallet } from "./types.js";

type StoredActivation = Activation & {
  hiddenOtpCode: string;
  otpAvailableAt: string;
  refunded: boolean;
};

type State = {
  wallet: Wallet;
  activations: StoredActivation[];
  purchases: PurchaseRecord[];
};

const initialState: State = {
  wallet: { balance: 12.5, currency: "USD" },
  activations: [],
  purchases: [
    {
      id: "demo-credit-pack",
      provider: "demo",
      productId: "demo_credits_1250",
      amount: 12.5,
      currency: "USD",
      status: "paid",
      createdAt: new Date().toISOString()
    }
  ]
};

const dataDir = path.resolve(process.cwd(), "data");
const dataFile = path.join(dataDir, "state.json");

let state: State | null = null;

async function loadState(): Promise<State> {
  if (state) return state;

  try {
    const raw = await readFile(dataFile, "utf8");
    state = JSON.parse(raw) as State;
  } catch {
    state = initialState;
    await saveState();
  }

  return state;
}

async function saveState() {
  if (!state) return;
  await mkdir(dataDir, { recursive: true });
  await writeFile(dataFile, JSON.stringify(state, null, 2), "utf8");
}

function publicActivation(activation: StoredActivation): Activation {
  return {
    ...activation,
    otpCode: activation.status === "received" ? activation.hiddenOtpCode : null
  };
}

function refreshActivation(activation: StoredActivation): StoredActivation {
  if (activation.status !== "waiting") return activation;

  const now = Date.now();
  const expiresAt = new Date(activation.expiresAt).getTime();
  const otpAvailableAt = new Date(activation.otpAvailableAt).getTime();

  if (now >= expiresAt) {
    return {
      ...activation,
      status: "timeout",
      updatedAt: new Date().toISOString()
    };
  }

  if (now >= otpAvailableAt) {
    return {
      ...activation,
      status: "received",
      otpCode: activation.hiddenOtpCode,
      updatedAt: new Date().toISOString()
    };
  }

  return activation;
}

export async function resetStoreForTests() {
  state = {
    wallet: { ...initialState.wallet },
    activations: [],
    purchases: [...initialState.purchases]
  };
  await saveState();
}

export async function getWallet(): Promise<Wallet> {
  const current = await loadState();
  return current.wallet;
}

export async function listActivations(): Promise<Activation[]> {
  const current = await loadState();
  current.activations = current.activations.map(refreshActivation);
  await saveState();
  return current.activations
    .map(publicActivation)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function getActivation(id: string): Promise<Activation | null> {
  const current = await loadState();
  const index = current.activations.findIndex((activation) => activation.id === id);
  if (index < 0) return null;
  current.activations[index] = refreshActivation(current.activations[index]);
  await saveState();
  return publicActivation(current.activations[index]);
}

export async function createActivationRecord(input: {
  serviceId: string;
  countryCode: string;
  phoneNumber: string;
  hiddenOtpCode: string;
  otpAvailableAt: string;
  expiresAt: string;
  price: number;
}): Promise<Activation> {
  const current = await loadState();
  if (current.wallet.balance < input.price) {
    throw new Error("Insufficient demo balance");
  }

  current.wallet.balance = Number((current.wallet.balance - input.price).toFixed(2));
  const now = new Date().toISOString();
  const activation: StoredActivation = {
    id: nanoid(12),
    serviceId: input.serviceId,
    countryCode: input.countryCode,
    phoneNumber: input.phoneNumber,
    status: "waiting",
    otpCode: null,
    hiddenOtpCode: input.hiddenOtpCode,
    otpAvailableAt: input.otpAvailableAt,
    price: input.price,
    expiresAt: input.expiresAt,
    createdAt: now,
    updatedAt: now,
    refunded: false
  };

  current.activations.push(activation);
  await saveState();
  return publicActivation(activation);
}

export async function cancelActivation(id: string): Promise<Activation | null> {
  const current = await loadState();
  const index = current.activations.findIndex((activation) => activation.id === id);
  if (index < 0) return null;

  const activation = refreshActivation(current.activations[index]);
  if (activation.status === "received") {
    throw new Error("Received activations cannot be canceled");
  }

  if (!activation.refunded) {
    current.wallet.balance = Number((current.wallet.balance + activation.price).toFixed(2));
  }

  current.activations[index] = {
    ...activation,
    status: "canceled",
    refunded: true,
    updatedAt: new Date().toISOString()
  };
  await saveState();
  return publicActivation(current.activations[index]);
}
