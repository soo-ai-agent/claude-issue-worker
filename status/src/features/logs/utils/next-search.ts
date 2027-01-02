export function makeNextSearch(params: URLSearchParams, key: string, value: string): string {
  const next: URLSearchParams = new URLSearchParams(params);
  if (value === "") {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return `?${next.toString()}`;
}
