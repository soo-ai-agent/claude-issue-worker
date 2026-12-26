import MDEditor from "@uiw/react-md-editor/nohighlight";
import type { ComponentProps, JSX, MouseEvent } from "react";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";

import { rehypeDiffLines } from "@/utils/diff-lines";
import { findImageUrl, findLinkUrl } from "@/utils/link-target";
import styles from "./markdown.module.css";

import type { MarkdownEditorProps, MarkdownViewProps } from "./markdown";

type PreviewOptions = Pick<ComponentProps<typeof MDEditor.Markdown>, "pluginsFilter" | "urlTransform">;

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

function getSafeUrl(url: string, key: string): string | undefined {
  if (key === "src") {
    return findImageUrl(url) ?? undefined;
  }
  if (url.startsWith("#")) {
    return url;
  }
  return findLinkUrl(url) ?? undefined;
}

// 믿을 수 없는 HTML 을 먼저 거르고 나머지를 달아야, 공격은 막고 뒤에서 붙인 것은 지워지지 않는다
const SAFE_PREVIEW: PreviewOptions = {
  pluginsFilter: (type, plugins) => type === "rehype" ? [rehypeRaw, [rehypeSanitize, ALLOWED_HTML], rehypeDiffLines, ...plugins] : plugins,
  urlTransform: getSafeUrl,
};

function openLink(event: MouseEvent<HTMLElement>): void {
  const href: string | null | undefined = (event.target as Element).closest("a")?.getAttribute("href");
  if (href === null || href === undefined) {
    return;
  }
  event.preventDefault();
  const target: string | null = findLinkUrl(href);
  if (target !== null) {
    window.open(target, "_blank", "noopener,noreferrer");
  }
}

export function MarkdownViewImpl({ text, compact, inline }: MarkdownViewProps): JSX.Element {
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

export default function MarkdownEditorImpl(props: MarkdownEditorProps): JSX.Element {
  return (
    <div className={styles.editor} onClickCapture={(event): void => {
      if ((event.target as Element).closest(".w-md-editor-preview") !== null) {
        openLink(event);
      }
    }}>
      <MDEditor
        value={props.value}
        onChange={(value?: string): void => props.onChange(value ?? "")}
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
