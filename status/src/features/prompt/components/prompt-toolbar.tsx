import type { Ref } from "react";

import { Button } from "@/components/ui/button";
import { CLAUDE_EFFORTS, CLAUDE_MODELS } from "@/config/claude";
import { changePromptChoice, usePromptChoice } from "@/features/prompt/hooks/use-prompt-choice";
import styles from "./prompt.module.css";

interface PromptToolbarProps {
  defaultModel: string;
  usedSkillCount: number;
  isSkillsOpen: boolean;
  onToggleSkills: () => void;
  modelRef: Ref<HTMLSelectElement>;
  effortRef: Ref<HTMLSelectElement>;
}

export function PromptToolbar({
  defaultModel,
  usedSkillCount,
  isSkillsOpen,
  onToggleSkills,
  modelRef,
  effortRef,
}: PromptToolbarProps) {
  const { model, effort } = usePromptChoice();
  // 「/model 이름」으로 고른 모델은 목록에 없을 수 있다
  const isListedModel = CLAUDE_MODELS.some((item) => item.value === model);
  return (
    <div className={styles.toolbar}>
      <select
        ref={modelRef}
        aria-label="모델"
        value={model}
        onChange={(event) => changePromptChoice({ model: event.target.value })}
      >
        <option value="">{defaultModel === "" ? "기본 모델" : `${defaultModel} (기본)`}</option>
        {CLAUDE_MODELS.map((item) => (
          <option key={item.value} value={item.value} title={item.help}>
            {item.name}
          </option>
        ))}
        {model !== "" && !isListedModel && <option value={model}>{model}</option>}
      </select>
      <select
        ref={effortRef}
        aria-label="노력"
        value={effort}
        onChange={(event) => changePromptChoice({ effort: event.target.value })}
      >
        <option value="">노력 기본</option>
        {CLAUDE_EFFORTS.map((item) => (
          <option key={item.value} value={item.value} title={item.help}>
            노력 {item.name}
          </option>
        ))}
      </select>
      <Button
        aria-label={`적용된 스킬 ${usedSkillCount}개`}
        aria-expanded={isSkillsOpen}
        onClick={onToggleSkills}
      >
        스킬 {usedSkillCount}
      </Button>
    </div>
  );
}
