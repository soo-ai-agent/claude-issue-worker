import type { Loaded } from "@/features/skills/types/loaded";

export function makeLoaded<T>(isPending: boolean, isLoadingError: boolean, error: Error | null, data: T | undefined): Loaded<T> {
  if (isLoadingError && error !== null) {
    return { status: "error", error: error };
  }
  if (isPending || data === undefined) {
    return { status: "pending" };
  }
  return { status: "success", data: data };
}
