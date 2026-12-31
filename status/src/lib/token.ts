import { REPOSITORY } from "@/config/dashboard";
import { loadStoredText, removeStored, writeStored } from "@/lib/storage";

const TOKEN_KEY = `claude-dashboard-token:${REPOSITORY}`;

export function loadToken(): string {
  return loadStoredText(TOKEN_KEY);
}

export function saveToken(token: string) {
  writeStored(TOKEN_KEY, token);
}

export function removeToken() {
  removeStored(TOKEN_KEY);
}
