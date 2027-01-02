import type { Loaded } from "@/features/skills/types";

type QueryResult<T> = { isPending: true; isLoadingError: false } | { isPending: false; isLoadingError: true; error: Error } | { isPending: false; isLoadingError: false; data: T };

export function makeLoaded<T>(query: QueryResult<T>): Loaded<T> {
  if (query.isPending) {
    return { status: "pending" };
  }
  if (query.isLoadingError) {
    return { status: "error", error: query.error };
  }
  return { status: "success", data: query.data };
}
