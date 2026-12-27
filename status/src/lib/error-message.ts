// GitHub 요청이 왜 실패했는지 가려내고, 화면에 보일 문장으로 바꾼다
import { ApiError, InputError } from "@/lib/api-error";

// 요청은 닿았지만 값이나 상태가 맞지 않아 GitHub 이 받지 않은 것
const REFUSAL_STATUSES = [405, 409, 422];

export function isRateLimit(error: Error): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.status === 429) {
    return true;
  }
  // 권한이 없을 때도 403 이 오므로 이유까지 본다. 예: "API rate limit exceeded"
  return error.status === 403 && /rate limit/i.test(error.reason);
}

export function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function isNoAccess(error: Error | null): boolean {
  if (!(error instanceof ApiError) || isRateLimit(error)) {
    return false;
  }
  return error.status === 403 || error.status === 404;
}

export function isRefusal(error: Error): boolean {
  if (error instanceof InputError) {
    return true;
  }
  return error instanceof ApiError && REFUSAL_STATUSES.includes(error.status);
}

// 보는 사람 탓이 아니라 GitHub 쪽에서 난 실패인지
export function isServerFailure(error: Error): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  // 0 은 GitHub 에 닿지 못한 것이고, 401 은 토큰이 맞지 않은 것이다
  if (error.status === 0 || error.status === 401) {
    return false;
  }
  const hasOtherCause = isRateLimit(error) || isNoAccess(error) || isRefusal(error);
  return !hasOtherCause;
}

export function getErrorMessage(error: Error): string {
  if (error instanceof InputError) {
    return error.message;
  }
  if (!(error instanceof ApiError)) {
    return `화면을 그리지 못했어요: ${error.message}`;
  }
  if (error.status === 0) {
    return "GitHub 에 닿지 못했어요. 네트워크를 확인해 주세요.";
  }
  if (error.status === 401) {
    return "토큰이 맞지 않아요.";
  }
  if (isRateLimit(error)) {
    return "GitHub 요청 한도에 닿았어요. 몇 분 뒤 다시 열어 주세요.";
  }
  if (isNoAccess(error)) {
    return `토큰에 권한이 없거나 대상이 없어요 (${error.status}).`;
  }
  if (isRefusal(error)) {
    return `GitHub 이 거절했어요 (${error.status}): ${error.reason || "이유를 받지 못했어요"}`;
  }
  return `GitHub 이 요청을 처리하지 못했어요 (${error.status}). 잠시 뒤 다시 해 주세요.`;
}
