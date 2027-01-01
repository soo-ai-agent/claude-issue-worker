import { describe, expect, it } from "vitest";

import { removeRunnerFolder } from "@/utils/runner-path";

describe("removeRunnerFolder", (): void => {
  it("러너 작업 폴더를 떼고 상대 경로만 남겨요", (): void => {
    expect(removeRunnerFolder("→ Read /home/runner/work/claude-worker-sandbox/claude-worker-sandbox/src/cart.js")).toBe("→ Read src/cart.js");
  });

  it("저장소 이름이 달라도, 한 줄에 여럿이어도 떼요", (): void => {
    expect(removeRunnerFolder("at /home/runner/work/x/y/a.js:1 and /home/runner/work/x/y/b.js:2")).toBe("at a.js:1 and b.js:2");
  });

  it("작업 폴더 자체는 . 으로 써요", (): void => {
    expect(removeRunnerFolder("cd /home/runner/work/x/x && ls")).toBe("cd . && ls");
    expect(removeRunnerFolder('"cwd":"/home/runner/work/x/x"')).toBe('"cwd":"."');
  });

  it("/tmp 와 다른 경로는 그대로 둬요", (): void => {
    expect(removeRunnerFolder("/tmp/claude-abc/out.txt /home/runner/.npm")).toBe("/tmp/claude-abc/out.txt /home/runner/.npm");
  });

  it("JSON 문자열 안의 경로도 따옴표를 지키며 떼요", (): void => {
    const text: string = '{"file_path":"/home/runner/work/a/b/src/cart.js"}';
    expect(JSON.parse(removeRunnerFolder(text))).toEqual({ file_path: "src/cart.js" });
  });

  it('작업 폴더 바로 뒤의 JSON 이스케이프(\\" \\n)를 삼키지 않아요', (): void => {
    const quoted: string = JSON.stringify({ c: 'cd "/home/runner/work/a/a" && ls' });
    expect(JSON.parse(removeRunnerFolder(quoted))).toEqual({ c: 'cd "." && ls' });
    const output: string = JSON.stringify({ o: "/home/runner/work/a/a\nsrc\ntest" });
    expect(JSON.parse(removeRunnerFolder(output))).toEqual({ o: ".\nsrc\ntest" });
  });
});
