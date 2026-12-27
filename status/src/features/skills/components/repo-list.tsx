// 고를 수 있는 저장소 목록. 위아래 화살표로 줄 사이를 옮겨 다닐 수 있다
import { type KeyboardEvent, type Ref, useRef } from "react";

import { Button } from "@/components/ui/button";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./source-picker.module.css";
import type { RankedCandidate } from "@/features/skills/types";

interface RepoListProps {
  rows: RankedCandidate[];
  onPick: (repo: string) => void;
}

export function RepoList({ rows, onPick }: RepoListProps) {
  // 줄마다 그 버튼. 화살표로 옮겨 갈 때 초점을 준다
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const nextIndex = event.key === "ArrowDown" ? index + 1 : index - 1;
    const nextButton = buttonsRef.current[nextIndex];
    if (nextButton) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  return (
    <ul className={styles.repos} aria-label="고를 수 있는 저장소">
      {rows.map((candidate, index) => (
        <li key={candidate.fullName}>
          <RepoButton
            candidate={candidate}
            buttonRef={(button) => {
              buttonsRef.current[index] = button;
            }}
            onPick={onPick}
            onKeyDown={(event) => moveFocus(event, index)}
          />
        </li>
      ))}
    </ul>
  );
}

interface RepoButtonProps {
  candidate: RankedCandidate;
  buttonRef: Ref<HTMLButtonElement>;
  onPick: (repo: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function RepoButton({ candidate, buttonRef, onPick, onKeyDown }: RepoButtonProps) {
  const { fullName, description, isPrivate, updatedAt, isConnected, isLikelySkillRepo } = candidate;
  return (
    <Button
      ref={buttonRef}
      className={styles.repoRow}
      onClick={() => onPick(fullName)}
      onKeyDown={onKeyDown}
    >
      <span className={styles.repoName}>
        <span className="data">{fullName}</span>
        {isConnected && <span className={styles.tag}>지금 연결됨</span>}
        {isLikelySkillRepo && !isConnected && (
          <span className={styles.tag}>스킬 저장소로 보여요</span>
        )}
      </span>
      <span className={styles.repoMeta}>
        {isPrivate ? "비공개" : "공개"}
        {updatedAt !== "" && (
          <>
            {" "}
            · 마지막으로 고친 때{" "}
            <time className="data" dateTime={updatedAt} title={getFullTimeText(updatedAt)}>
              {getShortTimeText(updatedAt)}
            </time>
          </>
        )}
      </span>
      <span className={styles.repoSummary} data-empty={description === ""}>
        {description === "" ? "설명이 없어요" : description}
      </span>
    </Button>
  );
}
