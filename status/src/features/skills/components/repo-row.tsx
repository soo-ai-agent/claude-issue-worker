import type { KeyboardEvent, RefCallback } from "react";

import { Button } from "@/components/ui/button";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./source-picker.module.css";

interface RepoRowProps {
  candidate: RankedCandidate;
  buttonRef: RefCallback<HTMLButtonElement>;
  onPick: (repo: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export function RepoRow({ candidate, buttonRef, onPick, onKeyDown }: RepoRowProps) {
  return (
    <li>
      <Button
        ref={buttonRef}
        className={styles.repoRow}
        onClick={() => onPick(candidate.fullName)}
        onKeyDown={onKeyDown}
      >
        <span className={styles.repoName}>
          <span className="data">{candidate.fullName}</span>
          {candidate.isConnected ? <span className={styles.tag}>지금 연결됨</span> : null}
          {candidate.isLikelySkillRepo && !candidate.isConnected ? (
            <span className={styles.tag}>스킬 저장소로 보여요</span>
          ) : null}
        </span>
        <span className={styles.repoMeta}>
          {candidate.isPrivate ? "비공개" : "공개"}
          {candidate.updatedAt === "" ? null : (
            <>
              {" "}
              · 마지막으로 고친 때{" "}
              <time
                className="data"
                dateTime={candidate.updatedAt}
                title={getFullTimeText(candidate.updatedAt)}
              >
                {getShortTimeText(candidate.updatedAt)}
              </time>
            </>
          )}
        </span>
        <span className={styles.repoSummary} data-empty={candidate.description === ""}>
          {candidate.description === "" ? "설명이 없어요" : candidate.description}
        </span>
      </Button>
    </li>
  );
}
