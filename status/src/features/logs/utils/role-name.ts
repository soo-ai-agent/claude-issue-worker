import { ROLES, type Role } from "@/config/engine";

/** 역할 키의 한국어 이름이에요. 모르는 키는 그대로 돌려줘요. */
export function roleName(role: string): string {
  return ROLES.find((found: Role): boolean => found.key === role)?.name ?? role;
}

/** 역할이 하는 일 한 줄이에요. 모르는 키는 null 이에요. */
export function roleAbout(role: string): string | null {
  return ROLES.find((found: Role): boolean => found.key === role)?.about ?? null;
}
