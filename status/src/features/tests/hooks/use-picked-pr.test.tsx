import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { usePickedPr, type PickedPr } from "@/features/tests/hooks/use-picked-pr";

function Picked({ prs }: { prs: number[] }): string {
  const { picked, missing }: PickedPr = usePickedPr(prs);
  return `picked=${picked} missing=${missing}`;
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
    expect(readPicked("/tests/captures?pr=12", [21, 20])).toBe("picked=null missing=12");
    expect(readPicked("/tests/captures?pr=20", [21, 20])).toBe("picked=20 missing=null");
    expect(readPicked("/tests/captures", [21, 20])).toBe("picked=21 missing=null");
    expect(readPicked("/tests/captures?pr=abc", [21, 20])).toBe("picked=21 missing=null");
    expect(readPicked("/tests/captures?pr=12", [])).toBe("picked=null missing=null");
  });
});
