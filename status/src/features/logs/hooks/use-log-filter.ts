import { useSearchParams } from "react-router-dom";

import { ROLES, type Role } from "@/config/engine";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseTargetKey } from "@/features/logs/utils/log-target";
import { searchWith } from "@/features/logs/utils/search-with";

/** 「전체」 탭의 role 값입니다. 주소에 role 이 없거나 모르는 값이면 이 값이에요. */
export const ALL_ROLES: string = "all";

/** 로그 목록을 무엇으로 거르는지입니다. 새로 고쳐도 남게 주소에 둬요. */
export interface LogFilter {
  // 역할 키. 「전체」면 ALL_ROLES
  readonly role: string;
  // 「전체」에서 착수·지켜보기·정리를 함께 보는지
  readonly showPeriodic: boolean;
  // 이 대상의 로그만 볼 때. 아니면 null
  readonly target: LogRowTarget | null;
  // 지금 주소의 검색어에서 key 하나만 바꾼 "?…". value 가 null 이면 지워요
  readonly searchWith: (key: string, value: string | null) => string;
}

export function useLogFilter(): LogFilter {
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const roleParam: string | null = searchParams.get("role");
  const role: string = ROLES.find((found: Role): boolean => found.key === roleParam)?.key ?? ALL_ROLES;

  function searchWithKey(key: string, value: string | null): string {
    return searchWith(searchParams, key, value);
  }

  return {
    role: role,
    // 몇 분마다 도는 역할은 「전체」에서 기본으로 숨겨 일꾼·테스터·리뷰어 실행이 묻히지 않게 해요
    showPeriodic: searchParams.get("periodic") === "1",
    target: parseTargetKey(searchParams.get("target")),
    searchWith: searchWithKey,
  };
}
