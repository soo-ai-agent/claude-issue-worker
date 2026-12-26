import type { JSX, ReactNode } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { StatusTone } from "@/types/status-tone";
import styles from "./settings.module.css";

interface CheckRowProps {
  readonly name: string;
  // 어디에 있는 무엇인지(파일 경로나 Secret 이름)
  readonly path?: string;
  readonly detail?: ReactNode;
  readonly isOptional?: boolean;
  readonly tone: StatusTone;
  readonly label: string;
}

/** 설치 점검의 한 줄입니다. 다 갖춘 줄은 이름과 상태만 보이고, 손볼 것이 있는 줄만 어디의 무엇인지 알립니다. */
export function CheckRow({ name, path, detail, isOptional = false, tone, label }: CheckRowProps): JSX.Element {
  return (
    <li>
      <span className={styles.checkName}>
        <strong>{name}</strong>
        {isOptional ? <span className={styles.optional}>선택</span> : null}
        {path === undefined || tone === StatusTone.OK ? null : <span className={styles.code}>{path}</span>}
        {detail === undefined || tone === StatusTone.OK ? null : <span className={styles.checkDetail}>{detail}</span>}
      </span>
      <StatusBadge tone={tone} label={label} />
    </li>
  );
}
