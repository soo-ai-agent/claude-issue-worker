import { type UseMutationResult, useMutation } from "@tanstack/react-query";

import { type Bundle, exportBundle } from "@/lib/github/setup";

/** 설정 파일과 .mcp.json 을 구성 묶음 하나로 읽어 옵니다. */
export function useExportBundle(): UseMutationResult<Bundle, Error, void> {
  return useMutation({ mutationFn: exportBundle });
}
