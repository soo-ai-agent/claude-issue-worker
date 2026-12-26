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
