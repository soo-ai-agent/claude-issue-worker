import type { ChangeEvent, FormEvent, JSX, RefObject } from "react";

import { Button } from "@/components/ui/button";
import type { RepoPickerView } from "@/features/skills/hooks/use-repo-picker";
import styles from "./source-picker.module.css";

interface RepoAddressFormProps {
  readonly picker: RepoPickerView;
  readonly inputRef: RefObject<HTMLInputElement | null>;
}

export function RepoAddressForm({ picker, inputRef }: RepoAddressFormProps): JSX.Element {
  function pickTyped(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    picker.pickTyped();
  }

  return (
    <details className={styles.more} open={picker.isListFailed || picker.isEmpty}>
      <summary>주소를 알고 있어요</summary>
      <form className={styles.typed} onSubmit={pickTyped}>
        <label className={styles.find}>
          저장소 주소
          <input
            ref={inputRef}
            placeholder="https://github.com/소유자/저장소"
            value={picker.typed}
            onChange={(event: ChangeEvent<HTMLInputElement>): void => picker.changeTyped(event.target.value)}
          />
        </label>
        <Button type="submit">이 저장소 확인</Button>
      </form>
      <p className={styles.status}>
        소유자/저장소만 적어도 돼요.
      </p>
      {picker.problem === null ? null : <p className={styles.problem} role="alert">{picker.problem}</p>}
    </details>
  );
}
