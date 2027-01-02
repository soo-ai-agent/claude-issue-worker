export const NO_RESPONSE_STATUS: number = 0;

export class ApiError extends Error {
  status: number;
  reason: string;
  resetAt: string;

  constructor(status: number, method: string, path: string, reason: string = "", resetAt: string = "") {
    super(`${method} ${path} -> ${status}`);
    this.status = status;
    this.reason = reason;
    this.resetAt = resetAt;
  }
}

export class InputError extends Error {}

export async function getOrNull<T>(request: Promise<T>, nullStatuses: readonly number[]): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && nullStatuses.includes(error.status)) {
      return null;
    }
    throw error;
  }
}
