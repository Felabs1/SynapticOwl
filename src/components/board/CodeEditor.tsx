"use client";

import { useEffect, useRef, useState } from "react";
import { useBoard, type Annotation } from "@/lib/board";

/**
 * Live code panel. Shows the active file from the board; lines from the latest
 * write_code are typed out character by character at board.typingSpeed, and the
 * highlighted range gets the "new-line" treatment from the design.
 */

const KEYWORDS = /^(use|pub|mod|fn|struct|mut|super|let|const|impl|enum|match|if|else|return|self|import|export|from|async|await|function|new|type|interface)$/;
const TYPES = /^(Context|Result|Account|Signer|Program|System|Ok|Err|Pubkey|String|Vec|u8|u16|u32|u64|i64|bool|'info|[A-Z][A-Za-z0-9]+)$/;
const TOKEN = /("(?:[^"\\]|\\.)*"|'info|\/\/.*$|#\[[^\]]*\]|\b\d+\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

function Highlight({ text }: { text: string }) {
  return (
    <>
      {text.split(TOKEN).map((t, i) => {
        const cls = t.startsWith('"')
          ? "syntax-string"
          : t.startsWith("//")
            ? "terminal-muted"
            : t.startsWith("#[")
              ? "syntax-attribute"
              : /^\d+$/.test(t)
                ? "syntax-number"
                : KEYWORDS.test(t)
                  ? "syntax-keyword"
                  : TYPES.test(t)
                    ? "syntax-type"
                    : "";
        return cls ? <span key={i} className={cls}>{t}</span> : t;
      })}
    </>
  );
}

function LineAnnotations({ items }: { items: Annotation[] }) {
  return (
    <span className="live-annotations">
      {items.map((a, i) => (
        <span key={i} className={`annotation ${i % 2 ? "second" : "first"}`}>
          <span className="annotation-stem" />
          {a.token && <b>{a.token}</b>} {a.text}
        </span>
      ))}
    </span>
  );
}

const LANG_LABEL: Record<string, string> = { rust: "Rust", typescript: "TypeScript", toml: "TOML", bash: "Shell" };

export function CodeEditor() {
  const { files, activeFile, highlight, lastWrite, annotations } = useBoard((s) => s.snapshot);
  const typingSpeed = useBoard((s) => s.typingSpeed);
  const file = activeFile ? files[activeFile] : null;
  const scroller = useRef<HTMLDivElement>(null);

  const newText =
    file && lastWrite?.file === file.name ? file.lines.slice(lastWrite.from - 1, lastWrite.to).join("\n") : "";
  const [revealed, setRevealed] = useState(Infinity);

  useEffect(() => {
    if (!newText) return setRevealed(Infinity);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setRevealed(Infinity);
    setRevealed(0);
    const id = setInterval(() => {
      setRevealed((r) => {
        if (r >= newText.length) {
          clearInterval(id);
          return Infinity;
        }
        return r + 2;
      });
    }, typingSpeed * 2);
    return () => clearInterval(id);
  }, [newText, typingSpeed]);

  const typing = revealed !== Infinity;

  // Keep the line being written (or highlighted) in view.
  useEffect(() => {
    const target = lastWrite?.to ?? highlight?.to;
    if (!scroller.current || !target) return;
    scroller.current.scrollTo({ top: Math.max(0, target * 24 - scroller.current.clientHeight + 60) });
  }, [lastWrite, highlight, revealed]);

  if (!file) {
    return (
      <section className="panel code-panel">
        <div className="editor-tabs">
          <div className="file-tab">
            <span className="rust-icon">R</span> lib.rs
          </div>
        </div>
        <div className="code-scroll board-empty">
          <p>Ask Owl to build something and the code appears here, line by line.</p>
        </div>
      </section>
    );
  }

  let budget = revealed;
  return (
    <section className="panel code-panel">
      <div className="editor-tabs">
        {Object.keys(files).map((name) => (
          <div key={name} className={`file-tab ${name === file.name ? "" : "file-tab-inactive"}`}>
            <span className="rust-icon">{file.language === "rust" ? "R" : "·"}</span> {name}
            {name === file.name && <span className="file-dot" />}
          </div>
        ))}
        <span className="editor-path">programs / counter / src</span>
        <div className="editor-lang">
          {LANG_LABEL[file.language] ?? file.language} <span className="tiny-dot green" />
        </div>
      </div>
      <div className="code-scroll" ref={scroller}>
        <div className="code-content">
          {file.lines.map((line, i) => {
            const n = i + 1;
            const isNew = !!lastWrite && lastWrite.file === file.name && n >= lastWrite.from && n <= lastWrite.to;
            let text = line;
            let cursorHere = false;
            if (isNew && typing) {
              text = line.slice(0, Math.max(0, budget));
              cursorHere = budget >= 0 && budget <= line.length;
              budget -= line.length + 1;
            }
            const lit = !!highlight && highlight.file === file.name && n >= highlight.from && n <= highlight.to;
            const notes = annotations.filter((a) => a.file === file.name && a.line === n);
            return (
              <div key={i} className={`code-line ${lit ? "new-line" : ""}`}>
                <span className="line-number">{n}</span>
                <code>
                  <Highlight text={text} />
                  {cursorHere && <span className="typing-cursor" />}
                </code>
                {notes.length > 0 && <LineAnnotations items={notes} />}
              </div>
            );
          })}
        </div>
      </div>
      <div className="editor-footer">
        <span>
          <span className="tiny-dot green" /> {typing ? "Owl is writing" : "All changes saved"}
          <span className={typing ? "writing-dots" : ""}>{typing ? "..." : ""}</span>
        </span>
        <span>
          UTF-8 <span className="footer-divider">|</span> {LANG_LABEL[file.language] ?? file.language}{" "}
          <span className="footer-divider">|</span> {file.lines.length} lines
        </span>
      </div>
    </section>
  );
}
