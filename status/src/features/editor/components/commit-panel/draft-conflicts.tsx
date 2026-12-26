import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import styles from "@/features/editor/components/commit-panel.module.css";

interface DraftConflictsProps {
  readonly conflicts: readonly string[];
  readonly isBaseMoved: boolean;
  // 고치기 시작할 때 본 커밋과 지금 보는 커밋
  readonly base: string;
  readonly codeRef: string;
  readonly onAccept: () => void;
}

/** 고치기 시작한 뒤에 새 커밋이 올라왔다고 알립니다. 내가 고친 파일을 그 커밋이 건드렸으면 확인받아요. */
export function DraftConflicts({conflicts, isBaseMoved, base, codeRef, onAccept}: DraftConflictsProps): JSX.Element {
  if (conflicts.length > 0) {
    return (
      <div className={styles.warning} role="status">
        <p>
          <strong>그 사이 바뀐 파일이 있어요.</strong> 내가 고치기 시작한 뒤에 다른 커밋이 이 파일을 고쳤거나 지웠어요.
          이대로 올리면 그 커밋이 바꾼 내용이 내 것으로 덮여요. 「바뀐 곳 보기」에서 지워질 줄(−)을 확인해 주세요.
        </p>
        <ul>{conflicts.map((path: string): JSX.Element => <li key={path}><code className="data">{path}</code></li>)}</ul>
        <Button onClick={onAccept}>확인했어요, 내 수정으로 올릴게요</Button>
      </div>
    );
  }
  if (isBaseMoved) {
    return (
      <div className={styles.info} role="status">
        <p>
          고치기 시작한 뒤에 새 커밋이 올라왔어요(<code className="data">{base.slice(0, 7)}</code> → <code className="data">{codeRef.slice(0, 7)}</code>).
          내가 고친 파일은 그 커밋이 건드리지 않아서 그대로 올릴 수 있어요.
        </p>
        <Button onClick={onAccept}>알겠어요</Button>
      </div>
    );
  }
  return <></>;
}
