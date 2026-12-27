import { ApiError, InputError } from "@/lib/api-error";

const REFUSAL_STATUSES: number[] = [405, 409, 422];

export function isRateLimit(error: Error): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 429 || (error.status === 403 && /rate limit/i.test(error.reason)))
  );
}

export function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function isNoAccess(error: Error | null): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 403 || error.status === 404) &&
    !isRateLimit(error)
  );
}

export function isRefusal(error: Error): boolean {
  return (
    error instanceof InputError ||
    (error instanceof ApiError && REFUSAL_STATUSES.includes(error.status))
  );
}

export function isServerFailure(error: Error): boolean {
  return (
    error instanceof ApiError &&
    error.status !== 0 &&
    error.status !== 401 &&
    !isRateLimit(error) &&
    !isNoAccess(error) &&
    !isRefusal(error)
  );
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
