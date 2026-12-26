import type { Loaded } from "@/features/skills/types/loaded";

/**
 * 조회 결과에서 읽은 네 값을 상태 하나로 바꿉니다.
 *
 * @param isPending - 아직 받은 값이 없다(읽지 않는 조회도 여기에 든다).
 * @param isLoadingError - 한 번도 받지 못하고 실패했다.
 */
export function loadedOf<T>(isPending: boolean, isLoadingError: boolean, error: Error | null, data: T | undefined): Loaded<T> {
  if (isLoadingError && error !== null) {
    return { status: "error", error: error };
  }
  if (isPending || data === undefined) {
    return { status: "pending" };
  }
  return { status: "success", data: data };
}
