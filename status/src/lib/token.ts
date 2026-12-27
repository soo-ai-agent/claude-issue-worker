// GitHub 토큰을 이 브라우저에만 저장한다. 저장소마다 따로 둔다
import { REPOSITORY } from "@/config/dashboard";
import { readStored, removeStored, writeStored } from "@/lib/storage";

const TOKEN_KEY = `claude-dashboard-token:${REPOSITORY}`;

export function loadToken(): string {
  return readStored(TOKEN_KEY) ?? "";
}

export function saveToken(token: string) {
  writeStored(TOKEN_KEY, token);
}

export function removeToken() {
  removeStored(TOKEN_KEY);
}
