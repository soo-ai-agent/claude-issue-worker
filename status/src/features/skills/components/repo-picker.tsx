// 스킬 저장소로 쓸 저장소를 찾는 창. 이름으로 찾아 고르거나 주소를 직접 적는다
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { TOKEN_PATH } from "@/config/paths";
import { repoCandidatesOptions, repoSearchOptions } from "@/features/skills/api/skill-sources";
import { RepoList } from "@/features/skills/components/repo-list";
import { checkSkillsRepository } from "@/features/skills/utils/shared-skills";
import {
  cleanSearchTerm,
  filterCandidates,
  readRepoName,
  shouldSearchMore,
  sortCandidates,
} from "@/features/skills/utils/skill-source";
import styles from "./source-picker.module.css";

const OWNER = REPOSITORY.split("/")[0];
// GitHub 검색은 1분에 30번까지라 입력을 멈춘 뒤에만 보낸다
const SEARCH_DELAY_MS = 500;

interface RepoPickerProps {
  connected: string;
  onPick: (repo: string) => void;
  onClose: () => void;
}

export function RepoPicker({ connected, onPick, onClose }: RepoPickerProps) {
  const [term, setTerm] = useState("");
  const listQuery = useQuery(repoCandidatesOptions(OWNER));
  const listed = listQuery.data ?? [];

  // 받아 둔 목록에서 찾지 못할 때만 GitHub 에서 더 찾는다. 찾지 않을 때는 빈 글자다
  const listedCount = filterCandidates(listed, term).length;
  const needsSearch = !listQuery.isPending && shouldSearchMore(listed.length, listedCount);
  const searchTerm = needsSearch ? cleanSearchTerm(term) : "";
  const [delayedTerm, setDelayedTerm] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDelayedTerm(searchTerm), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);
  const isTypingDone = delayedTerm !== "" && delayedTerm === searchTerm;
  const searchQuery = useQuery(repoSearchOptions(OWNER, delayedTerm, isTypingDone));
  const searched = searchTerm === "" ? [] : (searchQuery.data ?? []);
  const isSearchFailed = searchTerm !== "" && searchQuery.isError;
  const isSearching = searchTerm !== "" && searchQuery.data === undefined && !searchQuery.isError;

  const rows = filterCandidates(sortCandidates([...listed, ...searched], connected), term);
  const isNothingFound = !listQuery.isPending && !isSearching && rows.length === 0;

  function getStatusText() {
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

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      onClose();
    }
  }

  return (
    <div className={styles.picker} onKeyDown={closeOnEscape}>
      {listQuery.isError ? (
        <p className={styles.problem} role="alert">
          지금 토큰으로는 저장소 목록을 읽지 못했어요. 아래에 저장소 주소를 직접 적어 주세요. 토큰이
          볼 수 있는 저장소는 <Link to={TOKEN_PATH}>토큰 화면</Link>에서 확인해요.
        </p>
      ) : (
        <>
          <label className={styles.find}>
            저장소 이름으로 찾기
            <input
              type="search"
              placeholder="예: skills"
              value={term}
              autoFocus
              onChange={(event) => setTerm(event.target.value)}
            />
          </label>
          <p className={styles.status} role="status" aria-live="polite">
            {getStatusText()}
          </p>
          {rows.length > 0 && <RepoList rows={rows} onPick={onPick} />}
        </>
      )}
      <AddressForm
        isListFailed={listQuery.isError}
        isOpen={listQuery.isError || isNothingFound}
        onPick={onPick}
      />
    </div>
  );
}

interface AddressFormProps {
  isListFailed: boolean;
  isOpen: boolean;
  onPick: (repo: string) => void;
}

// 저장소 주소나 소유자/저장소를 직접 적는 자리
function AddressForm({ isListFailed, isOpen, onPick }: AddressFormProps) {
  const [address, setAddress] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 목록을 읽지 못하면 주소를 적는 수밖에 없으므로 바로 적을 수 있게 한다
  useEffect(() => {
    if (isListFailed) {
      inputRef.current?.focus();
    }
  }, [isListFailed]);

  function pickAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const repo = readRepoName(address);
    const repoProblem = repo === "" ? "저장소 주소를 적어 주세요." : checkSkillsRepository(repo);
    if (repoProblem === null) {
      setProblem(null);
      onPick(repo);
    } else {
      const example =
        "예: soo-ai-agent/agent-skills 또는 https://github.com/soo-ai-agent/agent-skills";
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
            onChange={(event) => setAddress(event.target.value)}
          />
        </label>
        <Button type="submit">이 저장소 확인</Button>
      </form>
      <p className={styles.status}>소유자/저장소만 적어도 돼요.</p>
      {problem !== null && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
    </details>
  );
}
