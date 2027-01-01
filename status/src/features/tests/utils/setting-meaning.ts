// ponytail: 흔한 명령만 알아보고 모르는 명령은 「직접 적은 명령」으로 보여 준다

export interface CommandStep {
  part: string;
  meaning: string | null;
}

export interface PathMeaning {
  pattern: string;
  meaning: string;
}

interface CommandMeaning {
  command: RegExp;
  meaning: string;
}

const COMMAND_MEANINGS: CommandMeaning[] = [
  { command: /^npx playwright install\b/, meaning: "화면 테스트에 쓸 브라우저를 설치해요" },
  {
    command: /^npx playwright test\b/,
    meaning: "실제 브라우저로 화면을 눌러 보는 테스트를 돌려요",
  },
  {
    command: /^(npm (ci|install|i)|pnpm install|yarn( install)?)(\s|$)/,
    meaning: "테스트에 필요한 것을 설치해요",
  },
  {
    command: /^(python3?|\.venv\/bin\/python) -m pip install\b|^pip3? install\b/,
    meaning: "테스트에 필요한 것을 설치해요",
  },
  {
    command: /^(npm (run )?test|pnpm test|yarn test|node --test|npx (vitest|jest))(\s|$)/,
    meaning: "기본 테스트를 돌려요",
  },
  {
    command: /^(python3?|\.venv\/bin\/python)( -\w+)* -m (unittest|pytest)\b|^pytest\b/,
    meaning: "파이썬 테스트를 돌려요",
  },
  { command: /^npx tsc\b/, meaning: "코드에 틀린 곳이 없는지 검사해요" },
  { command: /^npm run build\b/, meaning: "제품이 실제로 만들어지는지 확인해요" },
  { command: /^mkdir\b/, meaning: "결과를 담을 폴더를 만들어요" },
];

// 맞는 글의 보기: npm ci && npm test
const COMMAND_JOINER: RegExp = /&&|;/;

export function readCommandSteps(command: string): CommandStep[] {
  const parts: string[] = command.split(COMMAND_JOINER).map((part: string): string => part.trim());
  const commands: string[] = parts.filter((part: string): boolean => part !== "");
  return commands.map((part: string) => ({ part, meaning: findCommandMeaning(part) }));
}

function findCommandMeaning(part: string): string | null {
  const found: CommandMeaning | undefined = COMMAND_MEANINGS.find(({ command }: CommandMeaning): boolean => command.test(part));
  return found === undefined ? null : found.meaning;
}

export function readPathMeanings(paths: string): PathMeaning[] {
  const patterns: string[] = paths.split(/\s+/).filter((pattern: string): boolean => pattern !== "");
  return patterns.map((pattern: string) => ({ pattern, meaning: getPathMeaning(pattern) }));
}

// 맞는 글의 보기: tests/*, */__tests__/*
const FOLDER_PATTERN: RegExp = /^(?:\*\/)?([^*]+)\/\*+$/;
// 맞는 글의 보기: *.test.ts
const ENDING_PATTERN: RegExp = /^\*([^*/]+)$/;
// 맞는 글의 보기: *.test.*
const MIDDLE_PATTERN: RegExp = /^\*([^*/]+)\*$/;
// 맞는 글의 보기: test_*, test_*.py
const BEGINNING_PATTERN: RegExp = /^(?:\*\/)?([^*/]+)\*([^*/]*)$/;

export function getPathMeaning(pattern: string): string {
  const folder: RegExpExecArray | null = FOLDER_PATTERN.exec(pattern);
  if (folder !== null) {
    const isAnywhere: boolean = pattern.startsWith("*/");
    return `${isAnywhere ? "어디에 있든 " : ""}${folder[1]} 폴더 안의 파일`;
  }
  const ending: RegExpExecArray | null = ENDING_PATTERN.exec(pattern);
  if (ending !== null) {
    return `이름이 ${ending[1]} 로 끝나는 파일`;
  }
  const middle: RegExpExecArray | null = MIDDLE_PATTERN.exec(pattern);
  if (middle !== null) {
    return `이름에 ${middle[1]} 이 든 파일`;
  }
  const beginning: RegExpExecArray | null = BEGINNING_PATTERN.exec(pattern);
  if (beginning !== null) {
    const [, start, end] = beginning;
    if (end === "") {
      return `이름이 ${start} 로 시작하는 파일`;
    }
    return `이름이 ${start} 로 시작하고 ${end} 로 끝나는 파일`;
  }
  return pattern.includes("*") ? `${pattern} 무늬에 맞는 파일` : `${pattern} 파일`;
}
