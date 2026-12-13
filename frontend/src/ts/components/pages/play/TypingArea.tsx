import {
  createEffect,
  createMemo,
  createSignal,
  For,
  JSXElement,
  on,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { getConfig } from "../../../config/store";
import { createEffectOn } from "../../../hooks/effects";
import { speakWord, stopSpeaking } from "../../../play/speak";
import { cn } from "../../../utils/cn";
import { isAnyPopupVisible } from "../../../utils/misc";
import { Fa } from "../../common/Fa";

/**
 * Words, caret and the hidden input, behaving like the typing test. The input
 * only ever holds the word being typed.
 */
export function TypingArea(props: {
  words: string[];
  index: number;
  current: string;
  onInput: (value: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
  onBlur?: () => void;
  /** the words are read aloud and hidden: type what you hear (Enter says it again) */
  listen?: boolean;
}): JSXElement {
  const [focused, setFocused] = createSignal(true);
  let inputRef: HTMLInputElement | undefined;
  let wordsRef: HTMLDivElement | undefined;
  let caretRef: HTMLDivElement | undefined;
  let scrollRef: HTMLDivElement | undefined;
  let viewRef: HTMLDivElement | undefined;

  const placeCaret = (): void => {
    const word = wordsRef?.children[props.index] as HTMLElement | undefined;
    if (
      word === undefined ||
      caretRef === undefined ||
      scrollRef === undefined ||
      viewRef === undefined
    ) {
      return;
    }
    const letter = word.children[props.current.length] as
      | HTMLElement
      | undefined;
    const last = word.lastElementChild as HTMLElement | null;
    const x =
      letter?.offsetLeft ??
      (last ? last.offsetLeft + last.offsetWidth : word.offsetLeft);
    // one line of text slides past a caret that stays in the middle
    scrollRef.style.transform = `translateX(${viewRef.clientWidth / 2 - x}px)`;
    caretRef.style.transform = `translate(${x}px, ${word.offsetTop}px)`;
  };

  createEffectOn(
    () => [props.words, props.index, props.current],
    () => queueMicrotask(placeCaret),
  );

  // like the test page: any key brings focus back to the words
  const refocus = (event: KeyboardEvent): void => {
    if (event.key.length !== 1 || event.metaKey || event.ctrlKey) return;
    if (document.activeElement === inputRef || isAnyPopupVisible()) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT") return;
    if (event.key === " " && (tag === "BUTTON" || tag === "A")) return;
    event.preventDefault();
    inputRef?.focus();
  };

  // listen mode: each word is said once, when it becomes the current one. One
  // memo holds the key, so frame-by-frame updates don't say it again.
  const toSay = createMemo(() =>
    props.listen === true
      ? `${props.index}:${props.words[props.index] ?? ""}`
      : "",
  );
  createEffect(
    on(toSay, (key) => {
      if (key === "") stopSpeaking();
      else speakWord(key.slice(key.indexOf(":") + 1));
    }),
  );
  onCleanup(stopSpeaking);

  // new words take the focus back from the config bar
  createEffectOn(
    () => props.words,
    () => inputRef?.focus(),
  );

  onMount(() => {
    inputRef?.focus();
    placeCaret();
    window.addEventListener("keydown", refocus);
    window.addEventListener("resize", placeCaret);
  });
  onCleanup(() => {
    window.removeEventListener("keydown", refocus);
    window.removeEventListener("resize", placeCaret);
  });

  return (
    <div
      class="relative min-w-0 leading-none [contain:inline-size]"
      style={{ "font-size": `${getConfig.fontSize}rem` }}
    >
      <div
        ref={(el) => (viewRef = el)}
        class="relative h-[1.9em] overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_22%,black_78%,transparent)]"
      >
        <div
          class={cn("transition-[filter,opacity] duration-250", {
            "opacity-25 blur-xs": !focused(),
          })}
        >
          <div
            ref={(el) => (scrollRef = el)}
            class="relative w-max transition-transform duration-150 ease-out motion-reduce:transition-none"
          >
            <div
              ref={(el) => (wordsRef = el)}
              class="relative flex flex-nowrap select-none"
              aria-hidden="true"
            >
              <For each={props.words}>
                {(word, wordIndex) => {
                  const typed = (): string => {
                    if (wordIndex() < props.index) return word;
                    return wordIndex() === props.index ? props.current : "";
                  };
                  return (
                    <div class="mx-[0.3em] my-[0.3em] flex shrink-0">
                      <For each={(word + typed().slice(word.length)).split("")}>
                        {(real, i) => (
                          <span
                            class={cn(
                              "text-text/55",
                              i() < typed().length &&
                                (typed()[i()] === real
                                  ? "text-main"
                                  : "text-error"),
                              i() >= word.length && "text-error-extra",
                            )}
                          >
                            <Show
                              when={
                                props.listen !== true || i() < typed().length
                              }
                              fallback="•"
                            >
                              {real}
                            </Show>
                          </span>
                        )}
                      </For>
                    </div>
                  );
                }}
              </For>
            </div>
            <div
              ref={(el) => (caretRef = el)}
              data-ui-element="caret"
              data-ui-variant={getConfig.caretStyle}
              class="top-0 left-0 transition-transform duration-100 motion-reduce:transition-none"
              aria-hidden="true"
            ></div>
          </div>
        </div>
      </div>
      <Show when={!focused()}>
        <div class="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-base text-text">
          <Fa icon="fa-mouse-pointer" fixedWidth={true} />
          Click here or press any key to focus
        </div>
      </Show>
      <input
        ref={(el) => {
          inputRef = el;
          el.setAttribute("autocapitalize", "off");
          el.setAttribute("autocorrect", "off");
          el.spellcheck = false;
        }}
        class="absolute inset-0 h-full w-full cursor-default opacity-0"
        autocomplete="off"
        aria-label={`Type: ${props.words[props.index] ?? ""}`}
        value={props.current}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          props.onBlur?.();
        }}
        onKeyDown={(event) => {
          if (props.listen === true && event.key === "Enter") {
            event.preventDefault();
            speakWord(props.words[props.index] ?? "");
            return;
          }
          props.onKeyDown(event);
        }}
        onPaste={(event) => event.preventDefault()}
        onDrop={(event) => event.preventDefault()}
        onInput={(event) => {
          props.onInput(event.currentTarget.value);
          // the owner may reject the value (eg. a space on a wrong word)
          event.currentTarget.value = props.current;
        }}
      />
    </div>
  );
}
