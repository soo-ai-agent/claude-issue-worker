import { type JSX, lazy, Suspense } from "react";

import styles from "@styles/components/ui/markdown.module.css";

// 편집기와 미리보기는 외부 라이브러리(@uiw/react-md-editor)라 무겁다. 쓰는 화면에서만 따로 받는다.
// 배포 뒤 예전 화면이 지워진 조각을 찾는 경우처럼 받지 못하면 화면을 깨뜨리지 않고 보통 입력 칸과 글로 쓴다
const EditorImpl = lazy(() => import("./markdown-impl").catch(() => ({ default: PlainEditor })));
const ViewImpl = lazy(() => import("./markdown-impl")
  .then((module) => ({ default: module.MarkdownViewImpl }), () => ({ default: PlainView })));

export interface MarkdownEditorProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  // 화면 낭독기가 읽을 이름. 보이는 label 이 있으면 그 글과 같게 둔다
  readonly label: string;
  readonly id?: string;
  readonly describedBy?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
  readonly height?: number | string;
  // edit: 쓰기만, live: 쓰기와 미리보기 나란히, preview: 미리보기만. 도구 막대에서 바꿀 수 있다
  readonly preview?: "edit" | "live" | "preview";
}

export interface MarkdownViewProps {
  readonly text: string;
  // 말풍선처럼 좁은 곳에서 제목과 여백을 줄인다
  readonly compact?: boolean;
  // 할 일 항목이나 제목처럼 한 줄 마크다운. 문단 여백 없이 둘레 글과 같은 크기로 이어 쓴다
  readonly inline?: boolean;
}

function PlainEditor(props: MarkdownEditorProps): JSX.Element {
  return (
    <textarea
      className={styles.fallback}
      id={props.id}
      aria-label={props.label}
      aria-describedby={props.describedBy}
      placeholder={props.placeholder}
      required={props.required}
      style={{ height: props.height ?? 320 }}
      value={props.value}
      onChange={(event): void => props.onChange(event.target.value)}
    />
  );
}

function PlainView({ text, inline }: MarkdownViewProps): JSX.Element {
  return inline ? <span>{text}</span> : <div className={styles.plain}>{text}</div>;
}

// 받는 동안 입력 칸을 보이면 쓰던 중에 편집기로 바뀌며 커서를 잃는다. 그래서 받는 동안은 쓸 수 없는 자리만 잡는다
function EditorLoading({ height }: MarkdownEditorProps): JSX.Element {
  return <div className={styles.loading} role="status" style={{ height: height ?? 320 }}>편집기를 불러오는 중이에요.</div>;
}

/** 마크다운을 쓰고 미리 봅니다. 편집기를 받지 못하면 보통 입력 칸으로 씁니다. */
export function MarkdownEditor(props: MarkdownEditorProps): JSX.Element {
  return <Suspense fallback={<EditorLoading {...props} />}><EditorImpl {...props} /></Suspense>;
}

/**
 * 마크다운을 읽기 좋게 그립니다. 그리기 전에는 줄바꿈을 살린 글로 보입니다.
 *
 * - 본문, README, 답글: `<MarkdownView text={body} />`
 * - 말풍선, 옆 칸처럼 좁은 곳: `<MarkdownView text={body} compact />`
 * - 할 일 항목, 제목처럼 한 줄: `<MarkdownView text={title} inline />`
 */
export function MarkdownView(props: MarkdownViewProps): JSX.Element {
  return <Suspense fallback={<PlainView {...props} />}><ViewImpl {...props} /></Suspense>;
}
