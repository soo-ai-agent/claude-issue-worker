import { redirect } from "react-router-dom";

import { TOKEN_PATH } from "@/config/paths";
import { api } from "@/lib/api-client";
import { loadToken, removeToken, saveToken } from "@/lib/token";
import type { Repository } from "@/types/github/repository";

/**
 * 토큰으로 이 저장소를 읽어 보고, 읽히면 저장합니다.
 *
 * @param token - 사람이 넣은 토큰.
 * @throws ApiError 토큰으로 저장소를 읽지 못했을 때. 앞서 저장한 토큰은 그대로 둡니다.
 */
export async function saveTokenIfValid(token: string): Promise<void> {
  const previousToken: string = loadToken();
  saveToken(token);
  try {
    await api.get<Repository>("");
  } catch (error) {
    if (previousToken === "") {
      removeToken();
    } else {
      saveToken(previousToken);
    }
    throw error;
  }
}

/**
 * 토큰이 없으면 화면을 그리기 전에 토큰 화면으로 보냅니다. 라우터의 loader 한 곳에서만 불러요.
 * 정적 사이트라 서버에 물어볼 로그인 상태가 없어, 이 브라우저에 토큰이 있는지만 봅니다.
 */
export function requireAuth(): Response | null {
  if (loadToken() === "") {
    return redirect(TOKEN_PATH);
  }
  return null;
}
