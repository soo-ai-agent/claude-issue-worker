import { ROLES } from "@/config/engine";

export function getRoleName(role: string): string {
  return ROLES.find((found) => found.key === role)?.name ?? role;
}

export function findRoleAbout(role: string): string | null {
  return ROLES.find((found) => found.key === role)?.about ?? null;
}
