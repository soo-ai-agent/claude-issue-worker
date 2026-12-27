import { describe, expect, it } from "vitest";

import { EngineLabel, LABEL_INFOS, ROLES, RoleKey } from "@/config/engine";

const LABELS = Object.values(EngineLabel);

describe("engine", () => {
  it("역할마다 key 가 하나씩 있어요", () => {
    expect(ROLES.map((role) => role.key).toSorted()).toEqual(Object.values(RoleKey).toSorted());
  });

  it("넘겨줌의 라벨과 다음 역할이 모두 있어요", () => {
    const keys = ROLES.map((role) => role.key);
    for (const role of ROLES) {
      for (const handoff of role.handoffs) {
        expect(handoff.nextRole === null || keys.includes(handoff.nextRole)).toBe(true);
        for (const label of handoff.labels) {
          expect(LABELS).toContain(label);
        }
      }
    }
  });

  it("문구에 쓴 claude-* 라벨이 모두 있어요", () => {
    for (const role of ROLES) {
      for (const text of [
        role.trigger,
        ...role.steps,
        ...role.handoffs.map((handoff) => handoff.when),
      ]) {
        for (const match of text.matchAll(/`(claude(?:-[a-z]+)?)`/g)) {
          if (!text.includes(`\`${match[1]}\` 브랜치`)) {
            expect(LABELS).toContain(match[1]);
          }
        }
      }
    }
  });

  it("라벨 사전이 라벨을 빠짐없이 한 번씩 설명해요", () => {
    expect(LABEL_INFOS.map((info) => info.label).toSorted()).toEqual(LABELS.toSorted());
  });
});
