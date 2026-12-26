import type { UseMutationResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { RepoPicker } from "@/features/skills/components/repo-picker";
import { SkillsRepositoryCheck } from "@/features/skills/components/skills-repository-check";
import { type SkillsConnectCardView, useSkillsConnectCard } from "@/features/skills/hooks/use-skills-connect-card";
import type { ConnectCheck } from "@/features/skills/types/connect-check";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";
import pickerStyles from "./source-picker.module.css";

function makeCheckText(check: ConnectCheck, repo: string): JSX.Element | string | null {
  switch (check.kind) {
    case "none":
      return null;
    case "checking":
      return "저장소를 확인하는 중이에요.";
    case "unreadable":
      return (
        <>
          <span className="data">{repo}</span> 저장소를 읽지 못했어요. 없는 저장소이거나 지금 토큰이 볼 수 없어요.
          다시 고르거나 아래에서 새로 만들 수 있어요.
        </>
      );
    case "empty":
      return "저장소를 읽을 수 있지만, 아직 아무것도 올리지 않은 빈 저장소예요.";
    case "searching":
      return "스킬을 찾는 중이에요.";
    case "noSkills":
      return "이 버전에서 스킬 폴더(skills/)를 찾지 못했어요. 스킬이 없는 저장소이거나 버전 이름이 틀렸을 수 있어요. 다른 저장소나 버전을 골라 주세요.";
    case "found":
      return (
        <>
          스킬 <span className="data">{check.skillCount}개</span> · 그룹{" "}
          <span className="data">{check.groupCount}개</span>를 찾았어요.
        </>
      );
  }
}

function isWarning(check: ConnectCheck): boolean {
  return check.kind === "unreadable" || check.kind === "empty" || check.kind === "noSkills";
}

function getFinderLabel(isFinding: boolean, isOff: boolean): string {
  if (isFinding) {
    return "찾기 닫기";
  }
  return isOff ? "저장소 찾기" : "다른 저장소 찾기";
}

interface SkillsConnectCardProps {
  readonly values: Readonly<Record<string, string>>;
  readonly save: UseMutationResult<void, Error, Readonly<Record<string, string>>>;
}

export function SkillsConnectCard({ values, save }: SkillsConnectCardProps): JSX.Element {
  const card: SkillsConnectCardView = useSkillsConnectCard(values, save);
  return (
    <section className={styles.card}>
      <h3>연결</h3>
      <p className={styles.intro}>
        Claude 가 일할 때마다 이 저장소의 스킬을 함께 읽어요.
      </p>
      <div className={pickerStyles.chosen}>
        <p className={pickerStyles.chosenName}>
          {card.isOff
            ? "아직 고른 스킬 저장소가 없어요."
            : <>스킬 저장소 <strong className="data">{card.repo}</strong></>}
        </p>
        <Button
          ref={card.findButtonRef}
          data-variant={card.isOff && !card.isFinding ? "primary" : undefined}
          aria-expanded={card.isFinding}
          onClick={card.toggleFinder}
        >
          {getFinderLabel(card.isFinding, card.isOff)}
        </Button>
        {card.isOff ? null : <Button onClick={(): void => card.pick("")}>연결 끊기</Button>}
      </div>
      {card.isFinding ? <RepoPicker connected={card.savedRepo} onPick={card.pick} onClose={card.closeFinder} /> : null}
      {/* 알림 자리를 늘 그려 두고 글만 바꿔야 화면 낭독기가 빠짐없이 읽는다 */}
      <p className={isWarning(card.check) ? styles.warning : pickerStyles.check} role="status">{makeCheckText(card.check, card.repo)}</p>
      {card.isOff
        ? null
        : (
          <SkillsRepositoryCheck
            repo={card.repo}
            gitRef={card.gitRef}
            savedRef={card.savedRef}
            onRefChange={card.changeRef}
            groups={card.groups}
            onGroupsChange={card.changeGroups}
            onCreated={card.saveCreated}
          />
        )}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <span className={card.isHintUnsaved ? pickerStyles.unsaved : styles.description} role="status">{card.hint}</span>
        <Button data-variant="primary" disabled={!card.canSave} onClick={card.submit}>
          저장
        </Button>
      </div>
      {card.saveError === null ? null : <QueryErrorNotice error={card.saveError} />}
    </section>
  );
}
