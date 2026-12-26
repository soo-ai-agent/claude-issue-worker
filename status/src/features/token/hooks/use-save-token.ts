import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { HOME_PATH } from "@/config/paths";
import { saveTokenIfValid } from "@/lib/auth";

export interface SaveToken {
  readonly save: (token: string) => void;
  readonly isSaving: boolean;
  // 저장하지 못했으면 그 오류. 화면이 오류 문장 함수로 문장을 고른다
  readonly error: Error | null;
}

/** 토큰으로 저장소를 읽어 보고, 읽히면 저장한 뒤 홈으로 갑니다. */
export function useSaveToken(): SaveToken {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();

  function handleSuccess(): void {
    // 앞선 토큰으로 읽은 내용과 오류를 버린다
    queryClient.clear();
    void navigate(HOME_PATH);
  }

  const saving: UseMutationResult<void, Error, string> = useMutation({ mutationFn: saveTokenIfValid, onSuccess: handleSuccess });

  function save(token: string): void {
    saving.mutate(token);
  }

  return { save: save, isSaving: saving.isPending, error: saving.error };
}
