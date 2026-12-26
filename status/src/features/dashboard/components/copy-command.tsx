import { type JSX, useState } from "react";

import { Button } from "@/components/ui/button";
import styles from "@/features/dashboard/components/person-todo.module.css";

/** 사람이 돌려 볼 명령 한 줄과 복사 버튼입니다. 복사하지 못하는 브라우저에서는 명령을 누르면 모두 골라져요. */
export function CopyCommand({ command }: { readonly command: string }): JSX.Element {
  const [isCopied, setIsCopied] = useState<boolean>(false);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(command);
      setIsCopied(true);
    } catch {
      // 브라우저가 막으면 복사했다고 알리지 않는다. 명령은 눌러서 골라 복사할 수 있다
      setIsCopied(false);
    }
  }

  return (
    <div className={styles.command}>
      <code className={styles.commandText}>{command}</code>
      <Button onClick={copy}>{isCopied ? "복사했어요" : "복사"}</Button>
    </div>
  );
}
