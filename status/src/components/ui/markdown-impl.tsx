import MDEditor from "@uiw/react-md-editor/nohighlight";
import type { ComponentProps, MouseEvent, JSX } from "react";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";

import { rehypeDiffLines } from "@/utils/diff-lines";
import { findImageUrl, findLinkUrl } from "@/utils/link-target";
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

// urlTransform 은 source 의 srcset 을 보지 않아, 두면 아무 서버의 그림이나 받는다
const safeTagNames: string[] = (defaultSchema.tagNames ?? []).filter((name: string): boolean => name !== "source");

const ALLOWED_HTML: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [...safeTagNames, "svg", "path"],
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div ?? []), "className"],
    p: [...(defaultSchema.attributes?.p ?? []), "className"],
    svg: ["className", "viewBox", "width", "height", "ariaHidden"],
    path: ["d", "fillRule"],
  },
};

type PreviewOptions = Pick<ComponentProps<typeof MDEditor.Markdown>, "pluginsFilter" | "urlTransform">;

const SAFE_PREVIEW: PreviewOptions = {
  pluginsFilter: (type: "rehype" | "remark", plugins) => {
    if (type !== "rehype") {
      return plugins;
    }
    // 믿을 수 없는 HTML 을 먼저 걸러야, 공격은 막고 뒤의 플러그인이 붙인 것은 지워지지 않는다
    return [rehypeRaw, [rehypeSanitize, ALLOWED_HTML], rehypeDiffLines, ...plugins];
  },
  urlTransform: getSafeUrl,
};

function getSafeUrl(url: string, attribute: string): string | undefined {
  if (attribute === "src") {
    return findImageUrl(url) ?? undefined;
  }
  if (url.startsWith("#")) {
    return url;
  }
  return findLinkUrl(url) ?? undefined;
}

export function MarkdownViewImpl({ text, compact, inline }: MarkdownViewProps): JSX.Element {
  return (
    <div className={styles.view} data-compact={compact ? "" : undefined} data-inline={inline ? "" : undefined} onClick={openLink}>
      <MDEditor.Markdown source={text} {...SAFE_PREVIEW} />
    </div>
  );
}

export default function MarkdownEditorImpl(props: MarkdownEditorProps): JSX.Element {
  function openPreviewLink(event: MouseEvent<HTMLElement>): void {
    const isInPreview: boolean = (event.target as Element).closest(".w-md-editor-preview") !== null;
    if (isInPreview) {
      openLink(event);
    }
  }

  return (
    <div className={styles.editor} onClickCapture={openPreviewLink}>
      <MDEditor
        value={props.value}
        onChange={(value: string): void => props.onChange(value ?? "")}
        preview={props.preview ?? "edit"}
        height={props.height ?? 320}
        visibleDragbar={false}
        previewOptions={SAFE_PREVIEW}
        textareaProps={{
          id: props.id,
          "aria-label": props.label,
          "aria-describedby": props.describedBy,
          placeholder: props.placeholder,
          required: props.required,
        }}
      />
    </div>
  );
}

function openLink(event: MouseEvent<HTMLElement>): void {
  const href: string | null | undefined = (event.target as Element).closest("a")?.getAttribute("href");
  if (href === null || href === undefined) {
    return;
  }
  event.preventDefault();
  const url: string | null = findLinkUrl(href);
  if (url !== null) {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
