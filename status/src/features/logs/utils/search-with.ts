export function searchWith(params: URLSearchParams, key: string, value: string | null): string {
  const next: URLSearchParams = new URLSearchParams(params);
  if (value === null) {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return `?${next.toString()}`;
}
