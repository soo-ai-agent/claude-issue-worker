import MDEditor from "@uiw/react-md-editor/nohighlight";
import type { ComponentProps, JSX, MouseEvent } from "react";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";

import { rehypeDiffLines } from "@/utils/diff-lines";
import { imageSource, linkTarget } from "@/utils/link-target";
import styles from "./markdown.module.css";

import type { MarkdownEditorProps, MarkdownViewProps } from "./markdown";

type PreviewOptions = Pick<ComponentProps<typeof MDEditor.Markdown>, "pluginsFilter" | "urlTransform">;

// GitHub 꼴 알림(> [!NOTE])이 만드는 class 와 아이콘은 남긴다
const SCHEMA: SanitizeSchema = {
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

// 마크다운 안의 HTML 은 저장소 글이나 Claude 답처럼 믿을 수 없는 곳에서 온다.
// HTML 을 읽은 바로 뒤, 라이브러리가 복사 단추와 제목 고리를 붙이기 전에 GitHub 규칙으로 걸러 낸다.
// 링크는 새 탭에서도 저장소로 가게 미리 바꾸고, 그림은 GitHub 에 올린 것만 받는다
const SAFE_PREVIEW: PreviewOptions = {
  pluginsFilter: (type, plugins) => type === "rehype" ? [rehypeRaw, [rehypeSanitize, SCHEMA], rehypeDiffLines, ...plugins] : plugins,
  urlTransform: (url: string, key: string): string | undefined => {
    if (key === "src") {
      return imageSource(url) ?? undefined;
    }
    return url.startsWith("#") ? url : linkTarget(url) ?? undefined;
  },
};

// 마크다운 본문은 라이브러리(@uiw/react-md-editor)가 그린 것이라 링크마다 핸들러를 달 수 없다. 누른 자리에서 가까운 링크를 찾는다
function openLink(event: MouseEvent<HTMLElement>): void {
  const href: string | null | undefined = (event.target as Element).closest("a")?.getAttribute("href");
  if (href === null || href === undefined) {
    return;
  }
  event.preventDefault();
  const target: string | null = linkTarget(href);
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
      // 미리보기 칸의 링크만 가로챈다. 입력 칸은 그대로 둔다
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
