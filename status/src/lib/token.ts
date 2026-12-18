import { REPOSITORY } from "@/config/dashboard";

const TOKEN_KEY: string = `claude-dashboard-token:${REPOSITORY}`;

/**
 * 이 브라우저에 저장한 토큰을 읽습니다.
 *
 * @returns 토큰. 저장한 적이 없으면 빈 문자열.
 */
export function loadToken(): string {
  const token: string | null = localStorage.getItem(TOKEN_KEY);
  if (token === null) {
    return "";
  }
  return token;
}

export function saveToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
