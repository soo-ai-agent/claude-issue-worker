import { type ChangeEvent, type FormEvent, type JSX, type KeyboardEvent, type RefCallback, type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { TOKEN_PATH } from "@/config/paths";
import { RepoRow } from "@/features/skills/components/repo-row";
import { type RepoPickerView, useRepoPicker } from "@/features/skills/hooks/use-repo-picker";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import styles from "./source-picker.module.css";

interface RepoPickerProps {
  // 지금 연결된 저장소. 없으면 빈 글자
  readonly connected: string;
  readonly onPick: (repo: string) => void;
  readonly onClose: () => void;
}

/** GitHub 의 저장소 목록에서 스킬 저장소를 고릅니다. 그릴 때 목록을 읽으므로, 사람이 「저장소 찾기」를 연 뒤에만 그립니다. */
export function RepoPicker({ connected, onPick, onClose }: RepoPickerProps): JSX.Element {
  const picker: RepoPickerView = useRepoPicker(connected, onPick);
  const typedInputRef: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement>(null);
  // 줄마다의 버튼. 화살표 키로 옆 줄에 포커스를 옮길 때 저장소 이름으로 찾는다
  const rowButtonsRef: RefObject<Map<string, HTMLButtonElement>> = useRef<Map<string, HTMLButtonElement>>(new Map());

  // 목록을 못 읽으면 직접 적는 칸으로 바로 이어 가게 한다.
  // 사람이 누른 것이 아니라 조회가 실패한 때에 포커스(React 밖의 것)를 옮기는 일이라 핸들러가 아닌 effect 에 둔다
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

  // 위아래 화살표로 줄 사이를 옮긴다. Tab 한 번이면 목록을 벗어난다
  function moveRow(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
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
                      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>): void => moveRow(event, index)}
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
