// 마크다운을 실제로 그리는 곳. 남이 쓴 글도 그리므로 위험한 HTML 을 거른다
import MDEditor from "@uiw/react-md-editor/nohighlight";
import type { ComponentProps, MouseEvent } from "react";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";

import { rehypeDiffLines } from "@/utils/diff-lines";
import { findImageUrl, findLinkUrl } from "@/utils/link-target";
import styles from "./markdown.module.css";
import type { MarkdownEditorProps, MarkdownViewProps } from "./markdown";

const ALLOWED_HTML: SanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "svg", "path"],
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div ?? []), "className"],
    p: [...(defaultSchema.attributes?.p ?? []), "className"],
    svg: ["className", "viewBox", "width", "height", "ariaHidden"],
    path: ["d", "fillRule"],
  },
};

type PreviewOptions = Pick<
  ComponentProps<typeof MDEditor.Markdown>,
  "pluginsFilter" | "urlTransform"
>;

const SAFE_PREVIEW: PreviewOptions = {
  pluginsFilter: (type, plugins) => {
    if (type !== "rehype") {
      return plugins;
    }
    // 믿을 수 없는 HTML 을 먼저 거르고 나머지를 달아야, 공격은 막고 뒤에서 붙인 것은 지워지지 않는다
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

export function MarkdownViewImpl({ text, compact, inline }: MarkdownViewProps) {
  return (
    <div
      className={styles.view}
      data-compact={compact ? "" : undefined}
      data-inline={inline ? "" : undefined}
      onClick={openLink}
    >
      <MDEditor.Markdown source={text} {...SAFE_PREVIEW} />
    </div>
  );
}

export default function MarkdownEditorImpl(props: MarkdownEditorProps) {
  // 편집기의 미리 보기 칸에서 누른 링크만 새 탭으로 연다
  function openPreviewLink(event: MouseEvent<HTMLElement>) {
    const isInPreview = (event.target as Element).closest(".w-md-editor-preview") !== null;
    if (isInPreview) {
      openLink(event);
    }
  }

  return (
    <div className={styles.editor} onClickCapture={openPreviewLink}>
      <MDEditor
        value={props.value}
        onChange={(value) => props.onChange(value ?? "")}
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

function openLink(event: MouseEvent<HTMLElement>) {
  const href = (event.target as Element).closest("a")?.getAttribute("href");
  if (href === null || href === undefined) {
    return;
  }
  event.preventDefault();
  const url = findLinkUrl(href);
  if (url !== null) {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
