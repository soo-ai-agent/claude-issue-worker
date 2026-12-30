export class ApiError extends Error {
  status: number;
  reason: string;
  // 요청 한도가 풀리는 시각. GitHub 이 알려 주지 않았으면 null
  resetAt: string | null;

  constructor(
    status: number,
    method: string,
    path: string,
    reason = "",
    resetAt: string | null = null,
  ) {
    super(`${method} ${path} -> ${status}`);
    this.status = status;
    this.reason = reason;
    this.resetAt = resetAt;
  }
}

export class InputError extends Error {}

// 없는 것이 정상일 수 있는 요청에 쓴다. nullStatuses 로 실패하면 null 을, 다른 실패는 그대로 던진다
export async function getOrNull<T>(request: Promise<T>, nullStatuses: number[]): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && nullStatuses.includes(error.status)) {
      return null;
    }
    throw error;
  }
}
