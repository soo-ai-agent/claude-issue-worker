import { ROLES, type Role, type RoleKey } from "@/config/engine";

/** 역할의 이름입니다. 다음 역할이 없으면(null) 사람 차례예요. */
export function roleName(key: RoleKey | null): string {
  return ROLES.find((role: Role): boolean => role.key === key)?.name ?? "사람";
}
