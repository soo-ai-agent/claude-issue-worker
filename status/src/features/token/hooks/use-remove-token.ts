import { useQueryClient } from "@tanstack/react-query";

import { removeToken } from "@/lib/token";

export function useRemoveToken(): () => void {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  function remove(): void {
    removeToken();
    queryClient.clear();
  }

  return remove;
}
