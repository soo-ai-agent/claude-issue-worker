export interface RateLimit {
  rate: { remaining: number; limit: number };
}
