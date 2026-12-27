import { ROLES, type RoleKey } from "@/config/engine";

export function getRoleName(key: RoleKey | null): string {
  return ROLES.find((role) => role.key === key)?.name ?? "사람";
}
