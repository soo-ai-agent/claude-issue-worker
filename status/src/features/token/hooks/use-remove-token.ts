import { useQueryClient } from "@tanstack/react-query";

import { removeToken } from "@/lib/token";

/** 이 브라우저에 저장한 토큰을 지우고, 그 토큰으로 읽어 둔 내용도 버리는 함수를 돌려줍니다. */
export function useRemoveToken(): () => void {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function remove(): void {
    removeToken();
    queryClient.clear();
  }

  return remove;
}
