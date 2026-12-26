import type { JSX } from "react";

import { Count } from "@/features/impact/components/count";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import styles from "./impact-section.module.css";

/** 한 단계에서 영향 받는 파일 목록입니다. 접고 펼 수 있어요. */
export function HopFiles({group, isOpen}: { group: ImpactGroup; isOpen: boolean }): JSX.Element {
  const isCut: boolean = group.files.length < group.hop.files;
  return (
    <details className={styles.fold} open={isOpen}>
      <summary>
        <Count value={group.hop.hop} />단계 · 파일 <Count value={group.hop.files} />개
        {isCut ? <> 중 <Count value={group.files.length} />개 표시</> : <></>}
      </summary>
      {group.files.length === 0
        ? <p className={styles.rest}>이 단계의 파일은 목록에 싣지 않았어요.</p>
        : (
          <ul className={styles.paths}>
            {group.files.map((file: ImpactFile): JSX.Element => (
              <li key={file.path}>
                <code>{file.path}</code>
                {file.test ? <span className={styles.test}>테스트</span> : <></>}
              </li>
            ))}
          </ul>
        )}
    </details>
  );
}
