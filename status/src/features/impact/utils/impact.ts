// 테스터가 낸 영향 범위 표(impact.json)를 읽는다. 모양이 하나라도 다르면 표를 통째로 버린다
import {
  type Impact,
  ImpactCoverage,
  type ImpactFile,
  type ImpactGroup,
  type ImpactHop,
  type ImpactUnresolved,
} from "@/features/impact/types";

// 엔진(shared/impact/find.js)이 싣는 수보다 작게 잡으면 표를 통째로 버리게 된다
const MAX_FILES = 400;
const MAX_UNRESOLVED = 20;
const MAX_HOPS = 100;
const MAX_REASONS = 20;
const SHA = /^[0-9a-f]{40}$/;

export function parseImpact(text: string): Impact | null {
  try {
    return readImpact(JSON.parse(text));
  } catch {
    return null;
  }
}

export function readImpact(value: unknown): Impact | null {
  if (!isObject(value) || value.version !== 1) {
    return null;
  }
  const { sha, coverage, reasons, hops, files, unresolved } = value;
  const { changed, tracked, total, tests, unresolvedCount } = value;
  if (typeof sha !== "string" || !SHA.test(sha) || !isCoverage(coverage)) {
    return null;
  }
  if (!isCount(changed) || !isCount(tracked) || !isCount(total) || !isCount(tests)) {
    return null;
  }
  if (!isCount(unresolvedCount)) {
    return null;
  }
  if (!isList(reasons, MAX_REASONS) || !reasons.every(isText)) {
    return null;
  }
  if (!isList(hops, MAX_HOPS) || !hops.every(isHop)) {
    return null;
  }
  if (!isList(files, MAX_FILES) || !files.every(isFile)) {
    return null;
  }
  if (!isList(unresolved, MAX_UNRESOLVED) || !unresolved.every(isUnresolved)) {
    return null;
  }

  const hopNumbers = new Set(hops.map((hop) => hop.hop));
  const hasRepeatedHop = hopNumbers.size !== hops.length;
  const hasUnknownHop = files.some((file) => !hopNumbers.has(file.hop));
  if (hasRepeatedHop || hasUnknownHop || files.length > total) {
    return null;
  }
  // 빠진 까닭이 있는데 partial 이 아니면 「빠진 것 없음」으로 잘못 보이므로 버린다
  const hasMissing = reasons.length > 0 || unresolved.length > 0;
  if (hasMissing && coverage !== ImpactCoverage.PARTIAL) {
    return null;
  }

  return {
    sha,
    changed,
    tracked,
    total,
    tests,
    hops,
    files,
    coverage,
    reasons,
    unresolved,
    unresolvedCount,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isList(value: unknown, maxLength: number): value is unknown[] {
  return Array.isArray(value) && value.length <= maxLength;
}

function isCoverage(value: unknown): value is ImpactCoverage {
  return Object.values(ImpactCoverage).some((coverage) => coverage === value);
}

function isHop(value: unknown): value is ImpactHop {
  return (
    isObject(value) &&
    isCount(value.hop) &&
    isCount(value.files) &&
    isCount(value.tests) &&
    isCount(value.total)
  );
}

function isFile(value: unknown): value is ImpactFile {
  return (
    isObject(value) && isText(value.path) && isCount(value.hop) && typeof value.test === "boolean"
  );
}

function isUnresolved(value: unknown): value is ImpactUnresolved {
  return isObject(value) && isText(value.from) && isText(value.spec);
}

// 파일을 단계별로 묶는다. 목록에 싣지 않은 단계도 빈 묶음으로 남긴다
export function groupByHop(impact: Impact): ImpactGroup[] {
  return impact.hops.map((hop) => ({
    hop,
    files: impact.files.filter((file) => file.hop === hop.hop),
  }));
}
