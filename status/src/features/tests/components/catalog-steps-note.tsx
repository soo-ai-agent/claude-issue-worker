import type { JSX } from "react";

import { StepsNote } from "@/features/tests/types/steps-note";
import page from "./tests.module.css";

/** 「하는 일」을 읽는 중인지, 읽지 못했는지, 아직 적힌 적이 없는지만 알린다. 적혀 있으면 테스트마다 보이므로 말하지 않는다 */
export function CatalogStepsNote({ note }: { readonly note: StepsNote }): JSX.Element {
  if (note === StepsNote.PENDING) {
    return <p className={page.muted}>「하는 일」을 읽는 중이에요…</p>;
  }
  if (note === StepsNote.FAILED) {
    return <p className={page.warn}>「하는 일」을 읽지 못한 보고가 있어요. 잠시 뒤 다시 열어 주세요.</p>;
  }
  if (note === StepsNote.NONE_WRITTEN) {
    return <p className={page.muted}>테스트가 「하는 일」은 테스터가 테스트를 새로 쓰거나 고칠 때 적어요. 아직 적힌 것이 없어요.</p>;
  }
  return <></>;
}
