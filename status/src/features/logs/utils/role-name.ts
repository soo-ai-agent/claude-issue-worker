import { ROLES, type Role } from "@/config/engine";

export function roleName(role: string): string {
  return ROLES.find((found: Role): boolean => found.key === role)?.name ?? role;
}

export function roleAbout(role: string): string | null {
  return ROLES.find((found: Role): boolean => found.key === role)?.about ?? null;
}
