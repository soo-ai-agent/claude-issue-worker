import { ApiError } from "@/lib/api-error";

/** 예전 템플릿을 복사한 저장소인지 봅니다. 그 워크플로에는 mode 입력이 없어 GitHub 이 422 로 거절해요. */
export function isOldWorkflowError(error: Error): boolean {
  return error instanceof ApiError && error.status === 422 && error.reason.includes("Unexpected inputs");
}
