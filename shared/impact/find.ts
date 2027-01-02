import path from "node:path";
import { CODE_FILE, countUnparsedFiles, getRelativePath, isInsidePath, isTest, isUnsafeText } from "./files.ts";
import { scanImports } from "./scan.ts";
import type {
  AffectedFile,
  Coverage,
  HopCount,
  Impact,
  ImportScan,
  SkipReason,
  SkippedPath,
  UnresolvedImport,
} from "./types.ts";

const DOCUMENT_FILE: RegExp = /\.(md|txt)$/i; // README.md, notes.txt
const CONFIG_FILE: RegExp = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/; // tsconfig.app.json, ui/package.json

interface StartFiles {
  starts: Set<string>;
  skipped: SkippedPath[];
}

interface ReasonSource extends StartFiles {
  scanned: ImportScan;
  changedPaths: string[];
  unresolvedCount: number;
  hidden: number;
}

interface ImpactOptions {
  cursor?: number;
  maxFiles?: number;
  maxTests?: number;
  maxUnresolved?: number;
}

function getSkipReason(scanned: ImportScan, file: string): SkipReason | "" {
  if (!isInsidePath(file)) {
    return "outside";
  }
  if (!scanned.files.has(file)) {
    return "untracked";
  }
  if (CODE_FILE.test(file) || scanned.importers.has(file)) {
    return "";
  }
  return DOCUMENT_FILE.test(file) ? "doc" : "unsupported";
}

function splitChangedPaths(scanned: ImportScan, changedPaths: string[]): StartFiles {
  const starts: Set<string> = new Set();
  const skipped: SkippedPath[] = [];
  for (const changedPath of changedPaths) {
    const absolutePath: string = path.resolve(scanned.root, changedPath);
    const file: string = getRelativePath(scanned.root, absolutePath);
    const reason: SkipReason | "" = getSkipReason(scanned, file);
    if (reason === "") {
      starts.add(file);
    } else {
      skipped.push({ path: changedPath, reason });
    }
  }
  return { starts, skipped };
}

function listAffectedFiles(importers: Map<string, Set<string>>, starts: Set<string>): AffectedFile[] {
  const seen: Set<string> = new Set(starts);
  const affected: AffectedFile[] = [];
  let current: string[] = [...starts];
  for (let hop: number = 1; current.length > 0; hop += 1) {
    const importing: string[] = current.flatMap((file: string): string[] => [...(importers.get(file) ?? [])]);
    const newFiles: string[] = importing.filter((file: string): boolean => !seen.has(file));
    current = [...new Set(newFiles)].sort();
    for (const file of current) {
      seen.add(file);
      affected.push({ path: file, hop, test: isTest(file) });
    }
  }
  return affected;
}

function countHops(files: AffectedFile[]): HopCount[] {
  const rows: HopCount[] = [];
  let total: number = 0;
  for (const hop of new Set(files.map((file: AffectedFile): number => file.hop))) {
    const hopFiles: AffectedFile[] = files.filter((file: AffectedFile): boolean => file.hop === hop);
    const tests: AffectedFile[] = hopFiles.filter((file: AffectedFile): boolean => file.test);
    total += hopFiles.length;
    rows.push({ hop, files: hopFiles.length, tests: tests.length, total });
  }
  return rows;
}

function listReasons(source: ReasonSource): string[] {
  const { scanned, changedPaths, starts, skipped, unresolvedCount, hidden }: ReasonSource = source;
  const countSkipped = (reason: SkipReason): number =>
    skipped.filter((item: SkippedPath): boolean => item.reason === reason).length;
  const outsideCount: number = countSkipped("outside");
  const untrackedCount: number = countSkipped("untracked");
  const unsupportedCount: number = countSkipped("unsupported");
  const skippedCount: number = outsideCount + untrackedCount + unsupportedCount;
  const notCodeCount: number = [...starts].filter((file: string): boolean => !CODE_FILE.test(file)).length;
  const globalCount: number = [...starts].filter((file: string): boolean => scanned.globalFiles.has(file)).length;
  const unparsedCount: number = countUnparsedFiles(scanned.files);

  const reasons: string[] = [];
  if (skippedCount > 0) {
    // shared/pull-request.sh 가 「지워졌거나 목록에 없음 1」 같은 글을 찾아 읽으므로 글자를 바꾸지 않는다
    const details: string[] = [
      `저장소 밖 ${outsideCount}`,
      `지워졌거나 목록에 없음 ${untrackedCount}`,
      `JS/TS 가 아니고 import 하는 파일도 없음 ${unsupportedCount}`,
    ];
    reasons.push(`바뀐 파일 ${skippedCount}개는 추적하지 못했다(${details.join(", ")})`);
  }
  if (notCodeCount > 0) {
    reasons.push(`JS/TS 가 아닌 바뀐 파일 ${notCodeCount}개는 import 로 이어진 곳만 따라갔다`);
  }
  if (globalCount > 0) {
    reasons.push(
      `바뀐 파일 ${globalCount}개의 전역 선언(.d.ts, declare global, import/export 없는 .ts)은 import 없이도 쓰인다`,
    );
  }
  if (changedPaths.some((changedPath: string): boolean => CONFIG_FILE.test(changedPath))) {
    reasons.push("바뀐 파일에 import 해석 설정(tsconfig, jsconfig, package.json)이 있다");
  }
  if (scanned.brokenConfigs.size > 0) {
    reasons.push(`tsconfig ${scanned.brokenConfigs.size}개를 온전히 읽지 못했다`);
  }
  if (unparsedCount > 0) {
    reasons.push(`.vue .svelte .astro .mdx 파일 ${unparsedCount}개는 안의 import 를 읽지 못한다`);
  }
  if (unresolvedCount > 0) {
    reasons.push(`풀지 못한 import ${unresolvedCount}건`);
  }
  if (hidden > 0) {
    reasons.push(`이름에 제어 문자나 백틱이 들었거나 이름이 200자를 넘는 파일 ${hidden}개는 싣지 않았다`);
  }
  return reasons;
}

function getCoverage(reasons: string[], isCut: boolean): Coverage {
  if (reasons.length > 0) {
    return "partial";
  }
  return isCut ? "truncated" : "complete";
}

export function findImpact(
  folder: string,
  paths: string[],
  { cursor = 0, maxFiles = 200, maxTests = 200, maxUnresolved = 20 }: ImpactOptions = {},
): Impact {
  const scanned: ImportScan = scanImports(folder);
  const changedPaths: string[] = [...new Set(paths)];
  const { starts, skipped }: StartFiles = splitChangedPaths(scanned, changedPaths);
  const affected: AffectedFile[] = listAffectedFiles(scanned.importers, starts);

  const visible: AffectedFile[] = affected.filter((file: AffectedFile): boolean => !isUnsafeText(file.path));
  const hidden: number = affected.length - visible.length;
  const tests: AffectedFile[] = visible.filter((file: AffectedFile): boolean => file.test);
  const others: AffectedFile[] = visible.filter((file: AffectedFile): boolean => !file.test);

  const offset: number = cursor < others.length ? cursor : 0;
  const end: number = Math.min(offset + maxFiles, others.length);
  const shown: Set<AffectedFile> = new Set([...others.slice(offset, end), ...tests.slice(0, maxTests)]);
  const isCut: boolean = end < others.length || tests.length > maxTests;

  const reached: Set<string> = new Set([...starts, ...affected.map((file: AffectedFile): string => file.path)]);
  const unresolvedElsewhere: UnresolvedImport[] = scanned.unresolved.filter(
    (item: UnresolvedImport): boolean => !reached.has(item.from),
  );
  const unresolvedCount: number = unresolvedElsewhere.length;
  const reasons: string[] = listReasons({ scanned, changedPaths, starts, skipped, unresolvedCount, hidden });

  return {
    changed: changedPaths.length,
    tracked: starts.size,
    skipped,
    hops: countHops(visible),
    total: visible.length,
    tests: tests.length,
    testsShown: Math.min(tests.length, maxTests),
    files: visible.filter((file: AffectedFile): boolean => shown.has(file)),
    others: others.length,
    hidden,
    coverage: getCoverage(reasons, isCut),
    reasons,
    offset,
    end,
    unresolved: unresolvedElsewhere.slice(0, maxUnresolved),
    unresolvedCount,
    scanned: scanned.codeFiles.length,
    edges: scanned.edges,
    tsVersion: scanned.tsVersion,
  };
}
