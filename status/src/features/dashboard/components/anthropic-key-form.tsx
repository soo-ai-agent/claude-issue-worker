import { type FormEvent, type JSX, useState } from "react";

import { ANTHROPIC_KEY_URL, looksLikeAnthropicKey } from "@/features/dashboard/utils/key-links";
import { saveAnthropicKey } from "@/lib/anthropic-key";
import styles from "@styles/app/routes/form.module.css";

interface Props {
  readonly onSaved: (key: string) => void;
}

/** Anthropic API 키를 받습니다. 키 모양으로 붙여 넣으면 바로 저장합니다. */
export function AnthropicKeyForm({ onSaved }: Props): JSX.Element {
  const [key, setKey] = useState<string>("");
  const wrong: boolean = key.trim() !== "" && !looksLikeAnthropicKey(key);

  function save(value: string): void {
    saveAnthropicKey(value.trim());
    setKey("");
    onSaved(value.trim());
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    save(key);
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <ol className={styles.hint}>
        <li><a href={ANTHROPIC_KEY_URL} target="_blank" rel="noreferrer">Claude Console 의 API 키 화면</a>에서 Create key 로 키를 만들어요.</li>
        <li>복사한 키를 아래에 붙여 넣으면 바로 저장돼요.</li>
      </ol>
      <label className={styles.field}>
        <span>Anthropic API 키 <small>이 브라우저에만 저장되고 api.anthropic.com 으로만 가요. 공용 PC 에서는 쓰지 말고, 사용 한도를 건 키를 쓰세요.</small></span>
        <input
          type="password" required autoComplete="off" value={key} placeholder="sk-ant-..."
          aria-invalid={wrong}
          onChange={(event): void => setKey(event.target.value)}
          onPaste={(event): void => {
            const pasted: string = event.clipboardData.getData("text");
            if (looksLikeAnthropicKey(pasted)) {
              event.preventDefault();
              save(pasted);
            }
          }}
        />
      </label>
      {wrong ? <p className={styles.hint} role="alert">Anthropic 키는 sk-ant- 로 시작해요.</p> : null}
      <div className={styles.actions}>
        <button type="submit" data-variant="primary">저장</button>
      </div>
    </form>
  );
}
