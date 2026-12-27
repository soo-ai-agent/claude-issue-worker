import { REPOSITORY } from "@/config/dashboard";
import { readStored, removeStored, writeStored } from "@/lib/storage";

const TOKEN_KEY = `claude-dashboard-token:${REPOSITORY}`;

export function loadToken(): string {
  const token = readStored(TOKEN_KEY);
  if (token === null) {
    return "";
  }
  return token;
}

export function saveToken(token: string) {
  writeStored(TOKEN_KEY, token);
}

export function removeToken() {
  removeStored(TOKEN_KEY);
}
