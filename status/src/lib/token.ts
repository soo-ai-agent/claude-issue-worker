import { REPOSITORY } from "@/config/dashboard";
import { loadStoredText, removeStored, writeStored } from "@/lib/storage";

const TOKEN_KEY: string = `claude-dashboard-token:${REPOSITORY}`;

export function loadToken(): string {
  return loadStoredText(TOKEN_KEY);
}

export function saveToken(token: string): void {
  writeStored(TOKEN_KEY, token);
}

export function removeToken(): void {
  removeStored(TOKEN_KEY);
}
