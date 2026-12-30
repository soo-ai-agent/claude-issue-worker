// 「저장소」 화면의 연결 카드. 스킬 저장소와 버전, 그룹을 골라 설정 파일에 저장한다
import { type UseMutationResult, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { type ReactNode, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { SETTINGS_PATH } from "@/config/paths";
import { skillEntriesOptions, skillsRepositoryOptions } from "@/features/skills/api/shared-skills";
import { RepoPicker } from "@/features/skills/components/repo-picker";
import { SkillsRepositoryCheck } from "@/features/skills/components/skills-repository-check";
import { splitNames } from "@/features/skills/utils/shared-skills";
import { makeConnectionSettings } from "@/features/skills/utils/skill-settings";
import { isSameConnection } from "@/features/skills/utils/skill-source";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";
import pickerStyles from "./source-picker.module.css";
import type { SharedSkillEntry, SkillsRepository } from "@/features/skills/types";

// 역할마다 늘 읽을 스킬을 고르는 화면
const ROLE_SKILLS_PATH = `${SETTINGS_PATH}/skills`;

interface SkillsConnectCardProps {
  values: Record<string, string>;
  save: UseMutationResult<void, Error, Record<string, string>>;
}

export function SkillsConnectCard({ values, save }: SkillsConnectCardProps) {
  const saved = {
    repo: values.CLAUDE_SKILLS_REPO ?? "",
    ref: values.CLAUDE_SKILLS_REF ?? "",
    groups: splitNames(values.CLAUDE_SKILLS_GROUPS),
  };
  // 저장하기 전에 고르고 있는 값. 저장소가 빈 글자면 연결하지 않은 것이다
  const [repo, setRepo] = useState(saved.repo);
  const [gitRef, setGitRef] = useState(saved.ref);
  const [groups, setGroups] = useState(saved.groups);
  const [isFinding, setIsFinding] = useState(false);
  const findButtonRef = useRef<HTMLButtonElement>(null);
  const isOff = repo === "";

  const repositoryQuery = useQuery(skillsRepositoryOptions(repo));
  const found = repositoryQuery.data;
  // 볼 수 없거나 빈 저장소면 이름을 비워 스킬을 묻지 않는다
  const readableRepo = found && found.headSha !== "" ? repo : "";
  const defaultBranch = found?.repository.default_branch ?? "";
  const readRef = gitRef === "" ? defaultBranch : gitRef;
  const entriesQuery = useQuery(skillEntriesOptions(readableRepo, readRef));

  const isChanged = !isSameConnection(saved, { repo, ref: gitRef, groups });
  const isReadable = isOff || Boolean(found);
  const check = makeCheckMessage(repo, repositoryQuery, entriesQuery);

  function closeFinder() {
    setIsFinding(false);
    findButtonRef.current?.focus();
  }

  // 저장된 저장소를 다시 고르면 저장된 버전과 그룹도 되살린다
  function pickRepo(picked: string) {
    if (picked !== repo) {
      const isSavedRepo = picked === saved.repo;
      setGitRef(isSavedRepo ? saved.ref : "");
      setGroups(isSavedRepo ? saved.groups : []);
    }
    setRepo(picked);
    closeFinder();
  }

  function getSaveHint() {
    if (save.isPending) {
      return "저장하는 중이에요.";
    }
    if (isChanged) {
      return getUnsavedHint(isOff, isReadable, entriesQuery.data?.length === 0);
    }
    if (save.isSuccess) {
      const savedText = "설정 파일(.github/claude.yml)에 저장했어요. 다음 실행부터 적용돼요.";
      if (saved.repo === "") {
        return savedText;
      }
      return (
        <>
          {savedText} 늘 읽게 하려면 <Link to={ROLE_SKILLS_PATH}>설정 › 스킬</Link>에서 역할에
          실어요.
        </>
      );
    }
    return saved.repo === "" ? null : "바뀐 것이 없어요.";
  }

  return (
    <section className={styles.card}>
      <h3>연결</h3>
      <p className={styles.intro}>
        연결하면 Claude 가 일할 때마다 이 저장소의 스킬을 받아 와요. 늘 읽게 하려면{" "}
        <Link to={ROLE_SKILLS_PATH}>설정 › 스킬</Link>에서 역할에 실어요.
      </p>
      <div className={pickerStyles.chosen}>
        <p className={pickerStyles.chosenName}>
          {isOff ? (
            "아직 고른 스킬 저장소가 없어요."
          ) : (
            <>
              스킬 저장소 <strong className="data">{repo}</strong>
            </>
          )}
        </p>
        <Button
          ref={findButtonRef}
          data-variant={isOff && !isFinding ? "primary" : undefined}
          aria-expanded={isFinding}
          onClick={() => setIsFinding(!isFinding)}
        >
          {getFinderLabel(isFinding, isOff)}
        </Button>
        {!isOff && <Button onClick={() => pickRepo("")}>연결 끊기</Button>}
      </div>
      {isFinding && <RepoPicker connected={saved.repo} onPick={pickRepo} onClose={closeFinder} />}
      {/* 알림 자리를 늘 그려 두고 글만 바꿔야 화면 낭독기가 빠짐없이 읽는다 */}
      <p className={check.isWarning ? styles.warning : pickerStyles.check} role="status">
        {check.text}
      </p>
      {!isOff && (
        <SkillsRepositoryCheck
          repo={repo}
          gitRef={gitRef}
          savedRef={repo === saved.repo ? saved.ref : ""}
          onRefChange={setGitRef}
          groups={groups}
          onGroupsChange={setGroups}
          onCreated={() => save.mutate(makeConnectionSettings(repo, "", []))}
        />
      )}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <span
          className={isChanged && !save.isPending ? pickerStyles.unsaved : styles.description}
          role="status"
        >
          {getSaveHint()}
        </span>
        <Button
          data-variant="primary"
          disabled={!isChanged || !isReadable || save.isPending}
          onClick={() => save.mutate(makeConnectionSettings(repo, gitRef, groups))}
        >
          저장
        </Button>
      </div>
      {save.isError && <QueryErrorNotice error={save.error} />}
    </section>
  );
}

function getFinderLabel(isFinding: boolean, isOff: boolean): string {
  if (isFinding) {
    return "찾기 닫기";
  }
  return isOff ? "저장소 찾기" : "다른 저장소 찾기";
}

function getUnsavedHint(isOff: boolean, isReadable: boolean, hasNoSkills: boolean): string {
  if (isOff) {
    return "저장하면 공유 스킬을 꺼요.";
  }
  if (!isReadable) {
    return "저장소를 읽을 수 있어야 저장할 수 있어요.";
  }
  if (hasNoSkills) {
    return "스킬이 없는 저장소지만 저장할 수 있어요.";
  }
  return "바뀐 것이 있어요 · 저장해야 적용돼요";
}

interface CheckMessage {
  text: ReactNode;
  isWarning: boolean;
}

// 고른 저장소를 읽을 수 있는지, 그 안에 스킬이 있는지 알리는 글
function makeCheckMessage(
  repo: string,
  repositoryQuery: UseQueryResult<SkillsRepository | null, Error>,
  entriesQuery: UseQueryResult<SharedSkillEntry[], Error>,
): CheckMessage {
  // 읽다가 난 오류는 SkillsRepositoryCheck 가 알린다
  if (repo === "" || repositoryQuery.isLoadingError) {
    return { text: null, isWarning: false };
  }
  if (repositoryQuery.isPending) {
    return { text: "저장소를 확인하는 중이에요.", isWarning: false };
  }
  if (repositoryQuery.data === null) {
    const text = (
      <>
        <span className="data">{repo}</span> 저장소를 읽지 못했어요. 없는 저장소이거나 지금 토큰이
        볼 수 없어요. 다시 고르거나 아래에서 새로 만들 수 있어요.
      </>
    );
    return { text, isWarning: true };
  }
  if (repositoryQuery.data.headSha === "") {
    const text = "저장소를 읽을 수 있지만, 아직 아무것도 올리지 않은 빈 저장소예요.";
    return { text, isWarning: true };
  }
  if (entriesQuery.isPending) {
    return { text: "스킬을 찾는 중이에요.", isWarning: false };
  }
  if (entriesQuery.isLoadingError) {
    return { text: null, isWarning: false };
  }
  const entries = entriesQuery.data;
  if (entries.length === 0) {
    const text =
      "이 버전에서 스킬 폴더(skills/)를 찾지 못했어요. 스킬이 없는 저장소이거나 버전 이름이 틀렸을 수 있어요. 다른 저장소나 버전을 골라 주세요.";
    return { text, isWarning: true };
  }
  const groups = new Set(entries.map((entry) => entry.group));
  const text = (
    <>
      스킬 <span className="data">{entries.length}개</span> · 그룹{" "}
      <span className="data">{groups.size}개</span>를 찾았어요.
    </>
  );
  return { text, isWarning: false };
}
