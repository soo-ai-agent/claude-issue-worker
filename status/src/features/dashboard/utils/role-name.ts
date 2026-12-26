import { ROLES, type Role, type RoleKey } from "@/config/engine";

export function getRoleName(key: RoleKey | null): string {
  return ROLES.find((role: Role): boolean => role.key === key)?.name ?? "사람";
}
