import { describe, expect, it } from "vitest";

import {
  makeCommitMessage,
  getConflictPaths,
  readFileSource,
  getDraftKey,
  getNewIssueDraftKey,
  getThreadDraftKey,
  makeDraftSetJson,
  findEditBlockByMode,
  EMPTY_DRAFTS,
  getIndent,
  isRepositoryDraftKey,
  parseDraftSet,
  moveDraftsToBase,
  makeEditorText,
  makeFileText,
  updateDraft,
  removeDrafts,
  removeUploadedDrafts,
} from "@/features/editor/utils/drafts";
import type { DraftSet, Draft, FileSource } from "@/features/editor/utils/drafts";

const SET: DraftSet = {
  base: "c1",
  files: { "a.ts": { text: "새 글\n", blobSha: "b1" } },
  committed: "",
};

describe("parseDraftSet", (): void => {
  it("저장한 글을 그대로 되읽는다", (): void => {
    expect(parseDraftSet(makeDraftSetJson(SET))).toEqual(SET);
    expect(parseDraftSet(makeDraftSetJson({ ...SET, committed: "c9" })).committed).toBe("c9");
  });

  it("올린 커밋이 없으면 예전처럼 null 로 적는다", (): void => {
    expect(JSON.parse(makeDraftSetJson(SET))).toEqual({ ...SET, committed: null });
  });

  it("없거나 모양이 다르면 빈 묶음이다", (): void => {
    for (const text of ["", "null", "{", "[]", "3", '{"base":1,"files":{}}', '{"base":"c","files":[]}', '{"base":"c","files":{"a":{"text":1,"blobSha":"b"}}}']) {
      expect(parseDraftSet(text)).toEqual(EMPTY_DRAFTS);
    }
  });

  it("저장소와 이슈마다 열쇠가 다르다", (): void => {
    expect(getDraftKey("o/r", "claude/issue-3")).toBe("claude-dashboard:drafts:o/r:3");
    expect(getDraftKey("o/r", "main")).toBe("claude-dashboard:drafts:o/r:branch:main");
    expect(getDraftKey("o/r", "3")).not.toBe(getDraftKey("o/r", "claude/issue-3"));
  });
});

describe("updateDraft", (): void => {
  it("첫 수정이면 지금 커밋과 파일의 내용 번호를 적는다", (): void => {
    expect(updateDraft(EMPTY_DRAFTS, "a.ts", "새 글\n", "옛 글\n", "b1", "c1")).toEqual(SET);
  });

  it("이어 고칠 때는 처음 적은 기준을 그대로 둔다", (): void => {
    const next: DraftSet = updateDraft(SET, "a.ts", "또 고침\n", "옛 글\n", "b2", "c2");
    expect(next).toEqual({
      base: "c1",
      files: { "a.ts": { text: "또 고침\n", blobSha: "b1" } },
      committed: "",
    });
    expect(updateDraft(SET, "b.ts", "x", "", "b9", "c2").base).toBe("c1");
  });

  it("원본과 같아지면 수정에서 뺀다. 줄 끝만 다른 것은 같은 글로 본다", (): void => {
    expect(updateDraft(SET, "a.ts", "옛 글\n", "옛 글\r\n", "b1", "c1").files).toEqual({});
  });

  it("고른 파일의 수정만 버린다", (): void => {
    const two: DraftSet = updateDraft(SET, "b.ts", "x", "", "b9", "c1");
    expect(Object.keys(removeDrafts(two, ["a.ts"]).files)).toEqual(["b.ts"]);
  });
});

describe("getConflictPaths", (): void => {
  it("고치기 시작한 뒤 내용이 바뀌었거나 지워진 파일을 찾는다", (): void => {
    expect(getConflictPaths(SET, [{ path: "a.ts", type: "blob", mode: "100644", sha: "b1" }])).toEqual([]);
    expect(getConflictPaths(SET, [{ path: "a.ts", type: "blob", mode: "100644", sha: "b2" }])).toEqual(["a.ts"]);
    expect(getConflictPaths(SET, [])).toEqual(["a.ts"]);
  });

  it("받아들이면 지금 내용 위의 수정이 되고, 지워진 파일의 수정은 겹친 채로 남는다", (): void => {
    const two: DraftSet = updateDraft(SET, "gone.ts", "x", "", "b9", "c1");
    const entries = [{ path: "a.ts", type: "blob", mode: "100644", sha: "b2" }];
    const next: DraftSet = moveDraftsToBase(two, entries, "c2");
    expect(next).toEqual({
      base: "c2",
      files: {
        "a.ts": { text: "새 글\n", blobSha: "b2" },
        "gone.ts": { text: "x", blobSha: "b9" },
      },
      committed: "",
    });
    expect(getConflictPaths(next, entries)).toEqual(["gone.ts"]);
  });
});

describe("글 다듬기", (): void => {
  it("윈도우 줄 끝을 쓰는 파일은 커밋할 때 줄 끝을 되돌린다", (): void => {
    expect(makeEditorText("a\r\nb\r\n")).toBe("a\nb\n");
    expect(makeFileText("a\nB\n", "a\r\nb\r\n")).toBe("a\r\nB\r\n");
    expect(makeFileText("a\nB\n", "a\nb\n")).toBe("a\nB\n");
  });

  it("커밋 메시지를 <type>:<제목> 으로 만들고 설명은 빈 줄 뒤에 붙인다", (): void => {
    expect(makeCommitMessage("fix", "  안내 문구\n고침 ", "")).toBe("fix:안내 문구 고침");
    expect(makeCommitMessage("docs", "설명 보탬", " 왜 고쳤는지\n둘째 줄 \n")).toBe("docs:설명 보탬\n\n왜 고쳤는지\n둘째 줄");
  });

  it("파일이 탭으로 들여 쓰면 탭을, 아니면 빈칸 둘을 넣는다", (): void => {
    expect(getIndent("a\n\tb")).toBe("\t");
    expect(getIndent("a\n  b")).toBe("  ");
  });
});

describe("readFileSource", (): void => {
  const bytes = (...values: readonly number[]): Uint8Array => new Uint8Array(values);
  const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

  it("UTF-8 이고 줄 끝이 한 가지인 글은 고칠 수 있다", (): void => {
    expect(readFileSource(utf8("한글\nconst a = 1;\n"))).toEqual({
      text: "한글\nconst a = 1;\n",
      editBlock: "",
    });
    expect(readFileSource(utf8("a\r\nb\r\n")).editBlock).toBe("");
    expect(readFileSource(utf8("")).editBlock).toBe("");
    expect(readFileSource(utf8("끝에 줄 바꿈 없음")).editBlock).toBe("");
  });

  it("UTF-8 이 아닌 글(EUC-KR)은 보여 주되 고치지 못하게 한다", (): void => {
    const source: FileSource = readFileSource(bytes(0x2f, 0x2f, 0x20, 0xc7, 0xd1, 0xb1, 0xdb, 0x0a));
    expect(source.text).toContain("\uFFFD");
    expect(source.editBlock).toContain("UTF-8 이 아니에요");
  });

  it("원본에 진짜 � 글자가 UTF-8 로 들어 있으면 고칠 수 있다", (): void => {
    expect(readFileSource(utf8("a\uFFFDb\n")).editBlock).toBe("");
  });

  it("BOM 으로 시작하는 파일은 고치면 BOM 이 빠지므로 막는다", (): void => {
    expect(readFileSource(bytes(0xef, 0xbb, 0xbf, 0x61, 0x0a))).toEqual({
      text: "a\n",
      editBlock: expect.stringContaining("BOM"),
    });
  });

  it("줄 끝이 섞였거나 \\r 만 쓰는 파일은 고치지 않은 줄까지 바뀌므로 막는다", (): void => {
    for (const text of ["a\r\nb\nc\n", "a\nb\r\n", "a\rb\n", "a\r"]) {
      expect(readFileSource(utf8(text)).editBlock).toContain("섞여");
    }
  });

  it("NUL 이 든 파일은 글이 아니다", (): void => {
    expect(readFileSource(bytes(0x61, 0x00, 0x62)).editBlock).toContain("글이 아닌");
  });

  it("막지 않은 파일은 편집 칸을 거쳐도 바이트가 그대로 돌아온다", (): void => {
    for (const text of ["a\nb\n", "a\r\nb\r\n", "한\r\n글", ""]) {
      const source: FileSource = readFileSource(utf8(text));
      expect(makeFileText(makeEditorText(source.text), source.text)).toBe(text);
    }
  });
});

describe("findEditBlockByMode", (): void => {
  it("보통 파일과 실행 파일만 고칠 수 있고, 바로 가기(심볼릭 링크)와 다른 저장소를 가리키는 것은 막는다", (): void => {
    expect(findEditBlockByMode("100644")).toBe("");
    expect(findEditBlockByMode("100755")).toBe("");
    expect(findEditBlockByMode("120000")).toContain("바로 가기");
    expect(findEditBlockByMode("160000")).not.toBe("");
  });
});

describe("removeUploadedDrafts", (): void => {
  it("올린 글과 같은 수정만 비우고, 올리는 사이 더 고친 파일은 남긴다", (): void => {
    const two: DraftSet = updateDraft(SET, "b.ts", "x", "", "b9", "c1");
    const uploaded: Record<string, Draft> = two.files;
    const typedMore: DraftSet = updateDraft(two, "b.ts", "x 더 침", "", "b9", "c1");
    expect(removeUploadedDrafts(two, uploaded).files).toEqual({});
    expect(removeUploadedDrafts(typedMore, uploaded).files).toEqual({
      "b.ts": { text: "x 더 침", blobSha: "b9" },
    });
  });
});

describe("isRepositoryDraftKey", (): void => {
  it("이 저장소의 수정 열쇠만 고른다", (): void => {
    expect(isRepositoryDraftKey("o/r", getDraftKey("o/r", "claude/issue-7"))).toBe(true);
    expect(isRepositoryDraftKey("o/r", getDraftKey("o/r", "main"))).toBe(true);
    expect(isRepositoryDraftKey("o/r", getDraftKey("o/r2", "main"))).toBe(false);
    expect(isRepositoryDraftKey("o/r", "claude-dashboard-token:o/r")).toBe(false);
  });

  it("새 이슈 화면에서 쓰던 글도 함께 고른다", (): void => {
    expect(getNewIssueDraftKey("o/r")).toBe("claude-dashboard:drafts:o/r:new-issue:new");
    expect(getThreadDraftKey("o/r", "new")).toBe("claude-dashboard:drafts:o/r:new-issue:thread:new");
    expect(isRepositoryDraftKey("o/r", getThreadDraftKey("o/r", "mjk3x1a2"))).toBe(true);
    expect(isRepositoryDraftKey("o/r", getNewIssueDraftKey("o/r2"))).toBe(false);
  });
});
