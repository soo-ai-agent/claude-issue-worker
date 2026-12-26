import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import styles from "./how.module.css";

const FLOW: readonly string[] = ["착수", "일꾼", "테스터", "리뷰어", "지켜보기", "병합(사람 또는 자동)"];

/** 이슈 하나가 거치는 역할을 순서대로 보여 줍니다. */
export function RoleFlow(): JSX.Element {
  return (
    <Section title="흐름">
      <ol className={styles.flow}>
        {FLOW.map((step: string): JSX.Element => <li key={step}>{step}</li>)}
      </ol>
      <p className={styles.flowNote}>기본 설정에서 테스트 실패와 리뷰 지적은 각각 3번째 판정에서 멈추고, CI 실패는 2번까지 고쳐요. 멈추면 사람을 기다려요.</p>
    </Section>
  );
}
