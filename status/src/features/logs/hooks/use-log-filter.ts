import { useSearchParams } from "react-router-dom";

import { ROLES, type Role } from "@/config/engine";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseTargetKey } from "@/features/logs/utils/log-target";
import { makeNextSearch } from "@/features/logs/utils/search-with";

export const ALL_ROLES: string = "all";

export interface LogFilter {
  readonly role: string;
  readonly showPeriodic: boolean;
  readonly target: LogRowTarget | null;
  readonly makeSearch: (key: string, value: string | null) => string;
}

export function useLogFilter(): LogFilter {
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const roleParam: string | null = searchParams.get("role");
  const role: string = ROLES.find((found: Role): boolean => found.key === roleParam)?.key ?? ALL_ROLES;

  function makeSearch(key: string, value: string | null): string {
    return makeNextSearch(searchParams, key, value);
  }

  return {
    role: role,
    showPeriodic: searchParams.get("periodic") === "1",
    target: parseTargetKey(searchParams.get("target")),
    makeSearch: makeSearch,
  };
}
