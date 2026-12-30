// 이번 요청에서 읽는 스킬과 부를 수 있는 스킬의 목록. 프롬프트 칸 위에 뜬다
import { type ReactNode, useId } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import type { SkillRow } from "@/features/skills/types";
import styles from "./prompt.module.css";

interface SkillsPanelProps {
  alwaysNames: string[];
  calledNames: string[];
  skills: SkillRow[];
  isPending: boolean;
  error: Error | null;
  onCall: (name: string) => void;
}

export function SkillsPanel({
  alwaysNames,
  calledNames,
  skills,
  isPending,
  error,
  onCall,
}: SkillsPanelProps) {
  const usedNames = [...alwaysNames, ...calledNames];
  const otherSkills = skills.filter((skill) => !usedNames.includes(skill.name));
  return (
    // 목록 안의 글을 눌러도 초점이 칸 밖으로 나가지 않게 초점을 받는다
    <div className={styles.skills} role="region" aria-label="스킬" tabIndex={-1}>
      <SkillGroup title="늘 읽어요">
        {alwaysNames.map((name) => (
          <SkillLine key={name} name={name} skills={skills} />
        ))}
      </SkillGroup>
      {calledNames.length > 0 && (
        <SkillGroup title="이번 요청에서 불렀어요">
          {calledNames.map((name) => (
            <SkillLine key={name} name={name} skills={skills} />
          ))}
        </SkillGroup>
      )}
      {otherSkills.length > 0 && (
        <SkillGroup title="누르면 이번 요청에서 불러요">
          {otherSkills.map(({ name }) => (
            <SkillLine key={name} name={name} skills={skills} onCall={onCall} />
          ))}
        </SkillGroup>
      )}
      {isPending && <p role="status">쓸 수 있는 스킬을 읽는 중이에요.</p>}
      {error !== null && <QueryErrorNotice error={error} />}
    </div>
  );
}

function SkillGroup({ title, children }: { title: string; children: ReactNode }) {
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

function SkillLine({ name, skills, onCall }: SkillLineProps) {
  const textId = useId();
  // 목록을 아직 읽지 않았거나 엔진에만 든 스킬은 풀이가 없다
  const description = skills.find((skill) => skill.name === name)?.description;
  const line = (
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
      <Button
        className={styles.item}
        aria-label={`/${name} 부르기`}
        aria-describedby={textId}
        onClick={() => onCall(name)}
      >
        {line}
      </Button>
    </li>
  );
}
