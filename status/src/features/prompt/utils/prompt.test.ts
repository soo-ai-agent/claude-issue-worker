import { expect, test } from "vitest";

import {
  addPromptOptions,
  describeOptions,
  findCalledSkills,
  readPromptOptions,
} from "@/features/prompt/utils/prompt-options";
import {
  filterSlashItems,
  findSlashWord,
  makeSlashItems,
  readCommand,
  replaceSlashWord,
} from "@/features/prompt/utils/slash";

test("고른 것을 붙인 글을 다시 읽으면 글과 고른 것으로 나뉜다", () => {
  const options = { model: "opus", effort: "", skills: ["review", "commit"] };
  const sent = addPromptOptions("고쳐 줘", options);
  // 엔진(shared/request-options.sh)이 읽는 모양이다
  expect(sent).toBe(
    "고쳐 줘\n\n<!-- claude-options model=opus effort=default skills=review,commit -->",
  );
  expect(readPromptOptions(sent)).toEqual({ text: "고쳐 줘", options });
  expect(readPromptOptions("옛 글").text).toBe("옛 글");
});

test("줄 맨 앞에 적은 있는 스킬만 부른 것으로 센다", () => {
  const text = "/review 봐 줘\n/tmp/a 를 지워\n가운데 /commit\n/없음\n/review";
  expect(findCalledSkills(text, ["review", "commit", "tmp"])).toEqual(["review"]);
  expect(findCalledSkills("/a\n/b\n고쳐 줘", null)).toEqual(["a", "b"]);
});

test("고른 것을 한 줄로 적는다", () => {
  expect(describeOptions({ model: "opus", effort: "high", skills: ["a"] })).toBe(
    "opus · 노력 높음 · /a",
  );
  expect(describeOptions({ model: "", effort: "", skills: [] })).toBe("");
});

test("줄 맨 앞의 / 낱말만 목록을 띄우고, 고르면 그 낱말만 바뀐다", () => {
  expect(findSlashWord("앞\n/re", 5)).toBe("re");
  expect(findSlashWord("src/re", 6)).toBeNull();
  expect(findSlashWord("/review 봐", 9)).toBeNull();
  expect(replaceSlashWord("앞\n/re 뒤", 5, "/review ")).toEqual({
    text: "앞\n/review  뒤",
    cursor: 10,
  });
});

test("새 대화를 열 수 없는 칸에는 /clear 가 없고, 앞이 맞는 이름이 먼저 온다", () => {
  const items = makeSlashItems([{ name: "my-model", description: "" }], false);
  expect(items.map((item) => item.name)).not.toContain("clear");
  expect(filterSlashItems(items, "mod").map((item) => item.name)).toEqual(["model", "my-model"]);
});

test("명령만 적은 글을 알아본다", () => {
  expect(readCommand(" /model opus ")).toEqual({ name: "model", value: "opus" });
  expect(readCommand("/model opus 로 고쳐 줘")).toBeNull();
});
