export const NO_RESPONSE_STATUS = 0;

export class ApiError extends Error {
  status: number;
  reason: string;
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
