import { ROLES, type Role } from "@/config/engine";

export function getRoleName(role: string): string {
  const found: Role | undefined = ROLES.find((item: Role): boolean => item.key === role);
  return found === undefined ? role : found.name;
}
