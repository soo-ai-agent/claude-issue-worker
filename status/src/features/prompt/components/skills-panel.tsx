import { type ReactNode, useId, type JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { getSkillSettingsPath } from "@/config/paths";
import type { AgentPart } from "@/features/skills/types/agent-part";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { AGENT_PARTS, isHelpfulSkill } from "@/features/skills/utils/skill-settings";
import styles from "./prompt.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface SkillsPanelProps {
  part: AgentPart;
  alwaysNames: string[];
  calledNames: string[];
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
  onCall: (name: string) => void;
}

export function SkillsPanel({ part, alwaysNames, calledNames, skills, isPending, error, onCall }: SkillsPanelProps): JSX.Element {
  const usedNames: string[] = [...alwaysNames, ...calledNames];
  const unusedSkills: SkillRow[] = skills.filter((skill: SkillRow): boolean => !usedNames.includes(skill.name));
  const helpfulSkills: SkillRow[] = unusedSkills.filter((skill: SkillRow): boolean => isHelpfulSkill(skill.name, part));
  const otherSkills: SkillRow[] = unusedSkills.filter((skill: SkillRow): boolean => !helpfulSkills.includes(skill));
  const partName: string = AGENT_PARTS[part].name;
  return (
    // 목록 안의 글을 눌러도 초점이 칸 밖으로 나가지 않게 초점을 받는다
    <div className={styles.skills} role="region" aria-label="스킬" tabIndex={-1}>
      {/* 같은 탭에서 열면 쓰던 글이 사라지는 칸이 있다 */}
      <Link className={styles.settings} to={getSkillSettingsPath(part)} target="_blank">
        늘 읽을 스킬 바꾸기 ↗<span className={baseStyles.srOnly}> (새 탭)</span>
      </Link>
      <SkillGroup title={`${partName} · 늘 읽어요`}>
        {alwaysNames.map(
          (name: string): JSX.Element => (
            <SkillLine key={name} name={name} skills={skills} />
          ),
        )}
      </SkillGroup>
      {calledNames.length > 0 ? (
        <SkillGroup title="이번 요청에서 불렀어요">
          {calledNames.map(
            (name: string): JSX.Element => (
              <SkillLine key={name} name={name} skills={skills} />
            ),
          )}
        </SkillGroup>
      ) : (
        <></>
      )}
      {helpfulSkills.length > 0 ? (
        <SkillGroup title={`${partName} · 도움되는 스킬. 누르면 이번 요청에서 불러요`}>
          {helpfulSkills.map(
            ({ name }: SkillRow): JSX.Element => (
              <SkillLine key={name} name={name} skills={skills} onCall={onCall} />
            ),
          )}
        </SkillGroup>
      ) : (
        <></>
      )}
      {otherSkills.length > 0 ? (
        <SkillGroup title="그 밖의 스킬. 누르면 이번 요청에서 불러요">
          {otherSkills.map(
            ({ name }: SkillRow): JSX.Element => (
              <SkillLine key={name} name={name} skills={skills} onCall={onCall} />
            ),
          )}
        </SkillGroup>
      ) : (
        <></>
      )}
      {isPending ? <p role="status">쓸 수 있는 스킬을 읽는 중이에요.</p> : <></>}
      {error !== null ? <QueryErrorNotice error={error} /> : <></>}
    </div>
  );
}

function SkillGroup({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section>
      <h4>{title}</h4>
      <ul>{children}</ul>
    </section>
  );
}

interface SkillLineProps {
  name: string;
  skills: SkillRow[];
  onCall?: (name: string) => void;
}

function SkillLine({ name, skills, onCall }: SkillLineProps): JSX.Element {
  const textId: string = useId();
  const description: string | undefined = skills.find((skill: SkillRow): boolean => skill.name === name)?.description;
  const line: JSX.Element = (
    <>
      <span className={styles.itemName}>{name}</span>
      <span id={textId} className={styles.itemText} title={description}>
        {description}
      </span>
    </>
  );
  if (onCall === undefined) {
    return <li className={styles.item}>{line}</li>;
  }
  return (
    <li>
      <Button className={styles.item} aria-label={`/${name} 부르기`} aria-describedby={textId} onClick={(): void => onCall(name)}>
        {line}
      </Button>
    </li>
  );
}
