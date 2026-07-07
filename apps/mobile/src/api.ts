import type { Activation, AuthSession, Country, Service, UserAccount, Wallet } from "./types";

const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:4000";

let authToken: string | null = null;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options?.headers ?? {})
    }
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const api = {
  apiUrl: API_URL,
  setAuthToken: (token: string | null) => {
    authToken = token;
  },
  countries: () => request<Country[]>("/catalog/countries"),
  services: (countryCode: string) =>
    request<Service[]>(`/catalog/services?country=${encodeURIComponent(countryCode)}`),
  wallet: () => request<Wallet>("/wallet"),
  login: (input: { email: string; password: string }) =>
    request<AuthSession>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  register: (input: { name: string; email: string; password: string }) =>
    request<AuthSession>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  users: () => request<UserAccount[]>("/admin/users"),
  toggleUserStatus: (id: string) =>
    request<UserAccount>(`/admin/users/${id}/toggle-status`, {
      method: "POST"
    }),
  deleteUser: (id: string) =>
    request<void>(`/admin/users/${id}`, {
      method: "DELETE"
    }),
  activations: () => request<Activation[]>("/activations"),
  activation: (id: string) => request<Activation>(`/activations/${id}`),
  createActivation: (input: { countryCode: string; serviceId: string }) =>
    request<Activation>("/activations", {
      method: "POST",
      body: JSON.stringify(input)
    }),
  cancelActivation: (id: string) =>
    request<Activation>(`/activations/${id}/cancel`, {
      method: "POST"
    })
};
