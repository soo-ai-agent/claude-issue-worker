import { REPOSITORY } from "@/config/dashboard";
import { readStored, removeStored, writeStored } from "@/lib/storage";

const TOKEN_KEY: string = `claude-dashboard-token:${REPOSITORY}`;

export function loadToken(): string {
  const token: string | null = readStored(TOKEN_KEY);
  if (token === null) {
    return "";
  }
  return token;
}

export function saveToken(token: string): void {
  writeStored(TOKEN_KEY, token);
}

export function removeToken(): void {
  removeStored(TOKEN_KEY);
}
