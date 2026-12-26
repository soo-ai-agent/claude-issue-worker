export interface RateLimit {
  readonly rate: { readonly remaining: number; readonly limit: number };
}
