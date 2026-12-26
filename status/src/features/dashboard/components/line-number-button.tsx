import type { JSX, KeyboardEvent, MouseEvent, RefCallback } from "react";

import { Button } from "@/components/ui/button";
import styles from "@/components/ui/selectable-code.module.css";

export interface LineNumberButtonProps {
  readonly ref: RefCallback<HTMLButtonElement>;
  readonly lineNumber: number;
  readonly isPicked: boolean;
  readonly isTabStop: boolean;
  readonly onPick: (event: MouseEvent<HTMLButtonElement>, lineNumber: number) => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export function LineNumberButton({ ref, lineNumber, isPicked, isTabStop, onPick, onKeyDown }: LineNumberButtonProps): JSX.Element {
  return (
    <Button
      ref={ref}
      className={styles.number}
      data-line={lineNumber}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={`${lineNumber}번째 줄 고르기`}
      aria-pressed={isPicked}
      onClick={(event: MouseEvent<HTMLButtonElement>): void => onPick(event, lineNumber)}
      onKeyDown={onKeyDown}
    >
      {lineNumber}
    </Button>
  );
}
