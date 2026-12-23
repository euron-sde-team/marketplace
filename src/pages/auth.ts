import { api } from "../api";
import { errText } from "../components/ui";
import type { User } from "../types";

export type AuthResult = { token: string; user: User };

export async function login(email: string, password: string): Promise<AuthResult> {
  try {
    return await api.post<AuthResult>("/auth/login", { email, password });
  } catch (e) {
    throw new Error(errText(e) || "Invalid credentials");
  }
}

export async function register(
  name: string,
  email: string,
  password: string,
  role: "buyer" | "seller" | "support"
): Promise<User> {
  try {
    return await api.post<User>("/auth/register", { name, email, password, role });
  } catch (e) {
    throw new Error(errText(e));
  }
}

export async function fetchMe(): Promise<User> {
  return api.get<User>("/auth/me");
}
