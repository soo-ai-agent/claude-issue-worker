import { lazy, Suspense, type ChangeEvent, type ComponentType, type JSX, type LazyExoticComponent } from "react";

import styles from "./markdown.module.css";
import type { MarkdownEditorProps, MarkdownViewProps } from "./markdown-impl";

const EditorImpl: LazyExoticComponent<ComponentType<MarkdownEditorProps>> = lazy(async (): Promise<{ default: ComponentType<MarkdownEditorProps> }> => {
  try {
    return { default: (await import("./markdown-impl")).MarkdownEditorImpl };
  } catch {
    return { default: PlainEditor };
  }
});

const ViewImpl: LazyExoticComponent<ComponentType<MarkdownViewProps>> = lazy(async (): Promise<{ default: ComponentType<MarkdownViewProps> }> => {
  try {
    return { default: (await import("./markdown-impl")).MarkdownViewImpl };
  } catch {
    return { default: PlainView };
  }
});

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

function EditorLoading({ height }: { height: number | string }): JSX.Element {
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
      aria-label={props.label}
      placeholder={props.placeholder}
      style={{ height: props.height }}
      value={props.value}
      onChange={(event: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>): void => props.onChange(event.target.value)}
    />
  );
}

function PlainView({ text, inline }: MarkdownViewProps): JSX.Element {
  return inline ? <span>{text}</span> : <div className={styles.plain}>{text}</div>;
}
