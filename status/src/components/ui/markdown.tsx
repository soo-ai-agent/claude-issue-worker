import { lazy, Suspense } from "react";

import styles from "./markdown.module.css";

const EditorImpl = lazy(() => import("./markdown-impl").catch(() => ({ default: PlainEditor })));
const ViewImpl = lazy(() => import("./markdown-impl")
  .then((module) => ({ default: module.MarkdownViewImpl }), () => ({ default: PlainView })));

export interface MarkdownEditorProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label: string;
  readonly id?: string;
  readonly describedBy?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
  readonly height?: number | string;
  readonly preview?: "edit" | "live" | "preview";
}

export interface MarkdownViewProps {
  readonly text: string;
  readonly compact?: boolean;
  readonly inline?: boolean;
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

function EditorLoading({ height }: MarkdownEditorProps) {
  return <div className={styles.loading} role="status" style={{ height: height ?? 320 }}>편집기를 불러오는 중이에요.</div>;
}

export function MarkdownEditor(props: MarkdownEditorProps) {
  return <Suspense fallback={<EditorLoading {...props} />}><EditorImpl {...props} /></Suspense>;
}

export function MarkdownView(props: MarkdownViewProps) {
  return <Suspense fallback={<PlainView {...props} />}><ViewImpl {...props} /></Suspense>;
}
