import { ROLES, type RoleKey } from "@/config/engine";

// 다음 역할이 없으면(null) 사람이 이어받는다
export function getRoleName(key: RoleKey | null): string {
  const role = ROLES.find((item) => item.key === key);
  return role?.name ?? "사람";
}
