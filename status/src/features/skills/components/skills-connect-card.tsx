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

// 고른 저장소를 확인한 결과를 알림 자리에 적을 글로 바꾼다. 저장소 이름과 수는 데이터라 데이터 색으로 감싼다
function checkText(check: ConnectCheck, repo: string): JSX.Element | string | null {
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

function finderLabel(isFinding: boolean, isOff: boolean): string {
  if (isFinding) {
    return "찾기 닫기";
  }
  return isOff ? "저장소 찾기" : "다른 저장소 찾기";
}

interface SkillsConnectCardProps {
  readonly values: Readonly<Record<string, string>>;
  // 설정을 저장하는 변경. 저장하면 이 카드가 새로 그려지므로, 저장 결과가 남게 부모가 들고 내려 준다
  readonly save: UseMutationResult<void, Error, Readonly<Record<string, string>>>;
}

/** 공유 스킬 저장소를 GitHub 목록에서 찾아 고르고, 버전과 그룹을 골라 설정에 저장하는 카드입니다. */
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
          {finderLabel(card.isFinding, card.isOff)}
        </Button>
        {card.isOff ? null : <Button onClick={(): void => card.pick("")}>연결 끊기</Button>}
      </div>
      {card.isFinding ? <RepoPicker connected={card.savedRepo} onPick={card.pick} onClose={card.closeFinder} /> : null}
      {/* 늘 그려 둔 알림 자리 하나에서 글만 바꿔, 화면 낭독기가 빠짐없이 읽게 한다 */}
      <p className={isWarning(card.check) ? styles.warning : pickerStyles.check} role="status">{checkText(card.check, card.repo)}</p>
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
      {/* 버튼 줄의 두 클래스는 서로 다른 CSS 파일의 것이라 한 이름으로 묶지 못했다(다른 파일끼리 composes 하면 실리는 순서가 바뀐다) */}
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
