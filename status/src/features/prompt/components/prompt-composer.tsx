import {
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import { PromptToolbar } from "@/features/prompt/components/prompt-toolbar";
import { SkillsPanel } from "@/features/prompt/components/skills-panel";
import { usePromptSkills } from "@/features/prompt/hooks/use-prompt-skills";
import {
  CommandName,
  type PromptOptions,
  type PromptReader,
  type SlashItem,
} from "@/features/prompt/types";
import { findCalledSkills, isEffort, isModelName } from "@/features/prompt/utils/prompt-options";
import {
  filterSlashItems,
  findSlashWord,
  makeSlashItems,
  readCommand,
  replaceSlashWord,
} from "@/features/prompt/utils/slash";
import { changePromptChoice, usePromptChoice } from "@/features/prompt/hooks/use-prompt-choice";
import styles from "./prompt.module.css";

interface PromptComposerProps {
  reader: PromptReader;
  label: string;
  isLabelHidden?: boolean;
  value: string;
  onChange: (value: string) => void;
  canSend: boolean;
  onSend: (options: PromptOptions) => void;
  submitLabel?: string;
  placeholder: string;
  hint?: ReactNode;
  rows?: number;
  maxLength?: number;
  autoFocus?: boolean;
  fieldRef?: RefObject<HTMLTextAreaElement | null>;
  onClear?: () => void;
  // 넘친 것을 자르는 상자 안이면 참. 위로 뜬 목록은 잘려서 보이지 않는다
  isListInline?: boolean;
  actions?: ReactNode;
}

export function PromptComposer(props: PromptComposerProps) {
  const { value, onChange } = props;
  const fieldId = useId();
  const menuId = `${fieldId}-menu`;
  const ownFieldRef = useRef<HTMLTextAreaElement>(null);
  const fieldRef = props.fieldRef ?? ownFieldRef;
  const modelRef = useRef<HTMLSelectElement>(null);
  const effortRef = useRef<HTMLSelectElement>(null);
  const nextCursorRef = useRef<number | null>(null);

  const [cursor, setCursor] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMenuClosed, setIsMenuClosed] = useState(false);
  const [isSkillsOpen, setIsSkillsOpen] = useState(false);
  const choice = usePromptChoice();

  const hasSlash = /^\//m.test(value);
  const { defaultModel, alwaysNames, skills, isPending, error } = usePromptSkills(
    props.reader,
    hasSlash || isSkillsOpen,
  );
  const isListKnown = !isPending && error === null;
  const calledSkills = findCalledSkills(
    value,
    isListKnown ? skills.map((skill) => skill.name) : null,
  );
  const usedSkillNames = new Set([...alwaysNames, ...calledSkills]);
  const slashWord = findSlashWord(value, cursor);
  const allItems = makeSlashItems(skills, props.onClear !== undefined);
  const items = slashWord === null ? [] : filterSlashItems(allItems, slashWord);
  const isMenuOpen = items.length > 0 && !isMenuClosed;
  const activeItem = items[Math.min(activeIndex, items.length - 1)];

  useLayoutEffect(() => {
    if (nextCursorRef.current !== null) {
      fieldRef.current?.focus();
      fieldRef.current?.setSelectionRange(nextCursorRef.current, nextCursorRef.current);
      nextCursorRef.current = null;
    }
  });

  function changeText(text: string, newCursor: number) {
    setCursor(newCursor);
    setActiveIndex(0);
    setIsMenuClosed(false);
    onChange(text);
  }

  // /clear 는 이 칸을 새로 그려서, 명령을 뺀 글을 그 전에 저장해야 한다
  function changeTextNow(text: string, newCursor: number) {
    flushSync(() => changeText(text, newCursor));
  }

  function pickItem(item: SlashItem) {
    const replacement = item.command === null ? `/${item.name} ` : "";
    const changed = replaceSlashWord(value, cursor, replacement);
    nextCursorRef.current = changed.cursor;
    if (item.command === null) {
      changeText(changed.text, changed.cursor);
    } else {
      changeTextNow(changed.text, changed.cursor);
      runCommand(item.command, "");
    }
  }

  // 커서만 옮겼을 때 목록이 떠 있으면 화살표와 Enter 를 가로챈다
  function moveCursor(newCursor: number) {
    if (newCursor !== cursor) {
      setCursor(newCursor);
      setIsMenuClosed(true);
    }
  }

  function callSkill(name: string) {
    // 줄 맨 앞에 있어야 부른 것으로 센다
    const start = `/${name}\n`;
    nextCursorRef.current = start.length + value.length;
    changeText(start + value, nextCursorRef.current);
  }

  function runCommand(name: CommandName, commandValue: string) {
    if (name === CommandName.CLEAR) {
      props.onClear?.();
    } else if (name === CommandName.SKILLS) {
      setIsSkillsOpen(true);
    } else if (name === CommandName.MODEL && isModelName(commandValue)) {
      changePromptChoice({ model: commandValue === "default" ? "" : commandValue });
    } else if (name === CommandName.EFFORT && isEffort(commandValue)) {
      changePromptChoice({ effort: commandValue });
    } else {
      nextCursorRef.current = null;
      (name === CommandName.MODEL ? modelRef : effortRef).current?.focus();
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const command = readCommand(value);
    const canRun = command !== null && allItems.some((item) => item.command === command.name);
    if (canRun) {
      // 글이 비면 누른 「보내기」가 꺼지며 초점을 잃어 칸을 떠난 것으로 보인다
      fieldRef.current?.focus();
      changeTextNow("", 0);
      runCommand(command.name, command.value);
    } else if (props.canSend && value.trim() !== "") {
      setIsSkillsOpen(false);
      props.onSend({ ...choice, skills: calledSkills });
    }
  }

  function toggleSkills() {
    setIsMenuClosed(true);
    setIsSkillsOpen(!isSkillsOpen);
  }

  function closeWhenLeft(event: FocusEvent<HTMLFormElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsMenuClosed(true);
      setIsSkillsOpen(false);
    }
  }

  // Escape 로 닫히는 칸이나 창(dialog) 안에서는 떠 있는 목록만 닫는다
  function closeByEscape(event: KeyboardEvent<HTMLFormElement>) {
    const target = event.target as Element;
    const isInInnerDialog = target.closest("dialog") !== event.currentTarget.closest("dialog");
    if (event.key === "Escape" && !isInInnerDialog && (isMenuOpen || isSkillsOpen)) {
      event.preventDefault();
      event.stopPropagation();
      setIsMenuClosed(true);
      setIsSkillsOpen(false);
      fieldRef.current?.focus();
    }
  }

  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    // 한글을 조합하는 중의 Enter 는 글자를 마치는 키다
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
      return;
    }
    if (!isMenuOpen) {
      return;
    }
    const activeNow = Math.min(activeIndex, items.length - 1);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((activeNow + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((activeNow - 1 + items.length) % items.length);
    } else if (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey)) {
      event.preventDefault();
      pickItem(activeItem);
    }
  }

  return (
    <form
      className={styles.composer}
      onSubmit={submit}
      onBlur={closeWhenLeft}
      onKeyDown={closeByEscape}
    >
      <label className={props.isLabelHidden ? "sr-only" : styles.label} htmlFor={fieldId}>
        {props.label}
      </label>
      <div className={styles.box} data-inline={props.isListInline ? "" : undefined}>
        {isMenuOpen && (
          <SlashMenu id={menuId} items={items} activeItem={activeItem} onPick={pickItem} />
        )}
        <textarea
          ref={fieldRef}
          id={fieldId}
          rows={props.rows ?? 3}
          maxLength={props.maxLength}
          autoFocus={props.autoFocus}
          placeholder={props.placeholder}
          value={value}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isMenuOpen}
          aria-controls={isMenuOpen ? menuId : undefined}
          aria-activedescendant={isMenuOpen ? getItemId(menuId, activeItem) : undefined}
          aria-describedby={`${fieldId}-hint`}
          onChange={(event) => changeText(event.target.value, event.target.selectionStart)}
          onSelect={(event) => moveCursor(event.currentTarget.selectionStart)}
          onKeyDown={handleKey}
          onBlur={() => setIsMenuClosed(true)}
        />
        <div className={styles.foot}>
          <PromptToolbar
            defaultModel={defaultModel}
            usedSkillCount={usedSkillNames.size}
            isSkillsOpen={isSkillsOpen}
            onToggleSkills={toggleSkills}
            modelRef={modelRef}
            effortRef={effortRef}
          />
          {isSkillsOpen && (
            <SkillsPanel
              alwaysNames={alwaysNames}
              calledNames={calledSkills.filter((name) => !alwaysNames.includes(name))}
              skills={skills}
              isPending={isPending}
              error={error}
              onCall={callSkill}
            />
          )}
          <div className={styles.actions}>
            {props.actions}
            <Button
              type="submit"
              data-variant="primary"
              disabled={!props.canSend || value.trim() === ""}
            >
              {props.submitLabel ?? "보내기"}
            </Button>
          </div>
        </div>
      </div>
      <p id={`${fieldId}-hint`} className={styles.hint}>
        {props.hint ?? "/ 로 명령과 스킬 · Ctrl+Enter 로 보내기"}
      </p>
    </form>
  );
}

interface SlashMenuProps {
  id: string;
  items: SlashItem[];
  activeItem: SlashItem;
  onPick: (item: SlashItem) => void;
}

function SlashMenu({ id, items, activeItem, onPick }: SlashMenuProps) {
  return (
    <ul id={id} className={styles.menu} role="listbox" aria-label="명령과 스킬">
      {items.map((item) => (
        <li
          key={getItemId(id, item)}
          ref={item === activeItem ? scrollIntoMenu : undefined}
          id={getItemId(id, item)}
          className={styles.item}
          role="option"
          aria-selected={item === activeItem}
          // 누르는 동안 글 칸이 초점을 잃으면 목록이 먼저 닫힌다
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(item)}
        >
          <span className={styles.itemName}>/{item.name}</span>
          <span className={styles.itemText}>{item.description}</span>
        </li>
      ))}
    </ul>
  );
}

function scrollIntoMenu(line: HTMLLIElement | null) {
  line?.scrollIntoView({ block: "nearest" });
}

// 명령과 이름이 같은 스킬이 있을 수 있다
function getItemId(menuId: string, item: SlashItem): string {
  return `${menuId}-${item.command === null ? "skill" : "command"}-${item.name}`;
}
