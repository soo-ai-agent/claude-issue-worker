import { api } from "@/api/common/client";
import { loadToken, removeToken, saveToken } from "@/lib/token";
import type { Repository } from "@/types/github";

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
