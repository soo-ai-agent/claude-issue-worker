import { useQueryClient } from "@tanstack/react-query";

import { removeToken } from "@/lib/token";

export function useRemoveToken(): () => void {
  const queryClient = useQueryClient();

  function remove() {
    removeToken();
    queryClient.clear();
  }

  return remove;
}
