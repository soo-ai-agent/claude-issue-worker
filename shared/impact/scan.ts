import fs from "node:fs";
import path from "node:path";
import { makeConfigReader, makePackageReader, makeSafeHost } from "./config.ts";
import type { ConfigReader } from "./config.ts";
import { CODE_FILE, DECLARATION_FILE, listFiles } from "./files.ts";
import { findImportTargets, findListedFile } from "./resolve.ts";
import { UnsupportedError, loadTypescript } from "./typescript.ts";
import type { CompilerHost, FileReference, PreProcessedFile, Typescript } from "./typescript.ts";
import type { ImportScan, ImportTarget, ModuleConfig, Repo, UnresolvedImport } from "./types.ts";

// import("./cart"), require("./cart")
const IMPORT_CALL: RegExp = /(?<![\w$])(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*[),]/;
// export * as cart from "./cart"
const EXPORT_STAR_AS: RegExp = /\bexport\s+(?:type\s+)?\*\s+as\s+[\w$]+\s+from\s*["']([^"'\n]+)["']/;
// typescript 의 preProcessFile 이 놓치는 import. 백틱 뒤의 import() 와 export * as 가 그렇다
const LITERAL_IMPORT: RegExp = new RegExp(`${IMPORT_CALL.source}|${EXPORT_STAR_AS.source}`, "g");

const COMPUTED_IMPORTS: RegExp[] = [
  /(?<![\w$])(?:import|require)\s*\(\s*[^"'`\s)]/, // import(name)
  /(?<![\w$])(?:import|require)\s*\(\s*`[^`]*\$\{/, // import(`./${name}`)
  /(?<![\w$])(?:import|require)\s*\(\s*(["'])[^"'\n]*\1\s*[^\s),]/, // require("./" + name)
  /import\.meta\.glob\s*\(/, // import.meta.glob("./*.ts")
  /require\.context\s*\(/, // require.context("./pages")
  /createRequire\s*\(/, // createRequire(import.meta.url)
];

const TYPESCRIPT_FILE: RegExp = /\.[cm]?tsx?$/; // a.ts, a.tsx, a.mts
const IMPORT_OR_EXPORT: RegExp = /\b(import|export)\b/;
const DECLARE_GLOBAL: RegExp = /\bdeclare\s+global\b/; // declare global { interface Window { cart: Cart } }

interface FoundImport {
  spec: string;
  target: ImportTarget;
}

function listImports(repo: Repo, file: string, text: string): FoundImport[] {
  const { importedFiles, referencedFiles }: PreProcessedFile = repo.ts.preProcessFile(text, true, true);
  const config: ModuleConfig = repo.getConfig(file);

  const compilerSpecs: string[] = importedFiles.map((imported: FileReference): string => imported.fileName);
  const literalSpecs: string[] = [...text.matchAll(LITERAL_IMPORT)].map(
    ([, callSpec, exportSpec]: RegExpExecArray): string => callSpec ?? exportSpec,
  );
  const specs: Set<string> = new Set([...compilerSpecs, ...literalSpecs]);
  specs.delete("");

  const imports: FoundImport[] = [];
  for (const spec of specs) {
    for (const target of findImportTargets(repo, spec, file, config)) {
      imports.push({ spec, target });
    }
  }

  const dir: string = path.posix.dirname(file);
  for (const { fileName } of referencedFiles) {
    const target: ImportTarget = findListedFile(repo, [path.resolve(repo.root, dir, fileName)]);
    imports.push({ spec: fileName, target });
  }
  return imports;
}

function hasComputedImport(text: string): boolean {
  return COMPUTED_IMPORTS.some((pattern: RegExp): boolean => pattern.test(text));
}

function hasGlobalDeclaration(file: string, text: string): boolean {
  const isGlobalScript: boolean = TYPESCRIPT_FILE.test(file) && !IMPORT_OR_EXPORT.test(text);
  return isGlobalScript || DECLARATION_FILE.test(file) || DECLARE_GLOBAL.test(text);
}

function addImporter(importers: Map<string, Set<string>>, file: string, importer: string): void {
  const fileImporters: Set<string> = importers.get(file) ?? new Set();
  fileImporters.add(importer);
  importers.set(file, fileImporters);
}

export function scanImports(folder: string): ImportScan {
  const ts: Typescript = loadTypescript();
  const root: string = fs.realpathSync(folder);
  const files: Set<string> = listFiles(root);
  const codeFiles: string[] = [...files].filter((file: string): boolean => CODE_FILE.test(file));
  if (codeFiles.length === 0) {
    throw new UnsupportedError("JS/TS 파일이 없어요");
  }

  const host: CompilerHost = makeSafeHost(ts, root);
  const { brokenConfigs, getConfig }: ConfigReader = makeConfigReader(ts, root, files, host);
  const repo: Repo = { ts, root, files, host, getConfig, ...makePackageReader(root, files) };

  const importers: Map<string, Set<string>> = new Map();
  const globalFiles: Set<string> = new Set();
  const unresolved: UnresolvedImport[] = [];
  let edges: number = 0;

  for (const file of codeFiles) {
    const text: string = fs.readFileSync(path.join(root, file), "utf8");
    for (const { spec, target } of listImports(repo, file, text)) {
      if (target.kind === "missing") {
        unresolved.push({ from: file, spec });
      }
      if (target.kind === "file" && target.path !== file) {
        addImporter(importers, target.path, file);
        edges += 1;
      }
    }
    if (hasComputedImport(text)) {
      unresolved.push({ from: file, spec: "(동적)" });
    }
    if (hasGlobalDeclaration(file, text)) {
      globalFiles.add(file);
    }
  }
  return { root, files, codeFiles, importers, globalFiles, unresolved, edges, brokenConfigs, tsVersion: ts.version };
}
