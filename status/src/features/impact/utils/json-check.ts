const SHA: RegExp = /^[0-9a-f]{40}$/;

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function isSha(value: unknown): value is string {
  return typeof value === "string" && SHA.test(value);
}
