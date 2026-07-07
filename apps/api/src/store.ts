import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import type {
  Activation,
  AuthSession,
  PurchaseRecord,
  UserAccount,
  UserRole,
  UserStatus,
  Wallet
} from "./types.js";

type StoredActivation = Activation & {
  hiddenOtpCode: string;
  otpAvailableAt: string;
  refunded: boolean;
};

type State = {
  wallet: Wallet;
  activations: StoredActivation[];
  purchases: PurchaseRecord[];
  users: StoredUser[];
};

type StoredUser = UserAccount & {
  passwordHash: string;
  passwordSalt: string;
};

function initialBalance() {
  const parsed = Number(process.env.INITIAL_WALLET_BALANCE ?? "12.5");
  return Number.isFinite(parsed) && parsed >= 0 ? Number(parsed.toFixed(2)) : 0;
}

function createInitialState(): State {
  return {
    wallet: {
      balance: initialBalance(),
      currency: process.env.WALLET_CURRENCY ?? "USD"
    },
    activations: [],
    purchases: [],
    users: [createStoredUser({
      id: "admin-local",
      email: process.env.ADMIN_EMAIL ?? process.env.EXPO_PUBLIC_ADMIN_EMAIL ?? "admin@smsverifyhub.local",
      name: "Admin",
      password: process.env.ADMIN_PASSWORD ?? process.env.EXPO_PUBLIC_ADMIN_PASSWORD ?? "admin123",
      role: "admin"
    })]
  };
}

const dataDir = path.resolve(process.cwd(), "data");
const dataFile = path.join(dataDir, "state.json");

let state: State | null = null;

const authTokenTtlMs = 1000 * 60 * 60 * 24 * 7;

function cleanEmail(email: string) {
  return email.trim().toLowerCase();
}

function authSecret() {
  return process.env.AUTH_SECRET ?? "sms-verify-hub-local-dev-secret";
}

function signAuthPayload(payload: string) {
  return createHmac("sha256", authSecret()).update(payload).digest("base64url");
}

function issueAuthSession(user: StoredUser): AuthSession {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      exp: Date.now() + authTokenTtlMs
    })
  ).toString("base64url");

  return {
    user: publicUser(user),
    token: `${payload}.${signAuthPayload(payload)}`
  };
}

function verifyAuthSignature(payload: string, signature: string) {
  const expected = Buffer.from(signAuthPayload(payload));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  return {
    passwordHash: scryptSync(password, salt, 64).toString("hex"),
    passwordSalt: salt
  };
}

function verifyPassword(password: string, user: StoredUser) {
  const candidate = Buffer.from(hashPassword(password, user.passwordSalt).passwordHash, "hex");
  const actual = Buffer.from(user.passwordHash, "hex");
  return candidate.length === actual.length && timingSafeEqual(candidate, actual);
}

function createStoredUser(input: {
  id?: string;
  email: string;
  name: string;
  password: string;
  role?: UserRole;
  status?: UserStatus;
}): StoredUser {
  const password = hashPassword(input.password);
  return {
    id: input.id ?? nanoid(12),
    email: cleanEmail(input.email),
    name: input.name.trim(),
    role: input.role ?? "user",
    status: input.status ?? "active",
    createdAt: new Date().toISOString(),
    ...password
  };
}

function publicUser(user: StoredUser): UserAccount {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt
  };
}

function normalizeState(input: Partial<State>): State {
  const fallback = createInitialState();
  return {
    wallet: input.wallet ?? fallback.wallet,
    activations: input.activations ?? [],
    purchases: input.purchases ?? [],
    users: input.users?.length ? input.users : fallback.users
  };
}

async function loadState(): Promise<State> {
  if (state) return state;

  try {
    const raw = await readFile(dataFile, "utf8");
    state = normalizeState(JSON.parse(raw) as Partial<State>);
  } catch {
    state = createInitialState();
  }
  await saveState();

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
  state = createInitialState();
  await saveState();
}

export async function listUsers(): Promise<UserAccount[]> {
  const current = await loadState();
  return current.users
    .map(publicUser)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function authenticateUserToken(token: string): Promise<UserAccount | null> {
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !verifyAuthSignature(payload, signature)) {
    return null;
  }

  let parsed: { sub?: string; exp?: number };
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: string;
      exp?: number;
    };
  } catch {
    return null;
  }

  if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
    return null;
  }

  const current = await loadState();
  const user = current.users.find((account) => account.id === parsed.sub);
  if (!user || user.status === "disabled") {
    return null;
  }

  return publicUser(user);
}

export async function loginUser(input: { email: string; password: string }): Promise<AuthSession> {
  const current = await loadState();
  const user = current.users.find((account) => account.email === cleanEmail(input.email));
  if (!user || !verifyPassword(input.password, user)) {
    throw new Error("Email or password is incorrect");
  }
  if (user.status === "disabled") {
    throw new Error("Account disabled");
  }
  return issueAuthSession(user);
}

export async function registerUser(input: {
  email: string;
  name: string;
  password: string;
}): Promise<AuthSession> {
  const cleanName = input.name.trim();
  const email = cleanEmail(input.email);
  if (!cleanName || !email || !input.password) {
    throw new Error("Name, email, and password are required");
  }
  if (input.password.length < 6) {
    throw new Error("Password must be at least 6 characters");
  }

  const current = await loadState();
  if (current.users.some((account) => account.email === email)) {
    throw new Error("This email is already registered");
  }

  const user = createStoredUser({
    email,
    name: cleanName,
    password: input.password,
    role: "user"
  });
  current.users.unshift(user);
  await saveState();
  return issueAuthSession(user);
}

export async function toggleUserStatus(id: string): Promise<UserAccount | null> {
  const current = await loadState();
  const user = current.users.find((account) => account.id === id);
  if (!user) return null;
  user.status = user.status === "active" ? "disabled" : "active";
  await saveState();
  return publicUser(user);
}

export async function deleteUser(id: string): Promise<boolean> {
  const current = await loadState();
  const previousLength = current.users.length;
  current.users = current.users.filter((account) => account.id !== id);
  if (current.users.length === previousLength) return false;
  await saveState();
  return true;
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
    throw new Error("Insufficient balance");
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
