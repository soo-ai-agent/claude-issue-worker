import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { HOME_PATH } from "@/config/paths";
import { saveTokenIfValid } from "@/lib/auth";

export interface SaveToken {
  readonly save: (token: string) => void;
  readonly isSaving: boolean;
  readonly error: Error | null;
}

export function useSaveToken(): SaveToken {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();

  function handleSuccess(): void {
    queryClient.clear();
    void navigate(HOME_PATH);
  }

  const saving: UseMutationResult<void, Error, string> = useMutation({ mutationFn: saveTokenIfValid, onSuccess: handleSuccess });

  function save(token: string): void {
    saving.mutate(token);
  }

  return { save: save, isSaving: saving.isPending, error: saving.error };
}
