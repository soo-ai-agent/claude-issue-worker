import { lazy, Suspense, type ChangeEvent, type JSX, type LazyExoticComponent } from "react";

import styles from "./markdown.module.css";
import type { MarkdownEditorProps, MarkdownViewProps } from "./markdown-impl";

const EditorImpl: LazyExoticComponent<(props: MarkdownEditorProps) => JSX.Element> = lazy(() => import("./markdown-impl").catch(() => ({ default: PlainEditor })));
const ViewImpl: LazyExoticComponent<({ text, compact, inline }: MarkdownViewProps) => JSX.Element> = lazy(() =>
  import("./markdown-impl").then(
    (module) => ({ default: module.MarkdownViewImpl }),
    () => ({ default: PlainView }),
  ),
);

export function MarkdownEditor(props: MarkdownEditorProps): JSX.Element {
  return (
    <Suspense fallback={<EditorLoading height={props.height} />}>
      <EditorImpl {...props} />
    </Suspense>
  );
}

export function MarkdownView(props: MarkdownViewProps): JSX.Element {
  return (
    <Suspense fallback={<PlainView {...props} />}>
      <ViewImpl {...props} />
    </Suspense>
  );
}

function EditorLoading({ height = 320 }: { height?: number | string }): JSX.Element {
  return (
    <div className={styles.loading} role="status" style={{ height }}>
      편집기를 불러오는 중이에요.
    </div>
  );
}

function PlainEditor(props: MarkdownEditorProps): JSX.Element {
  return (
    <textarea
      ref={props.fieldRef}
      className={styles.fallback}
      id={props.id}
      aria-label={props.label}
      aria-describedby={props.describedBy}
      placeholder={props.placeholder}
      required={props.required}
      style={{ height: props.height ?? 320 }}
      value={props.value}
      onChange={(event: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>): void => props.onChange(event.target.value)}
    />
  );
}

function PlainView({ text, inline }: MarkdownViewProps): JSX.Element {
  return inline ? <span>{text}</span> : <div className={styles.plain}>{text}</div>;
}
