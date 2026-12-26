import type { JSX, KeyboardEvent, RefCallback } from "react";

import { Button } from "@/components/ui/button";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./source-picker.module.css";

interface RepoRowProps {
  readonly candidate: RankedCandidate;
  // 이 줄의 버튼을 목록이 기억하게 넘기는 ref. 화살표 키로 옆 줄에 포커스를 옮길 때 쓴다
  readonly buttonRef: RefCallback<HTMLButtonElement>;
  readonly onPick: (repo: string) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

/** 고를 수 있는 저장소 한 줄입니다. */
export function RepoRow({ candidate, buttonRef, onPick, onKeyDown }: RepoRowProps): JSX.Element {
  return (
    <li>
      {/* 저장소 이름과 설명은 GitHub 에서 온 글이라 글로만 그린다 */}
      <Button ref={buttonRef} className={styles.repoRow} onClick={(): void => onPick(candidate.fullName)} onKeyDown={onKeyDown}>
        <span className={styles.repoName}>
          <span className="data">{candidate.fullName}</span>
          {candidate.isConnected ? <span className={styles.tag}>지금 연결됨</span> : null}
          {candidate.isLikely && !candidate.isConnected ? <span className={styles.tag}>스킬 저장소로 보여요</span> : null}
        </span>
        <span className={styles.repoMeta}>
          {candidate.isPrivate ? "비공개" : "공개"}
          {candidate.updatedAt === ""
            ? null
            : <> · 마지막으로 고친 때 <time className="data" dateTime={candidate.updatedAt} title={fullTimeText(candidate.updatedAt)}>{shortTimeText(candidate.updatedAt)}</time></>}
        </span>
        <span className={styles.repoSummary} data-empty={candidate.description === ""}>
          {candidate.description === "" ? "설명이 없어요" : candidate.description}
        </span>
      </Button>
    </li>
  );
}
