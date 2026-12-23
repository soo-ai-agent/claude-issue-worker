import { REPOSITORY } from "@/config/dashboard";
import { readStored, removeStored, writeStored } from "@/lib/storage";

const TOKEN_KEY: string = `claude-dashboard-token:${REPOSITORY}`;

/**
 * 이 브라우저에 저장한 토큰을 읽습니다.
 *
 * @returns 토큰. 저장한 적이 없으면 빈 문자열.
 */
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
