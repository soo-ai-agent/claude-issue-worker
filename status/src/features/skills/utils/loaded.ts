import type { Loaded } from "@/features/skills/types/loaded";

interface QueryResult<T> {
  isPending: boolean;
  isLoadingError: boolean;
  error: Error | null;
  data: T | undefined;
}

export function makeLoaded<T>(query: QueryResult<T>): Loaded<T> {
  const { isPending, isLoadingError, error, data }: QueryResult<T> = query;
  if (isLoadingError && error !== null) {
    return { status: "error", error };
  }
  if (isPending || data === undefined) {
    return { status: "pending" };
  }
  return { status: "success", data };
}
