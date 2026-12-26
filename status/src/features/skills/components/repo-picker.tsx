import { type ChangeEvent, type FormEvent, type JSX, type KeyboardEvent, type RefCallback, type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { TOKEN_PATH } from "@/config/paths";
import { RepoRow } from "@/features/skills/components/repo-row";
import { type RepoPickerView, useRepoPicker } from "@/features/skills/hooks/use-repo-picker";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import styles from "./source-picker.module.css";

interface RepoPickerProps {
  readonly connected: string;
  readonly onPick: (repo: string) => void;
  readonly onClose: () => void;
}

export function RepoPicker({ connected, onPick, onClose }: RepoPickerProps): JSX.Element {
  const picker: RepoPickerView = useRepoPicker(connected, onPick);
  const typedInputRef: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement>(null);
  const rowButtonsRef: RefObject<Map<string, HTMLButtonElement>> = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect((): void => {
    if (picker.isListFailed) {
      typedInputRef.current?.focus();
    }
  }, [picker.isListFailed]);

  function rememberRow(fullName: string): RefCallback<HTMLButtonElement> {
    return (button: HTMLButtonElement | null): (() => void) => {
      if (button !== null) {
        rowButtonsRef.current.set(fullName, button);
      }
      return (): void => {
        rowButtonsRef.current.delete(fullName);
      };
    };
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    const next: RankedCandidate | null = picker.rows[index + (event.key === "ArrowDown" ? 1 : -1)] ?? null;
    const button: HTMLButtonElement | null = next === null ? null : rowButtonsRef.current.get(next.fullName) ?? null;
    if (button !== null) {
      event.preventDefault();
      button.focus();
    }
  }

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      onClose();
    }
  }

  function pickTyped(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    picker.pickTyped();
  }

  return (
    <div className={styles.picker} onKeyDown={closeOnEscape}>
      {picker.isListFailed
        ? (
          <p className={styles.problem} role="alert">
            지금 토큰으로는 저장소 목록을 읽지 못했어요. 아래에 저장소 주소를 직접 적어 주세요.
            토큰이 볼 수 있는 저장소는 <Link to={TOKEN_PATH}>토큰 화면</Link>에서 확인해요.
          </p>
        )
        : (
          <>
            <label className={styles.find}>
              저장소 이름으로 찾기
              <input
                type="search"
                placeholder="예: skills"
                value={picker.term}
                autoFocus
                onChange={(event: ChangeEvent<HTMLInputElement>): void => picker.changeTerm(event.target.value)}
              />
            </label>
            <p className={styles.status} role="status" aria-live="polite">{picker.statusText}</p>
            {picker.rows.length === 0
              ? null
              : (
                <ul className={styles.repos} aria-label="고를 수 있는 저장소">
                  {picker.rows.map((candidate: RankedCandidate, index: number): JSX.Element => (
                    <RepoRow
                      key={candidate.fullName}
                      candidate={candidate}
                      buttonRef={rememberRow(candidate.fullName)}
                      onPick={onPick}
                      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => moveFocus(event, index)}
                    />
                  ))}
                </ul>
              )}
          </>
        )}
      <details className={styles.more} open={picker.isListFailed || picker.isEmpty}>
        <summary>주소를 알고 있어요</summary>
        <form className={styles.typed} onSubmit={pickTyped}>
          <label className={styles.find}>
            저장소 주소
            <input
              ref={typedInputRef}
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
    </div>
  );
}
