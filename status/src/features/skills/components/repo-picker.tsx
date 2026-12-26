import { type ChangeEvent, type JSX, type KeyboardEvent, type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

import { TOKEN_PATH } from "@/config/paths";
import { RepoAddressForm } from "@/features/skills/components/repo-address-form";
import { RepoList } from "@/features/skills/components/repo-list";
import { type RepoPickerView, useRepoPicker } from "@/features/skills/hooks/use-repo-picker";
import styles from "./source-picker.module.css";

interface RepoPickerProps {
  readonly connected: string;
  readonly onPick: (repo: string) => void;
  readonly onClose: () => void;
}

export function RepoPicker({ connected, onPick, onClose }: RepoPickerProps): JSX.Element {
  const picker: RepoPickerView = useRepoPicker(connected, onPick);
  const addressInputRef: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement>(null);

  useEffect((): void => {
    if (picker.isListFailed) {
      addressInputRef.current?.focus();
    }
  }, [picker.isListFailed]);

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "Escape") {
      onClose();
    }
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
            {picker.rows.length === 0 ? null : <RepoList rows={picker.rows} onPick={onPick} />}
          </>
        )}
      <RepoAddressForm picker={picker} inputRef={addressInputRef} />
    </div>
  );
}
