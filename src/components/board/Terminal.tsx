"use client";

import { useEffect, useState } from "react";
import { useBoard } from "@/lib/board";
import { Icon } from "@/components/owl/icons";

/** Collapsible terminal showing every run_terminal step. Opens itself when a command arrives. */
export function Terminal() {
  const entries = useBoard((s) => s.snapshot.terminal);
  const [open, setOpen] = useState(
    () => typeof window === "undefined" || window.matchMedia("(min-width: 761px)").matches,
  );

  useEffect(() => {
    if (entries.length) setOpen(true);
  }, [entries.length]);

  return (
    <section className={`panel terminal-panel ${open ? "" : "terminal-closed"}`}>
      <button className="terminal-heading" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <Icon name="terminal" size={15} /> Terminal{" "}
          {entries.length > 0 && <span className="terminal-badge">{entries.length}</span>}
        </span>
        <span>
          <span className="terminal-network">
            <span className="tiny-dot green" /> Simulated
          </span>
          <Icon name="chevron" size={15} className={open ? "rotate" : ""} />
        </span>
      </button>
      {open && (
        <div className="terminal-content">
          <div>
            <span className="terminal-prompt">~/synapticowl/counter</span> <span className="terminal-muted">on</span>{" "}
            <span className="branch-name">main</span>
          </div>
          {entries.length === 0 ? (
            <div className="terminal-muted terminal-waiting">
              <span className="terminal-cursor" /> Ready when you are.
            </div>
          ) : (
            entries.map((e, i) => (
              <div key={i}>
                <div>
                  <span className="syntax-number">$</span> {e.command}
                </div>
                {e.output.split("\n").map((line, j) =>
                  /✅|success|Finished|passing/i.test(line) ? (
                    <div key={j} className="terminal-success">
                      <Icon name="check" size={14} /> {line.replace("✅", "").trim()}
                    </div>
                  ) : (
                    <div key={j} className="terminal-muted">
                      {line}
                    </div>
                  ),
                )}
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
