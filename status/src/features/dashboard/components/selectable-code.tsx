import { Fragment, type JSX, type KeyboardEvent, type MouseEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { NEW_ISSUE_PATH } from "@/config/dashboard";
import { CodeRequestForm, type FormFocus } from "@/features/dashboard/components/code-request-form";
import {
  type CodeRow, codeOfRange, type LineRange, rangeAfterPick, rangeLabel, rangeParam,
} from "@/features/dashboard/utils/code-request";
import type { IssueDetail } from "@/types/dashboard";
import type { Issue } from "@/types/github";
import styles from "@styles/features/dashboard/components/selectable-code.module.css";

/** 코드 위에 두는 안내 문장입니다. 열린 이슈면 줄을 골라 요청하는 법을, 닫힌 이슈면 요청할 수 없다는 것과 새 이슈로 가는 길을 알려요. */
export function CodeRequestGuide({ issue }: { issue: Issue }): JSX.Element {
  if (issue.state !== "open") {
    return (
      <>
        닫힌 이슈라 여기서는 고쳐 달라고 요청할 수 없어요. 더 고칠 것이 있으면 새 이슈로 맡겨 주세요.{" "}
        <Link to={NEW_ISSUE_PATH}>새 이슈 만들기</Link>
      </>
    );
  }
  return (
    <>
      고치고 싶은 곳이 있으면 그 줄의 <strong>번호</strong>를 눌러 주세요. 그 자리에서 Claude 에게 고쳐 달라고 요청할 수 있어요.
      여러 줄은 첫 줄을 누른 뒤 요청 칸의 「아랫줄까지 넓히기」로 늘려요.
      <span className="sr-only"> 키보드로는 위아래 화살표 키로 줄을 옮기고 Enter 로 골라요.</span>
    </>
  );
}

interface SelectableCodeProps {
  readonly detail: IssueDetail;
  readonly path: string;
  // 줄 번호를 센 기준. 커밋의 짧은 번호이거나 "기본 브랜치"
  readonly base: string;
  readonly rows: readonly CodeRow[];
  // 화면 낭독기가 읽을 이 코드의 이름. 예: "a.ts 바뀐 줄"
  readonly label: string;
  readonly range: LineRange | null;
  readonly onRangeChange: (range: LineRange | null) => void;
  // 더한 줄(kind 가 add)에 붙일 말. 주면 그 줄 왼쪽에 굵은 줄을 긋고 줄 번호의 이름에도 넣는다. diff 처럼 줄 머리에 + 가 보이면 주지 않는다
  readonly addedLabel?: string;
  // 값이 바뀔 때마다 고른 줄로 화면과 포커스를 옮긴다. 「보낸 수정 요청」 목록에서 올 때 쓴다
  readonly jumpKey?: string;
}

/**
 * 줄 번호를 눌러 고를 수 있는 코드입니다. 고른 범위의 마지막 줄 아래에 요청 칸이 열려요.
 *
 * 코드는 글로만 그립니다. 줄 번호는 버튼이고 Tab 으로는 한 번만 멈춰요. 위아래 화살표로 줄을 옮기고,
 * Shift 를 누른 채 고르면 먼저 고른 줄부터 그 줄까지예요. 닫힌 이슈에서는 줄 번호가 글이라 고를 수 없어요.
 */
export function SelectableCode(props: SelectableCodeProps): JSX.Element {
  const { detail, path, base, rows, label, range, onRangeChange, addedLabel, jumpKey } = props;
  const [text, setText] = useState<string>("");
  // 요청 칸이 무엇으로 열렸는지. 범위가 바뀌면 칸을 새로 그리는데, 그때 포커스를 어디에 둘지 정한다
  const [openedBy, setOpenedBy] = useState<FormFocus>("field");
  const codeRef = useRef<HTMLDivElement>(null);
  const canPick: boolean = detail.issue.state === "open";
  const hasLine = (line: number): boolean => rows.some((row: CodeRow) => row.line === line);
  // 범위의 끝 줄이 이 코드에 없으면(그 뒤로 코드가 바뀌어 줄 수가 줄었다) 요청 칸을 열 자리가 없다
  const shown: LineRange | null = range !== null && hasLine(range.start) && hasLine(range.end) ? range : null;
  // Tab 으로 들어오면 멈출 줄. 고른 줄이 있으면 그 줄, 없으면 첫 줄
  const tabLine: number | null = shown?.start ?? rows.find((row: CodeRow) => row.line !== null)?.line ?? null;
  const jumpLine: number | undefined = shown?.start;

  useEffect(() => {
    if (jumpKey === undefined) {
      return;
    }
    const number: HTMLElement | null = codeRef.current?.querySelector<HTMLElement>(`[data-line="${jumpLine}"]`) ?? null;
    if (number === null) {
      codeRef.current?.scrollIntoView({ block: "start" });
      return;
    }
    number.scrollIntoView({ block: "center" });
    number.focus({ preventScroll: true });
  }, [jumpKey, jumpLine]);

  function pick(event: MouseEvent<HTMLButtonElement>, line: number): void {
    setOpenedBy("field");
    onRangeChange(rangeAfterPick(shown, line, event.shiftKey));
  }

  function close(): void {
    const start: number | undefined = shown?.start;
    onRangeChange(null);
    // 칸이 사라지면 포커스가 갈 곳이 없어진다. 고른 줄의 번호로 돌려준다
    codeRef.current?.querySelector<HTMLButtonElement>(`[data-line="${start}"]`)?.focus();
  }

  function grow(to: LineRange, by: FormFocus): (() => void) | null {
    if (!hasLine(to.start) || !hasLine(to.end)) {
      return null;
    }
    return (): void => {
      setOpenedBy(by);
      onRangeChange(to);
    };
  }

  // 위아래 화살표로 앞뒤 줄 번호로 옮긴다. 줄 번호가 Tab 으로는 한 번만 멈추므로 줄 사이는 화살표로 다닌다
  function moveByArrow(event: KeyboardEvent<HTMLDivElement>): void {
    const step: number = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || !(event.target instanceof HTMLButtonElement) || event.target.dataset.line === undefined) {
      return;
    }
    const numbers: HTMLButtonElement[] = [...(codeRef.current?.querySelectorAll<HTMLButtonElement>("button[data-line]") ?? [])];
    const next: HTMLButtonElement | undefined = numbers[numbers.indexOf(event.target) + step];
    if (next !== undefined) {
      event.preventDefault();
      next.focus();
    }
  }

  return (
    <div ref={codeRef} className={styles.code} role="group" aria-label={label} onKeyDown={moveByArrow}>
      <p className="sr-only" role="status">
        {shown === null ? "" : `${rangeLabel(shown)}을 골랐어요. 바로 아래 칸에 어떻게 고칠지 적어 주세요.`}
      </p>
      {range !== null && shown === null
        ? <p className={styles.missing} role="status">그 뒤로 코드가 바뀌어 {rangeLabel(range)}을 찾지 못했어요. 지금 코드에서 다시 골라 주세요.</p>
        : null}
      {rows.map((row: CodeRow, index: number) => {
        const isPicked: boolean = shown !== null && row.line !== null && row.line >= shown.start && row.line <= shown.end;
        const mark: string | undefined = row.kind === "add" ? addedLabel : undefined;
        return (
          <Fragment key={index}>
            <div className={styles.row} data-diff={row.kind} data-mark={mark === undefined ? undefined : ""} data-picked={isPicked ? "" : undefined}>
              {row.line === null || !canPick
                ? (
                  <span className={styles.number} data-line={row.line ?? undefined}>
                    {row.line}
                    {mark === undefined ? null : <span className="sr-only"> {mark}</span>}
                  </span>
                )
                : (
                  <button
                    type="button"
                    className={styles.number}
                    data-line={row.line}
                    tabIndex={row.line === tabLine ? 0 : -1}
                    aria-label={`${row.line}번째 줄 고르기${mark === undefined ? "" : `, ${mark}`}`}
                    aria-pressed={isPicked}
                    onClick={(event: MouseEvent<HTMLButtonElement>): void => pick(event, row.line ?? 0)}
                  >
                    {row.line}
                  </button>
                )}
              <span className={styles.text}>{row.text}</span>
            </div>
            {shown !== null && row.line === shown.end
              ? (
                <CodeRequestForm
                  // 범위가 바뀌면 새 칸이다. 앞 범위로 보낸 결과 문장이 남지 않는다
                  key={rangeParam(shown)}
                  detail={detail}
                  path={path}
                  range={shown}
                  base={base}
                  lines={codeOfRange(rows, shown)}
                  text={text}
                  onTextChange={setText}
                  focus={openedBy}
                  onGrowUp={grow({ start: shown.start - 1, end: shown.end }, "up")}
                  onGrowDown={grow({ start: shown.start, end: shown.end + 1 }, "down")}
                  onClose={close}
                />
              )
              : null}
          </Fragment>
        );
      })}
    </div>
  );
}
