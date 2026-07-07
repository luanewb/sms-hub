import type { Activation, Country, Service, Wallet } from "./types";

const runtimeEnv =
  typeof process !== "undefined" && process.env ? process.env : undefined;

const API_URL =
  runtimeEnv?.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:4000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {})
    }
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

export const api = {
  apiUrl: API_URL,
  countries: () => request<Country[]>("/catalog/countries"),
  services: (countryCode: string) =>
    request<Service[]>(`/catalog/services?country=${encodeURIComponent(countryCode)}`),
  wallet: () => request<Wallet>("/wallet"),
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
