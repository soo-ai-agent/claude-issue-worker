import { describe, expect, it } from "vitest";

import {
  commitMessageOf, conflictsOf, decodeSource, type DraftSet, draftKey, editBlockOfMode, EMPTY_DRAFTS, indentOf, isDraftKeyOf, parseDraftSet, rebased,
  toEditorText, toFileText, withDraft, withoutDrafts, withoutUploaded,
} from "@/features/editor/utils/drafts";

const SET: DraftSet = { base: "c1", files: { "a.ts": { text: "새 글\n", blobSha: "b1" } }, committed: null };

describe("parseDraftSet", () => {
  it("저장한 글을 그대로 되읽는다", () => {
    expect(parseDraftSet(JSON.stringify(SET))).toEqual(SET);
    expect(parseDraftSet(JSON.stringify({ ...SET, committed: "c9" })).committed).toBe("c9");
  });

  it("없거나 모양이 다르면 빈 묶음이다", () => {
    for (const text of [null, "", "{", "[]", "3", '{"base":1,"files":{}}', '{"base":"c","files":[]}', '{"base":"c","files":{"a":{"text":1,"blobSha":"b"}}}']) {
      expect(parseDraftSet(text)).toEqual(EMPTY_DRAFTS);
    }
  });

  it("저장소와 이슈마다 열쇠가 다르다", () => {
    // 이슈의 작업 브랜치는 예전 열쇠(이슈 번호)와 같다. 저장해 둔 수정을 잃지 않는다
    expect(draftKey("o/r", "claude/issue-3")).toBe("claude-dashboard:drafts:o/r:3");
    expect(draftKey("o/r", "main")).toBe("claude-dashboard:drafts:o/r:branch:main");
    // 이름이 숫자인 브랜치도 이슈의 열쇠와 겹치지 않는다
    expect(draftKey("o/r", "3")).not.toBe(draftKey("o/r", "claude/issue-3"));
  });
});

describe("withDraft", () => {
  it("첫 수정이면 지금 커밋과 파일의 내용 번호를 적는다", () => {
    expect(withDraft(EMPTY_DRAFTS, "a.ts", "새 글\n", "옛 글\n", "b1", "c1")).toEqual(SET);
  });

  it("이어 고칠 때는 처음 적은 기준을 그대로 둔다", () => {
    const next: DraftSet = withDraft(SET, "a.ts", "또 고침\n", "옛 글\n", "b2", "c2");
    expect(next).toEqual({ base: "c1", files: { "a.ts": { text: "또 고침\n", blobSha: "b1" } }, committed: null });
    expect(withDraft(SET, "b.ts", "x", "", "b9", "c2").base).toBe("c1");
  });

  it("원본과 같아지면 수정에서 뺀다. 줄 끝만 다른 것은 같은 글로 본다", () => {
    expect(withDraft(SET, "a.ts", "옛 글\n", "옛 글\r\n", "b1", "c1").files).toEqual({});
  });

  it("고른 파일의 수정만 버린다", () => {
    const two: DraftSet = withDraft(SET, "b.ts", "x", "", "b9", "c1");
    expect(Object.keys(withoutDrafts(two, ["a.ts"]).files)).toEqual(["b.ts"]);
  });
});

describe("conflictsOf", () => {
  it("고치기 시작한 뒤 내용이 바뀌었거나 지워진 파일을 찾는다", () => {
    expect(conflictsOf(SET, [{ path: "a.ts", type: "blob", sha: "b1" }])).toEqual([]);
    expect(conflictsOf(SET, [{ path: "a.ts", type: "blob", sha: "b2" }])).toEqual(["a.ts"]);
    expect(conflictsOf(SET, [])).toEqual(["a.ts"]);
  });

  it("받아들이면 지금 내용 위의 수정이 되고, 지워진 파일의 수정은 버린다", () => {
    const two: DraftSet = withDraft(SET, "gone.ts", "x", "", "b9", "c1");
    const next: DraftSet = rebased(two, [{ path: "a.ts", type: "blob", sha: "b2" }], "c2");
    expect(next).toEqual({ base: "c2", files: { "a.ts": { text: "새 글\n", blobSha: "b2" } }, committed: null });
    expect(conflictsOf(next, [{ path: "a.ts", type: "blob", sha: "b2" }])).toEqual([]);
  });
});

describe("글 다듬기", () => {
  it("윈도우 줄 끝을 쓰는 파일은 커밋할 때 줄 끝을 되돌린다", () => {
    expect(toEditorText("a\r\nb\r\n")).toBe("a\nb\n");
    expect(toFileText("a\nB\n", "a\r\nb\r\n")).toBe("a\r\nB\r\n");
    expect(toFileText("a\nB\n", "a\nb\n")).toBe("a\nB\n");
  });

  it("커밋 메시지를 <type>:<제목> 으로 만들고 설명은 빈 줄 뒤에 붙인다", () => {
    expect(commitMessageOf("fix", "  안내 문구\n고침 ", "")).toBe("fix:안내 문구 고침");
    expect(commitMessageOf("docs", "설명 보탬", " 왜 고쳤는지\n둘째 줄 \n")).toBe("docs:설명 보탬\n\n왜 고쳤는지\n둘째 줄");
  });

  it("파일이 탭으로 들여 쓰면 탭을, 아니면 빈칸 둘을 넣는다", () => {
    expect(indentOf("a\n\tb")).toBe("\t");
    expect(indentOf("a\n  b")).toBe("  ");
  });
});

describe("decodeSource", () => {
  const bytes = (...values: number[]): Uint8Array => new Uint8Array(values);
  const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

  it("UTF-8 이고 줄 끝이 한 가지인 글은 고칠 수 있다", () => {
    expect(decodeSource(utf8("한글\nconst a = 1;\n"))).toEqual({ text: "한글\nconst a = 1;\n", editBlock: null });
    expect(decodeSource(utf8("a\r\nb\r\n")).editBlock).toBeNull();
    expect(decodeSource(utf8("")).editBlock).toBeNull();
    expect(decodeSource(utf8("끝에 줄 바꿈 없음")).editBlock).toBeNull();
  });

  it("UTF-8 이 아닌 글(EUC-KR)은 보여 주되 고치지 못하게 한다", () => {
    // "// 한글" 의 EUC-KR 바이트. 그대로 올리면 한글이 � 로 바뀐 채 커밋된다
    const source = decodeSource(bytes(0x2f, 0x2f, 0x20, 0xc7, 0xd1, 0xb1, 0xdb, 0x0a));
    expect(source.text).toContain("\uFFFD");
    expect(source.editBlock).toContain("UTF-8 이 아니에요");
  });

  it("원본에 진짜 � 글자가 UTF-8 로 들어 있으면 고칠 수 있다", () => {
    expect(decodeSource(utf8("a\uFFFDb\n")).editBlock).toBeNull();
  });

  it("BOM 으로 시작하는 파일은 고치면 BOM 이 빠지므로 막는다", () => {
    expect(decodeSource(bytes(0xef, 0xbb, 0xbf, 0x61, 0x0a))).toEqual({ text: "a\n", editBlock: expect.stringContaining("BOM") });
  });

  it("줄 끝이 섞였거나 \\r 만 쓰는 파일은 고치지 않은 줄까지 바뀌므로 막는다", () => {
    for (const text of ["a\r\nb\nc\n", "a\nb\r\n", "a\rb\n", "a\r"]) {
      expect(decodeSource(utf8(text)).editBlock).toContain("섞여");
    }
  });

  it("NUL 이 든 파일은 글이 아니다", () => {
    expect(decodeSource(bytes(0x61, 0x00, 0x62)).editBlock).toContain("글이 아닌");
  });

  it("막지 않은 파일은 편집 칸을 거쳐도 바이트가 그대로 돌아온다", () => {
    for (const text of ["a\nb\n", "a\r\nb\r\n", "한\r\n글", ""]) {
      const source = decodeSource(utf8(text));
      expect(toFileText(toEditorText(source.text), source.text)).toBe(text);
    }
  });
});

describe("editBlockOfMode", () => {
  it("보통 파일과 실행 파일만 고칠 수 있고, 바로 가기(심볼릭 링크)나 모드를 모르는 파일은 막는다", () => {
    expect(editBlockOfMode("100644")).toBeNull();
    expect(editBlockOfMode("100755")).toBeNull();
    expect(editBlockOfMode("120000")).toContain("바로 가기");
    expect(editBlockOfMode("160000")).not.toBeNull();
    expect(editBlockOfMode(undefined)).not.toBeNull();
  });
});

describe("withoutUploaded", () => {
  it("올린 글과 같은 수정만 비우고, 올리는 사이 더 고친 파일은 남긴다", () => {
    const two: DraftSet = withDraft(SET, "b.ts", "x", "", "b9", "c1");
    const uploaded = two.files;
    const typedMore: DraftSet = withDraft(two, "b.ts", "x 더 침", "", "b9", "c1");
    expect(withoutUploaded(two, uploaded).files).toEqual({});
    expect(withoutUploaded(typedMore, uploaded).files).toEqual({ "b.ts": { text: "x 더 침", blobSha: "b9" } });
  });
});

describe("isDraftKeyOf", () => {
  it("이 저장소의 수정 열쇠만 고른다", () => {
    expect(isDraftKeyOf("o/r", draftKey("o/r", "claude/issue-7"))).toBe(true);
    expect(isDraftKeyOf("o/r", draftKey("o/r", "main"))).toBe(true);
    expect(isDraftKeyOf("o/r", draftKey("o/r2", "main"))).toBe(false);
    expect(isDraftKeyOf("o/r", "claude-dashboard-token:o/r")).toBe(false);
  });
});
