import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { CaptureCard } from "@/features/tests/components/capture-card";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import styles from "./tests.module.css";

/** 종류가 같은 캡처 묶음(웹 화면, 모바일 화면)입니다. */
export function CaptureGroupSection({ group, onOpen }: { readonly group: CaptureGroup; readonly onOpen: (name: string) => void }): JSX.Element {
  return (
    <Section title={`${group.title} ${group.shots.length}장`} card={false}>
      <div className={styles.captures} data-kind={group.kind}>
        {group.shots.map((shot: CaptureShot): JSX.Element => <CaptureCard key={shot.name} shot={shot} onOpen={onOpen} />)}
      </div>
    </Section>
  );
}
