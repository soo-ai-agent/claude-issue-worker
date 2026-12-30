import { lazy, Suspense } from "react";

import styles from "./markdown.module.css";

export interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  id?: string;
  describedBy?: string;
  placeholder?: string;
  required?: boolean;
  height?: number | string;
  preview?: "edit" | "live" | "preview";
}

export interface MarkdownViewProps {
  text: string;
  compact?: boolean;
  inline?: boolean;
}

const EditorImpl = lazy(() => import("./markdown-impl").catch(() => ({ default: PlainEditor })));
const ViewImpl = lazy(() =>
  import("./markdown-impl").then(
    (module) => ({ default: module.MarkdownViewImpl }),
    () => ({ default: PlainView }),
  ),
);

export function MarkdownEditor(props: MarkdownEditorProps) {
  return (
    <Suspense fallback={<EditorLoading height={props.height} />}>
      <EditorImpl {...props} />
    </Suspense>
  );
}

export function MarkdownView(props: MarkdownViewProps) {
  return (
    <Suspense fallback={<PlainView {...props} />}>
      <ViewImpl {...props} />
    </Suspense>
  );
}

function EditorLoading({ height = 320 }: { height?: number | string }) {
  return (
    <div className={styles.loading} role="status" style={{ height }}>
      편집기를 불러오는 중이에요.
    </div>
  );
}

function PlainEditor(props: MarkdownEditorProps) {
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
      onChange={(event) => props.onChange(event.target.value)}
    />
  );
}

function PlainView({ text, inline }: MarkdownViewProps) {
  return inline ? <span>{text}</span> : <div className={styles.plain}>{text}</div>;
}
