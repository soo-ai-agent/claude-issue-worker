// 모델, 노력, 스킬을 보여 주고 고르는 줄. 프롬프트 칸과 「이슈로 맡기기」가 함께 쓴다
import type { ReactNode, Ref } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { CLAUDE_EFFORTS, CLAUDE_MODELS } from "@/config/claude";
import { usePromptSkills } from "@/features/prompt/hooks/use-prompt-skills";
import type { PromptReader } from "@/features/prompt/types";
import type { SkillRow } from "@/features/skills/types";
import { changePromptChoice, usePromptChoice } from "@/features/prompt/hooks/use-prompt-choice";
import styles from "./prompt.module.css";

interface PromptToolbarProps {
  reader: PromptReader;
  calledSkills: string[];
  isSkillsOpen: boolean;
  onToggleSkills: (isOpen: boolean) => void;
  // 스킬을 눌러 글에 「/이름」을 넣는다. 글 칸이 없으면 주지 않는다
  onCallSkill?: (name: string) => void;
  modelRef?: Ref<HTMLSelectElement>;
  effortRef?: Ref<HTMLSelectElement>;
}

export function PromptToolbar({
  reader,
  calledSkills,
  isSkillsOpen,
  onToggleSkills,
  onCallSkill,
  modelRef,
  effortRef,
}: PromptToolbarProps) {
  const { model, effort } = usePromptChoice();
  const { defaultModel, alwaysNames, skills, isPending, error } = usePromptSkills(
    reader,
    isSkillsOpen,
  );
  // 「/model 이름」으로 고른 모델은 목록에 없을 수 있다
  const isListedModel = CLAUDE_MODELS.some((item) => item.value === model);
  const usedNames = [...new Set([...alwaysNames, ...calledSkills])];
  const otherSkills = skills.filter((skill) => !usedNames.includes(skill.name));

  return (
    <div className={styles.toolbar}>
      <label className={styles.choice}>
        <span>모델</span>
        <select
          ref={modelRef}
          value={model}
          onChange={(event) => changePromptChoice({ model: event.target.value })}
        >
          <option value="">기본{defaultModel !== "" && ` (${defaultModel})`}</option>
          {CLAUDE_MODELS.map((item) => (
            <option key={item.value} value={item.value} title={item.help}>
              {item.name}
            </option>
          ))}
          {model !== "" && !isListedModel && <option value={model}>{model}</option>}
        </select>
      </label>
      <label className={styles.choice}>
        <span>노력</span>
        <select
          ref={effortRef}
          value={effort}
          onChange={(event) => changePromptChoice({ effort: event.target.value })}
        >
          <option value="">기본</option>
          {CLAUDE_EFFORTS.map((item) => (
            <option key={item.value} value={item.value} title={item.help}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <Button
        className={styles.skillsButton}
        aria-expanded={isSkillsOpen}
        onClick={() => onToggleSkills(!isSkillsOpen)}
      >
        적용된 스킬 <span className="data">{usedNames.length}</span>
      </Button>
      {isSkillsOpen && (
        <div className={styles.skills} role="region" aria-label="스킬">
          <SkillGroup title="늘 읽어요">
            {alwaysNames.map((name) => (
              <SkillLine key={name} name={name} skill={findSkill(skills, name)} />
            ))}
          </SkillGroup>
          {calledSkills.length > 0 && (
            <SkillGroup title="이번 요청에서 불렀어요">
              {calledSkills.map((name) => (
                <SkillLine key={name} name={name} skill={findSkill(skills, name)} />
              ))}
            </SkillGroup>
          )}
          {otherSkills.length > 0 && (
            <SkillGroup title="필요하면 Claude 가 골라 읽어요">
              {otherSkills.map((skill) => (
                <SkillLine key={skill.name} name={skill.name} skill={skill} onCall={onCallSkill} />
              ))}
            </SkillGroup>
          )}
          {isPending && <p role="status">쓸 수 있는 스킬을 읽는 중이에요.</p>}
          {error !== null && <QueryErrorNotice error={error} />}
        </div>
      )}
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
  // 목록을 아직 읽지 않았거나 엔진에 든 스킬이면 undefined
  skill: SkillRow | undefined;
  onCall?: (name: string) => void;
}

function SkillLine({ name, skill, onCall }: SkillLineProps) {
  return (
    <li>
      {onCall === undefined ? (
        <span className={styles.skillName}>{name}</span>
      ) : (
        <Button
          className={styles.skillName}
          aria-label={`/${name} 부르기`}
          onClick={() => onCall(name)}
        >
          /{name}
        </Button>
      )}
      <span className={styles.skillText} title={skill?.description}>
        {skill?.description}
      </span>
    </li>
  );
}

function findSkill(skills: SkillRow[], name: string): SkillRow | undefined {
  return skills.find((skill) => skill.name === name);
}
