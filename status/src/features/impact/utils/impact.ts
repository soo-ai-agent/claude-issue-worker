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

function isHop(item: Json): boolean {
  return [item.hop, item.files, item.tests, item.total].every(isCount);
}

function isFile(item: Json): boolean {
  return typeof item.path === "string" && isCount(item.hop) && typeof item.test === "boolean";
}

function isUnresolved(item: Json): boolean {
  return typeof item.from === "string" && typeof item.spec === "string";
}

function isReasonList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= MAX_REASONS && value.every((reason: unknown): boolean => typeof reason === "string");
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
  const hops: readonly ImpactHop[] | null = readList<ImpactHop>(value.hops, MAX_HOPS, isHop);
  const files: readonly ImpactFile[] | null = readList<ImpactFile>(value.files, MAX_FILES, isFile);
  const unresolved: readonly ImpactUnresolved[] | null = readList<ImpactUnresolved>(value.unresolved, MAX_UNRESOLVED, isUnresolved);
  if (hops === null || files === null || unresolved === null || !isReasonList(value.reasons)) {
    return null;
  }
  const hopNumbers: Set<number> = new Set(hops.map((hop: ImpactHop): number => hop.hop));
  const hasRepeatedHop: boolean = hopNumbers.size !== hops.length;
  const hasUnknownHop: boolean = files.some((file: ImpactFile): boolean => !hopNumbers.has(file.hop));
  if (hasRepeatedHop || hasUnknownHop || files.length > (value.total as number)) {
    return null;
  }
  // 이유가 있는데 partial 이 아니면 「빠진 것 없음」으로 잘못 보이므로 버린다
  if (value.coverage !== ImpactCoverage.PARTIAL && (value.reasons.length > 0 || unresolved.length > 0)) {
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
    reasons: value.reasons,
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
  return impact.hops.map((hop: ImpactHop): ImpactGroup => ({
    hop: hop,
    files: impact.files.filter((file: ImpactFile): boolean => file.hop === hop.hop),
  }));
}
