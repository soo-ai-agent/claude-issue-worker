// 이 파일이 하는 일: 저장소의 코드 파일을 모두 읽고, 파일마다 「누가 이 파일을 import 하나」를 모은다
const fs = require("fs");
const path = require("path");
const { makeConfigReader, makePackageReader, makeSafeHost } = require("./config");
const { CODE_FILE, DECLARATION_FILE, listFiles } = require("./files");
const { findListedFile, resolveImport } = require("./resolve");
const { isSupported, ts } = require("./typescript");

// import("./cart"), require("./cart")
const IMPORT_CALL = /(?<![\w$])(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*[),]/;
// export * as cart from "./cart"
const EXPORT_STAR_AS = /\bexport\s+(?:type\s+)?\*\s+as\s+[\w$]+\s+from\s*["']([^"'\n]+)["']/;
// typescript 의 preProcessFile 이 놓치는 import. 백틱 뒤의 import() 와 export * as 가 그렇다
const LITERAL_IMPORT = new RegExp(`${IMPORT_CALL.source}|${EXPORT_STAR_AS.source}`, "g");

// 실행해 봐야 어느 파일인지 알 수 있는 import
const COMPUTED_IMPORTS = [
  /(?<![\w$])(?:import|require)\s*\(\s*[^"'`\s)]/, // import(name)
  /(?<![\w$])(?:import|require)\s*\(\s*`[^`]*\$\{/, // import(`./${name}`)
  /(?<![\w$])(?:import|require)\s*\(\s*(["'])[^"'\n]*\1\s*[^\s),]/, // require("./" + name)
  /import\.meta\.glob\s*\(/, // import.meta.glob("./*.ts")
  /require\.context\s*\(/, // require.context("./pages")
  /createRequire\s*\(/, // createRequire(import.meta.url)
];

const TYPESCRIPT_FILE = /\.[cm]?tsx?$/; // a.ts, a.tsx, a.mts
const IMPORT_OR_EXPORT = /\b(import|export)\b/;
const DECLARE_GLOBAL = /\bdeclare\s+global\b/; // declare global { interface Window { cart: Cart } }

// 파일 하나의 import 를 모은다: [{ spec: 적힌 글, target: 가리키는 곳 }]
function listImports(repo, file, text) {
  const { importedFiles, referencedFiles } = ts.preProcessFile(text, true, true);
  const config = repo.getConfig(file);

  const compilerSpecs = importedFiles.map((imported) => imported.fileName);
  const literalSpecs = [...text.matchAll(LITERAL_IMPORT)].map((match) => match[1] || match[2]);
  const specs = new Set([...compilerSpecs, ...literalSpecs].filter(Boolean));

  const imports = [];
  for (const spec of specs) {
    for (const target of resolveImport(repo, spec, file, config)) {
      imports.push({ spec, target });
    }
  }

  // 파일 맨 위에 적는 「/// <reference path="./types.d.ts" />」 도 다른 파일을 가져다 쓰는 줄이다
  const dir = path.posix.dirname(file);
  for (const { fileName } of referencedFiles) {
    const target = findListedFile(repo, [path.resolve(repo.root, dir, fileName)]);
    imports.push({ spec: fileName, target });
  }
  return imports;
}

function hasComputedImport(text) {
  return COMPUTED_IMPORTS.some((pattern) => pattern.test(text));
}

function hasGlobalDeclaration(file, text) {
  if (DECLARATION_FILE.test(file) || DECLARE_GLOBAL.test(text)) {
    return true;
  }
  // import 도 export 도 없는 .ts 에 적은 이름은 저장소 어디서나 쓸 수 있다
  return TYPESCRIPT_FILE.test(file) && !IMPORT_OR_EXPORT.test(text);
}

function addImporter(importers, file, importer) {
  if (!importers.has(file)) {
    importers.set(file, new Set());
  }
  importers.get(file).add(importer);
}

function scanImports(folder) {
  if (!isSupported) {
    return null;
  }
  const root = fs.realpathSync(folder);
  const files = listFiles(root);
  const codeFiles = [...files].filter((file) => CODE_FILE.test(file));
  if (codeFiles.length === 0) {
    return null;
  }

  const host = makeSafeHost(root);
  const { getConfig, brokenConfigs } = makeConfigReader(root, files, host);
  const { workspaceNames, getDependencies } = makePackageReader(root, files);
  const repo = { root, files, host, getConfig, workspaceNames, getDependencies };

  const importers = new Map(); // 파일 → 그 파일을 import 하는 파일들
  const globalFiles = new Set(); // import 하지 않아도 쓰이는 이름을 적은 파일
  const unresolved = []; // 가리키는 파일을 못 찾은 import
  let edges = 0;

  for (const file of codeFiles) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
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
  return { root, files, codeFiles, importers, globalFiles, unresolved, edges, brokenConfigs };
}

module.exports = { scanImports };
