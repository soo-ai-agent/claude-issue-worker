import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// 엔진(shared/impact.js)이 싣는 수보다 작게 잡으면 표를 통째로 버리게 된다
const MAX_FILES: number = 400;
const MAX_UNRESOLVED: number = 20;
const MAX_HOPS: number = 100;
const MAX_REASONS: number = 20;
const SHA: RegExp = /^[0-9a-f]{40}$/;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readList<T>(value: unknown, max: number, isItem: (item: Json) => boolean): readonly T[] | null {
  if (!Array.isArray(value) || value.length > max || !value.every((item: unknown): boolean => isObject(item) && isItem(item))) {
    return null;
  }
  return value as T[];
}

export function readImpact(value: unknown): Impact | null {
  if (!isObject(value) || value.version !== 1 || typeof value.sha !== "string" || !SHA.test(value.sha)) {
    return null;
  }
  if (!Object.values(ImpactCoverage).includes(value.coverage as ImpactCoverage)) {
    return null;
  }
  if (![value.changed, value.tracked, value.total, value.tests, value.unresolvedCount].every(isCount)) {
    return null;
  }
  const hops: readonly ImpactHop[] | null = readList<ImpactHop>(
    value.hops, MAX_HOPS, (item: Json): boolean => [item.hop, item.files, item.tests, item.total].every(isCount),
  );
  const files: readonly ImpactFile[] | null = readList<ImpactFile>(
    value.files, MAX_FILES, (item: Json): boolean => typeof item.path === "string" && isCount(item.hop) && typeof item.test === "boolean",
  );
  const unresolved: readonly ImpactUnresolved[] | null = readList<ImpactUnresolved>(
    value.unresolved, MAX_UNRESOLVED, (item: Json): boolean => typeof item.from === "string" && typeof item.spec === "string",
  );
  if (hops === null || files === null || unresolved === null) {
    return null;
  }
  const reasons: unknown = value.reasons;
  if (!Array.isArray(reasons) || reasons.length > MAX_REASONS || !reasons.every((reason: unknown) => typeof reason === "string")) {
    return null;
  }
  const hopNumbers: Set<number> = new Set(hops.map((hop: ImpactHop): number => hop.hop));
  if (hopNumbers.size !== hops.length || files.length > (value.total as number) || !files.every((file: ImpactFile): boolean => hopNumbers.has(file.hop))) {
    return null;
  }
  // 이유가 있는데 partial 이 아니면 「빠진 것 없음」으로 잘못 보이므로 버린다
  if (value.coverage !== ImpactCoverage.PARTIAL && (reasons.length > 0 || unresolved.length > 0)) {
    return null;
  }
  return {
    sha: value.sha,
    changed: value.changed as number,
    tracked: value.tracked as number,
    total: value.total as number,
    tests: value.tests as number,
    hops: hops,
    files: files,
    coverage: value.coverage as ImpactCoverage,
    reasons: reasons as string[],
    unresolved: unresolved,
    unresolvedCount: value.unresolvedCount as number,
  };
}

export function parseImpact(text: string): Impact | null {
  try {
    return readImpact(JSON.parse(text));
  } catch {
    return null;
  }
}

export function groupByHop(impact: Impact): ImpactGroup[] {
  return impact.hops.map((hop: ImpactHop) => ({
    hop: hop,
    files: impact.files.filter((file: ImpactFile): boolean => file.hop === hop.hop),
  }));
}
