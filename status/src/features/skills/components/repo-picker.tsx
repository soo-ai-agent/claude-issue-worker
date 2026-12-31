import { type UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type KeyboardEvent, type Ref, useEffect, useRef, useState, type ChangeEvent, type JSX, type RefObject } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { TOKEN_PATH } from "@/config/paths";
import { getRepositoryProblem } from "@/features/skills/utils/shared-skills";
import { cleanSearchTerm, filterCandidates, readRepoName, shouldSearchMore, sortCandidates } from "@/features/skills/utils/skill-source";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./source-picker.module.css";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import baseStyles from "@/components/ui/base.module.css";
import { useGetRepoSearch } from "@/features/skills/hooks/use-get-repo-search";
import { useGetRepoCandidates } from "@/features/skills/hooks/use-get-repo-candidates";

const OWNER: string = REPOSITORY.split("/")[0];
// GitHub 검색은 1분에 30번까지라 입력을 멈춘 뒤에만 보낸다
const SEARCH_DELAY_MS: number = 500;

interface RepoPickerProps {
  connected: string;
  onPick: (repo: string) => void;
  onClose: () => void;
}

export function RepoPicker({ connected, onPick, onClose }: RepoPickerProps): JSX.Element {
  const [term, setTerm] = useState<string>("");
  const listQuery: UseQueryResult<RepoCandidate[], Error> = useGetRepoCandidates(OWNER);
  const listed: RepoCandidate[] = listQuery.data ?? [];

  const listedCount: number = filterCandidates(listed, term).length;
  const isSearchNeeded: boolean = !listQuery.isPending && shouldSearchMore(listed.length, listedCount);
  const searchTerm: string = isSearchNeeded ? cleanSearchTerm(term) : "";
  const [delayedTerm, setDelayedTerm] = useState<string>("");
  useEffect((): (() => void) => {
    const timer: number = window.setTimeout((): void => setDelayedTerm(searchTerm), SEARCH_DELAY_MS);
    return (): void => window.clearTimeout(timer);
  }, [searchTerm]);
  const isTypingDone: boolean = delayedTerm !== "" && delayedTerm === searchTerm;
  const searchQuery: UseQueryResult<RepoCandidate[], Error> = useGetRepoSearch(OWNER, delayedTerm, isTypingDone);
  const searched: RepoCandidate[] = searchTerm === "" ? [] : (searchQuery.data ?? []);
  const isSearchFailed: boolean = searchTerm !== "" && searchQuery.isLoadingError;
  const isSearching: boolean = searchTerm !== "" && searchQuery.data === undefined && !searchQuery.isLoadingError;

  const rows: RankedCandidate[] = filterCandidates(sortCandidates([...listed, ...searched], connected), term);
  const isNothingFound: boolean = !listQuery.isPending && !isSearching && rows.length === 0;

  function getStatusText(): string {
    if (listQuery.isPending) {
      return "GitHub 에서 저장소 목록을 가져오는 중이에요.";
    }
    if (rows.length > 0 && isSearchFailed) {
      return `저장소 ${rows.length}개 · 지금은 GitHub 에서 더 찾지 못해 받아 둔 목록만 보여 줘요.`;
    }
    if (rows.length > 0) {
      return `저장소 ${rows.length}개`;
    }
    if (isSearching) {
      return `목록에 없어 ${OWNER} 의 저장소에서 더 찾는 중이에요.`;
    }
    if (isSearchFailed) {
      return "지금은 GitHub 에서 더 찾지 못했어요. 잠시 뒤 다시 하거나 아래에 저장소 주소를 적어 주세요.";
    }
    if (term.trim() !== "") {
      return "이름이 맞는 저장소를 찾지 못했어요. 다른 조직의 저장소라면 아래에 저장소 주소를 적어 주세요.";
    }
    return "지금 토큰으로 볼 수 있는 저장소가 없어요. 아래에 저장소 주소를 적어 주세요.";
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      onClose();
    }
  }

  return (
    <div className={styles.picker} onKeyDown={closeOnEscape}>
      {listQuery.isLoadingError ? (
        <p className={styles.problem} role="alert">
          지금 토큰으로는 저장소 목록을 읽지 못했어요. 아래에 저장소 주소를 직접 적어 주세요. 토큰이 볼 수 있는 저장소는 <Link to={TOKEN_PATH}>토큰 화면</Link>에서 확인해요.
        </p>
      ) : (
        <>
          <label className={styles.find}>
            저장소 이름으로 찾기
            <input type="search" placeholder="예: skills" value={term} autoFocus onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setTerm(event.target.value)} />
          </label>
          <p className={styles.status} role="status" aria-live="polite">
            {getStatusText()}
          </p>
          {rows.length > 0 ? <RepoList rows={rows} onPick={onPick} /> : <></>}
        </>
      )}
      <AddressForm isListFailed={listQuery.isLoadingError} isOpen={listQuery.isLoadingError || isNothingFound} onPick={onPick} />
    </div>
  );
}

interface RepoListProps {
  rows: RankedCandidate[];
  onPick: (repo: string) => void;
}

function RepoList({ rows, onPick }: RepoListProps): JSX.Element {
  const buttonsRef: RefObject<(HTMLButtonElement | null)[]> = useRef<(HTMLButtonElement | null)[]>([]);

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const nextIndex: number = event.key === "ArrowDown" ? index + 1 : index - 1;
    const nextButton: HTMLButtonElement | null = buttonsRef.current[nextIndex];
    if (nextButton) {
      event.preventDefault();
      nextButton.focus();
    }
  }

  return (
    <ul className={styles.repos} aria-label="고를 수 있는 저장소">
      {rows.map(
        (candidate: RankedCandidate, index: number): JSX.Element => (
          <li key={candidate.fullName}>
            <RepoButton
              candidate={candidate}
              buttonRef={(button: HTMLButtonElement | null): void => {
                buttonsRef.current[index] = button;
              }}
              onPick={onPick}
              onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => moveFocus(event, index)}
            />
          </li>
        ),
      )}
    </ul>
  );
}

interface RepoButtonProps {
  candidate: RankedCandidate;
  buttonRef: Ref<HTMLButtonElement>;
  onPick: (repo: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

function RepoButton({ candidate, buttonRef, onPick, onKeyDown }: RepoButtonProps): JSX.Element {
  const { fullName, description, isPrivate, updatedAt, isConnected, isLikelySkillRepo }: RankedCandidate = candidate;
  return (
    <Button ref={buttonRef} className={styles.repoRow} onClick={(): void => onPick(fullName)} onKeyDown={onKeyDown}>
      <span className={styles.repoName}>
        <span className={baseStyles.data}>{fullName}</span>
        {isConnected ? <span className={styles.tag}>지금 연결됨</span> : <></>}
        {isLikelySkillRepo && !isConnected ? <span className={styles.tag}>스킬 저장소로 보여요</span> : <></>}
      </span>
      <span className={styles.repoMeta}>
        {isPrivate ? "비공개" : "공개"}
        {updatedAt !== "" ? (
          <>
            {" "}
            · 마지막으로 고친 때{" "}
            <time className={baseStyles.data} dateTime={updatedAt} title={getFullTimeText(updatedAt)}>
              {getShortTimeText(updatedAt)}
            </time>
          </>
        ) : (
          <></>
        )}
      </span>
      <span className={styles.repoSummary} data-empty={description === ""}>
        {description === "" ? "설명이 없어요" : description}
      </span>
    </Button>
  );
}

interface AddressFormProps {
  isListFailed: boolean;
  isOpen: boolean;
  onPick: (repo: string) => void;
}

function AddressForm({ isListFailed, isOpen, onPick }: AddressFormProps): JSX.Element {
  const [address, setAddress] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const inputRef: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement>(null);

  useEffect((): void => {
    if (isListFailed) {
      inputRef.current?.focus();
    }
  }, [isListFailed]);

  function pickAddress(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const repo: string = readRepoName(address);
    const repoProblem: string | null = repo === "" ? "저장소 주소를 적어 주세요." : getRepositoryProblem(repo);
    if (repoProblem === null) {
      setProblem(null);
      onPick(repo);
    } else {
      const example: string = "예: soo-ai-agent/agent-skills 또는 https://github.com/soo-ai-agent/agent-skills";
      setProblem(`${repoProblem} ${example}`);
    }
  }

  return (
    <details className={styles.more} open={isOpen}>
      <summary>주소를 알고 있어요</summary>
      <form className={styles.typed} onSubmit={pickAddress}>
        <label className={styles.find}>
          저장소 주소
          <input
            ref={inputRef}
            placeholder="https://github.com/소유자/저장소"
            value={address}
            onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setAddress(event.target.value)}
          />
        </label>
        <Button type="submit">이 저장소 확인</Button>
      </form>
      <p className={styles.status}>소유자/저장소만 적어도 돼요.</p>
      {problem !== null ? (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      ) : (
        <></>
      )}
    </details>
  );
}
