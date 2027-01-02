import { expect, it } from "vitest";

import { readCommandSteps, getPathMeaning, readPathMeanings, type CommandStep } from "@/features/tests/utils/setting-meaning";

it("검사 명령을 토막마다 순서대로 풀어 쓴다", (): void => {
  expect(readCommandSteps("npm install --no-package-lock && npm test && npx playwright install --with-deps chromium && npx playwright test")).toEqual([
    { part: "npm install --no-package-lock", meaning: "테스트에 필요한 것을 설치해요" },
    { part: "npm test", meaning: "기본 테스트를 돌려요" },
    {
      part: "npx playwright install --with-deps chromium",
      meaning: "화면 테스트에 쓸 브라우저를 설치해요",
    },
    { part: "npx playwright test", meaning: "실제 브라우저로 화면을 눌러 보는 테스트를 돌려요" },
  ]);
  expect(readCommandSteps("python3 -B -m unittest discover -s tests -t . ; mkdir -p captures").map((step: CommandStep): string => step.meaning)).toEqual([
    "파이썬 테스트를 돌려요",
    "결과를 담을 폴더를 만들어요",
  ]);
  expect(readCommandSteps("npm ci && npx tsc --noEmit && npm run test").map((step: CommandStep): string => step.meaning)).toEqual([
    "테스트에 필요한 것을 설치해요",
    "코드에 틀린 곳이 없는지 검사해요",
    "기본 테스트를 돌려요",
  ]);
});

it("모르는 명령은 뜻을 지어내지 않는다", (): void => {
  expect(readCommandSteps("make check && npm testx")).toEqual([
    { part: "make check", meaning: "직접 적은 명령을 돌려요" },
    { part: "npm testx", meaning: "직접 적은 명령을 돌려요" },
  ]);
  expect(readCommandSteps("  ")).toEqual([]);
});

it("테스트 경로의 무늬를 어떤 파일인지로 풀어 쓴다", (): void => {
  expect(readPathMeanings("test/* e2e/**  *.test.ts")).toEqual([
    { pattern: "test/*", meaning: "test 폴더 안의 파일" },
    { pattern: "e2e/**", meaning: "e2e 폴더 안의 파일" },
    { pattern: "*.test.ts", meaning: "이름이 .test.ts 로 끝나는 파일" },
  ]);
  expect(getPathMeaning("*/__tests__/*")).toBe("어디에 있든 __tests__ 폴더 안의 파일");
  expect(getPathMeaning("*.spec.*")).toBe("이름에 .spec. 이 든 파일");
  expect(getPathMeaning("test_*.py")).toBe("이름이 test_ 로 시작하고 .py 로 끝나는 파일");
  expect(getPathMeaning("README.md")).toBe("README.md 파일");
  expect(getPathMeaning("a/*/b*c")).toBe("a/*/b*c 무늬에 맞는 파일");
});
