import { describe, expect, it } from "vitest";

import { getTestKind, type ParsedTest, readFileTests, TestKind } from "@/features/tests/utils/read-file-tests";
import { type ReportStep, makeCatalog, pickCatalogPaths, hasScreenConfig, getRecentPrs, type Catalog, type CatalogFile, type CatalogTest } from "@/features/tests/utils/test-catalog";

const JS: string = [
  'import { test } from "node:test";',
  "",
  'test("합계를 더한다", () => {',
  "  assert.equal(1, 1);",
  "});",
  "",
  "describe('할인', () => {",
  "  it.only('10% 를 뺀다', () => expect(1).toBe(1));",
  '  test.skip(`작은 "따옴표" 와 \\`역따옴표\\``, async () => {',
  "    await run();",
  "  });",
  '  describe.skip("쿠폰", () => {',
  '    it("없는 쿠폰은 거절한다", () => {});',
  "  });",
  "});",
  "",
  "it(name, () => {});",
  "for (const n of [1, 2]) test(`반복 ${n}`, () => {});",
  'test("묶음 밖", () => {',
  "  x();",
  "});",
].join("\n");

const PY: string = [
  "import pytest",
  "",
  "def helper():",
  "    pass",
  "",
  "def test_total():",
  "    assert total() == 1",
  "",
  "class TestCoupon:",
  "    def test_reject(self):",
  "        assert True",
  "",
  "    async def test_async(self):",
  "        assert True",
  "",
  "def test_after_class():",
  "    assert True",
].join("\n");

function getTestNames(tests: readonly ParsedTest[]): string[] {
  return tests.map((test: ParsedTest): string => [...test.groups, test.name].join(">") + (test.isSkipped ? " (건너뜀)" : ""));
}

function makeStep(name: string, steps: string, pr: number = 1): ReportStep {
  return { name, steps, pr };
}

function getAttachedSteps(source: string, steps: readonly ReportStep[]): string[][] {
  return makeCatalog([["a.test.js", source]], steps, false).files[0].tests.map((test: CatalogTest): string[] => test.steps);
}

describe("test-catalog", (): void => {
  it("테스트 경로에 맞는 코드 파일만 고르고, 많으면 이름이 테스트 파일 꼴인 것부터 상한까지 읽는다", (): void => {
    const paths: string[] = ["test/cart.test.js", "test/fixtures/data.json", "e2e/cart.spec.ts", "src/cart.js", "tests/test_cart.py", "test/shot.png", "test/a.d.ts"];
    expect(pickCatalogPaths(paths, "test/* e2e/* tests/*")).toEqual({
      count: 3,
      paths: ["test/cart.test.js", "e2e/cart.spec.ts", "tests/test_cart.py"],
    });
    expect(pickCatalogPaths(paths, "")).toEqual({ count: 0, paths: [] });
    const helperPaths: string[] = [...Array(30).keys()].map((index: number): string => `test/helper-${index}.js`);
    expect(pickCatalogPaths([...helperPaths, "test/z.test.js", "test/test_a.py"], "test/*")).toEqual({
      count: 32,
      paths: ["test/z.test.js", "test/test_a.py", ...helperPaths.slice(0, 28)],
    });
  });

  it("보고를 읽을 PR 은 최근 것부터 겹치지 않게 상한까지 고른다", (): void => {
    expect(getRecentPrs([{ pr: 7 }, { pr: null }, { pr: 5 }, { pr: 7 }, { pr: 3 }])).toEqual([7, 5, 3]);
    expect(getRecentPrs([...Array(20).keys()].map((pr: number) => ({ pr })))).toHaveLength(10);
  });

  it("JS 에서 test, it, describe 의 첫 문자열을 읽고 묶음과 건너뜀을 붙인다", (): void => {
    expect(getTestNames(readFileTests("a.test.js", JS))).toEqual([
      "합계를 더한다",
      "할인>10% 를 뺀다",
      '할인>작은 "따옴표" 와 `역따옴표` (건너뜀)',
      "할인>쿠폰>없는 쿠폰은 거절한다 (건너뜀)",
      "묶음 밖",
    ]);
  });

  it("Playwright 의 test.describe 는 묶음이고, test.step 과 test.use 는 테스트가 아니다", (): void => {
    const source: string = [
      "test.describe('장바구니', () => {",
      "  test.beforeEach(async () => {});",
      "  test('보인다', async ({ page }) => {",
      "    await test.step('단계', async () => {});",
      "  });",
      "  test.step('단계', async () => {});",
      "  test.fixme('고칠 것', async () => {});",
      "});",
      'test.describe.serial("순서대로", () => {',
      '  test.only("하나만", async () => {});',
      "});",
      "test.use({ x: 1 });",
      "xit('옛 꼴', () => {});",
    ].join("\n");
    expect(getTestNames(readFileTests("e2e/a.spec.ts", source))).toEqual(["장바구니>보인다", "장바구니>고칠 것 (건너뜀)", "순서대로>하나만", "옛 꼴 (건너뜀)"]);
  });

  it("코드로 만든 이름은 버리고, 다음 줄로 내린 이름은 읽는다", (): void => {
    const source: string = [
      "test('a' + b, () => {});",
      "test(`합계 ${n} 원`, () => {});",
      'it.each([1, 2])("더한다 %i", () => {});',
      "test(",
      '  "여러 줄 이름",',
      "  () => {},",
      ");",
      'test("이름만")',
    ].join("\n");
    expect(getTestNames(readFileTests("a.test.ts", source))).toEqual(["여러 줄 이름", "이름만"]);
  });

  it("여러 줄 주석과 여러 줄 문자열 안의 test( 는 세지 않는다", (): void => {
    const source: string = [
      "/*",
      "test('블록 주석 안', () => {});",
      "*/",
      "const s = `",
      'test("문자열 안", f)',
      "`;",
      "// test('줄 주석', f)",
      'const glob = "src/**/*.ts"; // 따옴표 안의 /* 는 주석이 아니다',
      "const fence = text.match(/\\n(`{4,})diff\\n/)[1] / 2;",
      "const q = a / b; const r = /['\"]/;",
      "test('진짜', () => {});",
      "const t = `한 줄 ${a}`;",
      'test("don\'t", () => {});',
    ].join("\n");
    expect(getTestNames(readFileTests("a.test.ts", source))).toEqual(["진짜", "don't"]);
    const python: string = ["'''", "def test_in_string():", "'''", 'x = """a"""  # 한 줄짜리', "def test_real():", '    """', "    def test_in_doc():", '    """', "    pass"].join("\n");
    expect(getTestNames(readFileTests("test_a.py", python))).toEqual(["test_real"]);
  });

  it("Python 에서 test 로 시작하는 함수를 읽고, class 는 이름과 상관없이 묶음으로 본다", (): void => {
    expect(getTestNames(readFileTests("tests/test_cart.py", PY))).toEqual(["test_total", "TestCoupon>test_reject", "TestCoupon>test_async", "test_after_class"]);
    const unittest: string = [
      "class RolesTest(unittest.TestCase):",
      "    def setUp(self):",
      "        pass",
      "    def test_한글_이름도_읽는다(self):",
      "        pass",
      "    def test_ok(",
      "        self,",
      "    ):",
      "        pass",
      "def test_밖(): pass",
    ].join("\n");
    expect(getTestNames(readFileTests("tests/test_roles.py", unittest))).toEqual(["RolesTest>test_한글_이름도_읽는다", "RolesTest>test_ok", "test_밖"]);
  });

  it("Python 에서 @ 줄로 꺼 둔 테스트와 묶음에 건너뜀을 붙인다", (): void => {
    const source: string = [
      "@pytest.mark.skip",
      "def test_off(): pass",
      "def test_on(): pass",
      "@pytest.mark.skip(",
      '    reason="고치는 중",',
      ")",
      '@pytest.mark.parametrize("x", [1])',
      "def test_long_mark(x): pass",
      '@pytest.mark.skipif(sys.platform == "win32", reason="")',
      "def test_with_condition(): pass",
      '@unittest.skip("고치는 중")',
      "class CartTest(unittest.TestCase):",
      "    def test_in_class(self): pass",
    ].join("\n");
    expect(getTestNames(readFileTests("test_a.py", source))).toEqual(["test_off (건너뜀)", "test_on", "test_long_mark (건너뜀)", "test_with_condition", "CartTest>test_in_class (건너뜀)"]);
  });

  it("Playwright 를 가져오는 줄이 있고 설정 파일이 있는 저장소에서만 화면 테스트로 본다", (): void => {
    expect(hasScreenConfig(["src/a.ts", "web/playwright.config.ts"])).toBe(true);
    expect(hasScreenConfig(["src/playwright.config.json", "vitest.config.ts"])).toBe(false);
    const screen: string[] = [
      'import { test } from "@playwright/test";',
      "import {\n  test,\n} from '@playwright/test';",
      "const { test } = require('@playwright/test');",
      "const { chromium } = require('playwright');",
      'import x from "playwright";',
    ];
    for (const text of screen) {
      expect(getTestKind("e2e/a.spec.ts", text, true)).toBe(TestKind.SCREEN);
      expect(getTestKind("e2e/a.spec.ts", text, false)).toBe(TestKind.BASIC);
    }
    const basic: string[] = [JS, "// not using '@playwright/test' here", 'const s = [\n  "import { test } from \\"@playwright/test\\";",\n];', "/*\nimport { test } from '@playwright/test';\n*/"];
    for (const text of basic) {
      expect(getTestKind("a.test.ts", text, true)).toBe(TestKind.BASIC);
    }
    expect(getTestKind("tests/test_a.py", "from playwright.sync_api import Page", false)).toBe(TestKind.SCREEN);
    expect(getTestKind("tests/test_a.py", "import pytest", false)).toBe(TestKind.BASIC);
  });

  it("이름이 같은 보고 줄의 「하는 일」을 단계로 나누고, 최근 것을 쓴다", (): void => {
    const source: string = "describe('장바구니', () => {\n  it('합계를 더한다', () => {});\n});";
    const catalog: Catalog = makeCatalog([["a.test.js", source]], [makeStep("합계를 더한다 (실행 못 함)", "화면을 연다 → 합계를 본다", 9), makeStep("합계를 더한다", "예전 설명", 3)], false);
    expect(catalog.files[0].tests[0]).toMatchObject({
      steps: ["화면을 연다", "합계를 본다"],
      pr: 9,
    });
    expect(catalog.unmatched).toEqual([]);
    expect(getAttachedSteps(source, [makeStep("장바구니 › 합계를 더한다", "본다")])).toEqual([["본다"]]);
    expect(getAttachedSteps(source, [makeStep("  장바구니  합계를   더한다 ", "본다")])).toEqual([["본다"]]);
  });

  it("이름이 다르면 붙이지 않고 남는 줄로 모은다. 설명을 지어내지 않는다", (): void => {
    const names = (texts: readonly string[]): string => texts.map((text: string): string => `test(${JSON.stringify(text)}, () => {});`).join("\n");
    const rows: ReportStep[] = [
      makeStep("add 12", "가"),
      makeStep("ab c", "나"),
      makeStep("합계를 낸다 (세금 포함)", "다"),
      makeStep("???", "라"),
      makeStep("", "마"),
      makeStep("기존 테스트 27개", "바", 2),
      makeStep("기존 테스트 27개", "옛", 1),
    ];
    expect(getAttachedSteps(names(["add: 1+2", "b c", "합계를 낸다", "!!!", "()"]), rows)).toEqual([[], [], [], [], []]);
    const catalog: Catalog = makeCatalog([["a.test.js", names(["합계를 낸다"])]], rows, false);
    expect(catalog.unmatched.map((row: ReportStep): string[] => [row.name, row.steps])).toEqual([
      ["add 12", "가"],
      ["ab c", "나"],
      ["합계를 낸다 (세금 포함)", "다"],
      ["???", "라"],
      ["", "마"],
      ["기존 테스트 27개", "바"],
    ]);
    expect(getAttachedSteps(names(["합계를 낸다 (세금 포함)"]), rows)).toEqual([["다"]]);
  });

  it("이름이 같은 테스트가 둘 이상이면 어느 것의 설명인지 몰라 붙이지 않는다", (): void => {
    const texts: [string, string][] = [
      ["a.test.js", "describe('주문', () => {\n  it('제목이 보인다', () => {});\n});"],
      ["b.test.js", "describe('장바구니', () => {\n  it('제목이 보인다', () => {});\n});"],
    ];
    const bare: Catalog = makeCatalog(texts, [makeStep("제목이 보인다", "장바구니 화면을 연다")], false);
    expect(bare.files.map((file: CatalogFile): string[] => file.tests[0].steps)).toEqual([[], []]);
    expect(bare.unmatched).toHaveLength(1);
    const full: Catalog = makeCatalog(texts, [makeStep("장바구니 › 제목이 보인다", "장바구니 화면을 연다")], false);
    expect(full.files.map((file: CatalogFile): string[] => file.tests[0].steps)).toEqual([[], ["장바구니 화면을 연다"]]);
  });

  it("파일마다 종류, 글, 테스트를 묶는다", (): void => {
    const spec: string = "import { test } from '@playwright/test';\ntest('화면이 열린다', async () => {});";
    const catalog: Catalog = makeCatalog(
      [
        ["a.test.js", JS],
        ["e2e/a.spec.js", spec],
        ["test/helper.js", "export const a = 1;"],
      ],
      [makeStep("화면이 열린다", "화면을 연다")],
      true,
    );
    expect(catalog.files.map((file: CatalogFile): (string | number)[] => [file.path, file.kind, file.tests.length])).toEqual([
      ["a.test.js", TestKind.BASIC, 5],
      ["e2e/a.spec.js", TestKind.SCREEN, 1],
      ["test/helper.js", TestKind.BASIC, 0],
    ]);
    expect(catalog.files[1].text).toBe(spec);
    expect(catalog.files[1].tests[0].steps).toEqual(["화면을 연다"]);
  });
});
