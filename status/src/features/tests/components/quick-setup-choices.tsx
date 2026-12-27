import type { SetupAdvice } from "@/features/tests/utils/tester-setup";
import styles from "./quick-setup.module.css";

interface QuickSetupChoicesProps {
  readonly groupName: string;
  readonly advice: SetupAdvice;
  readonly pickedId: string | undefined;
  readonly onPick: (id: string) => void;
}

export function QuickSetupChoices({ groupName, advice, pickedId, onPick }: QuickSetupChoicesProps) {
  return (
    <fieldset className={styles.choices}>
      <legend>어떤 테스트로 확인할까요?</legend>
      {advice.options.map((option) => (
        <label key={option.id}>
          <input
            type="radio"
            name={groupName}
            checked={option.id === pickedId}
            onChange={() => onPick(option.id)}
          />
          {option.label}
        </label>
      ))}
      {advice.project === null
        ? <p className={styles.note}>잘 모르겠으면 이 저장소를 만든 사람에게 무엇으로 만들었는지 물어보세요.</p>
        : null}
    </fieldset>
  );
}
