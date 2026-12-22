import type { UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { REPOSITORY, TOKEN_PATH } from "@/config/dashboard";
import { checkSkillsRepository } from "@/features/settings/utils/shared-skills";
import { useGetRepoCandidates } from "@/features/skills/hooks/use-get-repo-candidates";
import { useSearchRepos } from "@/features/skills/hooks/use-search-repos";
import {
  filterCandidates, rankCandidates, type RankedCandidate, type RepoCandidate, repoNameOf, searchTermOf, shouldSearchMore,
} from "@/features/skills/utils/skill-source";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/features/skills/components/source-picker.module.css";

// 지금 작업 저장소의 주인(조직이나 사용자). 그 주인의 저장소를 후보와 검색 범위로 쓴다
const OWNER: string = REPOSITORY.split("/")[0];

function RepoRow({ candidate, onPick }: { candidate: RankedCandidate; onPick: (repo: string) => void }): JSX.Element {
  return (
    <li>
      {/* 저장소 이름과 설명은 GitHub 에서 온 글이라 글로만 그린다 */}
      <button type="button" className={styles.repoRow} onClick={(): void => onPick(candidate.fullName)}>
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
        <span className={`${styles.repoSummary} ${candidate.description === "" ? styles.repoSummaryEmpty : ""}`}>
          {candidate.description === "" ? "설명이 없어요" : candidate.description}
        </span>
      </button>
    </li>
  );
}

/**
 * GitHub 의 저장소 목록에서 스킬 저장소를 고릅니다. 그릴 때 목록을 읽으므로, 사람이 「저장소 찾기」를 연 뒤에만 그립니다.
 *
 * @param connected - 지금 연결된 저장소. 없으면 빈 글자.
 */
export function RepoPicker(props: { connected: string; onPick: (repo: string) => void; onClose: () => void }): JSX.Element {
  const { connected, onPick } = props;
  const [term, setTerm] = useState<string>("");
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const typedInput = useRef<HTMLInputElement>(null);
  const candidatesQuery: UseQueryResult<readonly RepoCandidate[], Error> = useGetRepoCandidates(OWNER);
  const candidates: readonly RepoCandidate[] = candidatesQuery.data ?? [];
  const listedCount: number = filterCandidates(candidates, term).length;
  const searchTerm: string = candidatesQuery.isPending || !shouldSearchMore(candidates.length, listedCount) ? "" : searchTermOf(term);
  const searchQuery: UseQueryResult<readonly RepoCandidate[], Error> = useSearchRepos(OWNER, searchTerm);
  // 검색 결과는 앞선 낱말의 것이 남아 있을 수 있어, 받아 둔 목록과 합친 뒤 지금 낱말로 다시 거른다
  const rows: RankedCandidate[] = filterCandidates(
    rankCandidates([...candidates, ...(searchTerm === "" ? [] : searchQuery.data ?? [])], connected), term,
  );
  const isSearching: boolean = searchTerm !== "" && searchQuery.data === undefined && !searchQuery.isError;
  const hasSearchFailed: boolean = searchTerm !== "" && searchQuery.isError;
  const isListFailed: boolean = candidatesQuery.isError;
  // 고를 줄이 없으면 직접 적는 칸을 펼쳐 둔다
  const isEmpty: boolean = !candidatesQuery.isPending && !isSearching && rows.length === 0;

  // 목록을 못 읽으면 직접 적는 칸으로 바로 이어 가게 한다
  useEffect(() => {
    if (isListFailed) {
      typedInput.current?.focus();
    }
  }, [isListFailed]);

  function pickTyped(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const name: string = repoNameOf(typed);
    const found: string | null = name === "" ? "저장소 주소를 적어 주세요." : checkSkillsRepository(name);
    setProblem(found === null ? null : `${found} 예: soo-ai-agent/agent-skills 또는 https://github.com/soo-ai-agent/agent-skills`);
    if (found === null) {
      onPick(name);
    }
  }

  // 위아래 화살표로 줄 사이를 옮긴다. Tab 한 번이면 목록을 벗어난다
  function moveRow(event: KeyboardEvent<HTMLUListElement>): void {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const buttons: HTMLButtonElement[] = [...event.currentTarget.querySelectorAll("button")];
    const next: HTMLButtonElement | undefined = buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : -1)];
    if (next !== undefined) {
      event.preventDefault();
      next.focus();
    }
  }

  let status: string = "";
  if (candidatesQuery.isPending) {
    status = "GitHub 에서 저장소 목록을 가져오는 중이에요.";
  } else if (isSearching && rows.length === 0) {
    status = `목록에 없어 ${OWNER} 의 저장소에서 더 찾는 중이에요.`;
  } else if (rows.length > 0) {
    status = `저장소 ${rows.length}개. 쓸 저장소를 눌러 고르세요.`;
    if (hasSearchFailed) {
      status += " 지금은 GitHub 에서 더 찾지 못해 받아 둔 목록만 보여 줘요.";
    }
  } else if (hasSearchFailed) {
    status = "지금은 GitHub 에서 더 찾지 못했어요. 잠시 뒤 다시 하거나 아래에 저장소 주소를 적어 주세요.";
  } else if (!isListFailed) {
    status = term.trim() === ""
      ? "지금 토큰으로 볼 수 있는 저장소가 없어요. 아래에 저장소 주소를 적어 주세요."
      : "이름이 맞는 저장소를 찾지 못했어요. 다른 조직의 저장소라면 아래에 저장소 주소를 적어 주세요.";
  }

  return (
    <div
      className={styles.picker}
      onKeyDown={(event): void => {
        if (event.key === "Escape") {
          props.onClose();
        }
      }}
    >
      {isListFailed
        ? (
          <p className={styles.problem} role="alert">
            지금 토큰으로는 저장소 목록을 읽지 못했어요. 아래에 저장소 주소를 직접 적어 주세요.
            토큰이 볼 수 있는 저장소는 <Link to={TOKEN_PATH}>토큰 화면</Link>에서 확인해요.
          </p>
        )
        : (
          <>
            <label className={styles.find}>
              저장소 이름으로 찾기
              <input
                type="search"
                placeholder="예: skills"
                value={term}
                autoFocus
                onChange={(event): void => setTerm(event.target.value)}
              />
            </label>
            <p className={styles.status} role="status" aria-live="polite">{status}</p>
            {rows.length === 0
              ? null
              : (
                <ul className={styles.repos} aria-label="고를 수 있는 저장소" onKeyDown={moveRow}>
                  {rows.map((candidate: RankedCandidate) => <RepoRow key={candidate.fullName} candidate={candidate} onPick={onPick} />)}
                </ul>
              )}
          </>
        )}
      <details className={styles.more} open={isListFailed || isEmpty}>
        <summary>주소를 알고 있어요</summary>
        <form className={styles.typed} onSubmit={pickTyped}>
          <label className={styles.find}>
            저장소 주소
            <input
              ref={typedInput}
              placeholder="https://github.com/소유자/저장소"
              value={typed}
              onChange={(event): void => setTyped(event.target.value)}
            />
          </label>
          <button type="submit">이 저장소 확인</button>
        </form>
        <p className={styles.status}>
          목록에 없는 저장소(다른 조직의 공개 저장소 등)는 GitHub 에서 그 저장소를 열고 브라우저 주소를 붙여 넣어요. 소유자/저장소만 적어도 돼요.
        </p>
        {problem === null ? null : <p className={styles.problem} role="alert">{problem}</p>}
      </details>
    </div>
  );
}
