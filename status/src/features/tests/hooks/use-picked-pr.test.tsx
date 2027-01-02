import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";

function Picked({ prs }: { prs: number[] }): string {
  const { choice } = usePickedPr(prs);
  return choice.kind === "none" ? choice.kind : `${choice.kind} ${choice.pr}`;
}

function readPicked(address: string, prs: number[]): string {
  return renderToString(
    <MemoryRouter initialEntries={[address]}>
      <Picked prs={prs} />
    </MemoryRouter>,
  );
}

describe("usePickedPr", (): void => {
  it("주소의 PR 이 목록에 없으면 다른 PR 을 대신 고르지 않는다", (): void => {
    expect(readPicked("/tests/captures?pr=12", [21, 20])).toBe("missing 12");
    expect(readPicked("/tests/captures?pr=20", [21, 20])).toBe("picked 20");
    expect(readPicked("/tests/captures", [21, 20])).toBe("picked 21");
    expect(readPicked("/tests/captures?pr=abc", [21, 20])).toBe("picked 21");
    expect(readPicked("/tests/captures?pr=12", [])).toBe("none");
  });
});
