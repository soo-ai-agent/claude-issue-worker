export class ApiError extends Error {
  readonly status: number;
  readonly reason: string;

  constructor(status: number, method: string, path: string, reason: string = "") {
    super(`${method} ${path} -> ${status}`);
    this.status = status;
    this.reason = reason;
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
