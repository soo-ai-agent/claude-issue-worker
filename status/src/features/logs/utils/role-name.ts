import { ROLES } from "@/config/engine";

export function getRoleName(role: string): string {
  const found = ROLES.find((item) => item.key === role);
  return found === undefined ? role : found.name;
}
