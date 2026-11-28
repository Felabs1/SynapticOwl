"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { TOPICS, type LearningTopic, type LessonId } from "./lessons";

export function TopicGlyph({ id, size = 22 }: { id: LessonId; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {id === "history" ? (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 6v6l4 2M8 2h8" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </>
      ) : id === "transactions" ? (
        <>
          <path d="M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5" />
        </>
      ) : id === "accounts" ? (
        <>
          <path d="m12 3 10 5-10 5L2 8zM3 13l9 5 9-5M3 18l9 5 9-5" />
        </>
      ) : id === "staking" ? (
        <>
          <path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6z" />
          <path d="m8 12 3 3 5-6" />
        </>
      ) : (
        <>
          <path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18" />
        </>
      )}
    </svg>
  );
}

export function TopicLibrary({
  selected,
  onSelect,
  onClose,
}: {
  selected: LessonId;
  onSelect: (id: LessonId) => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section
        className="topic-library"
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="library-top">
          <span className="modal-eyebrow">FOLLOW YOUR CURIOSITY</span>
          <button className="icon-button" onClick={onClose} aria-label="Close topics">
            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <h2 id="library-title">There’s a whole network to understand.</h2>
        <p>No prerequisites. Pick a rabbit hole. We’ll make it click.</p>
        <div className="topic-grid">
          {TOPICS.map((topic, i) => (
            <button
              key={topic.id}
              className={`topic-card topic-${topic.color} ${selected === topic.id ? "topic-selected" : ""}`}
              onClick={() => onSelect(topic.id)}
            >
              <div className="topic-card-top">
                <span className="topic-glyph">
                  <TopicGlyph id={topic.id} />
                </span>
                <span className="topic-format">
                  {topic.id === "anchor" ? "CODE ALONG" : "VISUAL EXPLAINER"}
                </span>
              </div>
              <span className="topic-card-number">
                0{i + 1} / {topic.category}
              </span>
              <h3>{topic.shortTitle}</h3>
              <p>{topic.description}</p>
              <div className="topic-card-footer">
                <span>{topic.duration} · Beginner friendly</span>
                <span>
                  {selected === topic.id ? "Revisit" : "Explore"} <span>↗</span>
                </span>
              </div>
            </button>
          ))}
        </div>
        <div className="library-note">
          <span className="tiny-dot purple" /> Watch ideas move. Ask a side question. Learn at your
          own pace.
        </div>
      </section>
    </div>
  );
}

function Check() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path d="m3 8 3 3 7-7" />
    </svg>
  );
}
function Link({ active = true }: { active?: boolean }) {
  return (
    <div className={`visual-link ${active ? "link-active" : ""}`}>
      <span />
      <i />
      <svg width="7" height="10" viewBox="0 0 7 10" fill="none" stroke="currentColor">
        <path d="m1 1 4 4-4 4" />
      </svg>
    </div>
  );
}

export function TheoryBoard({
  lesson,
  step,
  progress,
  playing,
  speed,
  onReplay,
}: {
  lesson: LearningTopic;
  step: number;
  progress: number;
  playing: boolean;
  speed: number;
  onReplay: () => void;
}) {
  const [events, setEvents] = useState(1);
  const [transfer, setTransfer] = useState(0);
  const [selectedAccount, setSelectedAccount] = useState(1);
  const [delegated, setDelegated] = useState(0);
  const [experiment, setExperiment] = useState(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step]);
  const current = lesson.steps[step];
  const tick = Math.min(3, Math.floor(progress * 4));
  const validatorStake = [20 + delegated, 35, 45];
  const total = 100 + delegated;
  const voteCount = step < 3 ? Math.min(3, step) : Math.min(3, Math.floor(progress * 4) + 1);
  const voted = (validatorStake.slice(0, voteCount).reduce((a, b) => a + b, 0) / total) * 100;
  const actorLabels = ["Compose", "Sign", "Leader", "Execute", "Confirm", "Finalize"];
  function experimentAction() {
    setExperiment((x) => x + 1);
    if (lesson.id === "history") setEvents((e) => e + 1);
    if (lesson.id === "accounts") setTransfer((t) => t + 1);
    if (lesson.id === "staking") setDelegated((d) => d + 5);
  }
  return (
    <section
      className={`panel theory-board topic-${lesson.color} ${playing ? "is-playing" : "is-paused"}`}
      style={{ "--flow-duration": `${2.8 / speed}s` } as CSSProperties}
    >
      <div className="theory-board-toolbar">
        <span>
          <TopicGlyph id={lesson.id} size={15} /> THE VISUAL BOARD{" "}
          <span className="visual-mode-tag">No code. Just clarity.</span>
        </span>
        <span className="visual-live">
          <span className="tiny-dot green" />
          {playing ? "Animating live" : "Animation paused"}
        </span>
      </div>
      <div className="theory-board-body" ref={bodyRef}>
        <div className="theory-heading" key={`${lesson.id}-heading-${step}`}>
          <div className="modal-eyebrow">
            {lesson.category} <span> / </span> {String(step + 1).padStart(2, "0")}
          </div>
          <h2>{current.heading}</h2>
          <p>
            {lesson.id === "history"
              ? "A shared clock, built from one unbroken sequence."
              : lesson.id === "transactions"
                ? "One transaction. Six stages. Follow the journey."
                : lesson.id === "accounts"
                  ? "Logic over here. State over there. Everything connected."
                  : "A tiny network that makes a big idea visible."}
          </p>
        </div>
        <div className={`theory-scene scene-${lesson.id}`} key={`${lesson.id}-${step}`}>
          {lesson.id === "history" && (
            <>
              <div className="poh-top-label">
                <span className="clock-mark" />
                <span>SEQUENTIAL TO PRODUCE</span>
                <span className="sequence-direction">
                  TIME MOVES THIS WAY <span>→</span>
                </span>
              </div>
              <div className="hash-chain">
                {["7f3a", "b8e2", "9c41", "d06f"].map((hash, i) => (
                  <div className="hash-unit" key={hash}>
                    <div
                      className={`hash-card ${i <= (step > 0 ? 3 : tick) ? "hash-revealed" : ""} ${i === tick ? "hash-current" : ""}`}
                      style={{ "--node-delay": `${i * 140}ms` } as CSSProperties}
                    >
                      <div className="hash-card-label">
                        <span>HASH 0{i + 1}</span>
                        {step >= 3 ? <Check /> : <span className="hash-status-dot" />}
                      </div>
                      <span className="hash-symbol">#</span>
                      <strong>
                        {hash}
                        <span>…</span>
                      </strong>
                      <div className="hash-formula">
                        {i === 0 ? "initial value" : `hash(output ${i})`}
                      </div>
                      <span className="hash-bottom-line" />
                    </div>
                    {i < 3 && <Link active={step > 0 || i < tick} />}
                    {i === 1 && (
                      <div
                        className={`chain-event ${step >= 2 || events > 1 ? "event-active" : ""}`}
                      >
                        <span className="event-stem" />
                        <span className="event-top">EVENT INSERTED</span>
                        <span className="event-pill" key={events}>
                          <span className="tiny-dot green" /> Transaction #
                          {events.toString().padStart(2, "0")}
                        </span>
                        <span className="event-order">after hash 02 · before hash 03</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="verification-row">
                <span className={step >= 3 ? "verification-on" : ""}>
                  <Check /> Check segment 01–02
                </span>
                <span className={step >= 3 ? "verification-on" : ""}>
                  <Check /> Check segment 03–04
                </span>
                <span className="verification-note">
                  {step >= 3 ? "VERIFIED IN PARALLEL" : "INDEPENDENTLY VERIFIABLE"}
                </span>
              </div>
            </>
          )}
          {lesson.id === "transactions" && (
            <>
              <div className="transaction-demo-label">
                <span className="tiny-dot green" /> ILLUSTRATIVE SOL TRANSFER{" "}
                <span>0.1 SOL · wallet A → wallet B</span>
              </div>
              <div className="transaction-route">
                {actorLabels.map((label, i) => (
                  <div
                    className={`journey-stop ${i <= step ? "journey-reached" : ""} ${i === step ? "journey-current" : ""}`}
                    key={label}
                  >
                    <span className="journey-node">
                      {i < step ? (
                        <Check />
                      ) : (
                        <span>{["01", "02", "03", "04", "05", "06"][i]}</span>
                      )}
                    </span>
                    {i < 5 && (
                      <span className="journey-rail">
                        <i />
                      </span>
                    )}
                    <strong>{label}</strong>
                    <span>
                      {
                        [
                          "Build message",
                          "Authorize",
                          "Scheduled slot",
                          "Update state",
                          "Stake votes",
                          "Deeper lockout",
                        ][i]
                      }
                    </span>
                  </div>
                ))}
              </div>
              <div className="transaction-envelope" key={experiment}>
                <div className="transaction-document">
                  <span className="document-icon">
                    <TopicGlyph id="transactions" size={22} />
                  </span>
                  <div>
                    <span>TRANSACTION MESSAGE</span>
                    <strong>Transfer 0.1 SOL</strong>
                  </div>
                  <span className={`transaction-state ${step > 0 ? "signed-state" : ""}`}>
                    {step === 0
                      ? "Unsigned"
                      : step < 3
                        ? "Signed"
                        : step < 5
                          ? "Executed"
                          : "Finalized"}
                  </span>
                </div>
                <div className="transaction-message-lines">
                  <span>
                    <i>From</i>
                    <b>7xKp…9mRb</b>
                  </span>
                  <span>
                    <i>To</i>
                    <b>3nWa…2dFe</b>
                  </span>
                  <span>
                    <i>Authorization</i>
                    <b>{step > 0 ? "Signature verified" : "Awaiting signature"}</b>
                  </span>
                </div>
                <span className="envelope-scan" />
              </div>
              <div className="commitment-levels">
                {["Processed", "Confirmed", "Finalized"].map((name, i) => (
                  <span className={step >= i + 3 ? "commitment-active" : ""} key={name}>
                    <span className="tiny-dot" />
                    {name}
                  </span>
                ))}
                <small>Increasing commitment, not a fixed timer.</small>
              </div>
            </>
          )}
          {lesson.id === "accounts" && (
            <>
              <div className="account-program">
                <span className="program-brackets">{"{ }"}</span>
                <div>
                  <span>EXECUTABLE LOGIC</span>
                  <strong>Your Solana program</strong>
                </div>
                <span className="program-no-state">Instructions in. State changes out.</span>
              </div>
              <div className="account-tree">
                <svg viewBox="0 0 600 42" preserveAspectRatio="none">
                  <path
                    d="M300 0v17H100v25M300 17v25M300 17h200v25"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeDasharray="5 5"
                  />
                </svg>
                <span>reads & writes authorized accounts</span>
              </div>
              <div className="account-cards">
                {["Wallet A", "Counter state", "Wallet B"].map((name, i) => (
                  <button
                    key={name}
                    className={`account-visual-card ${selectedAccount === i ? "account-selected" : ""}`}
                    onClick={() => setSelectedAccount(i)}
                  >
                    <div>
                      <span className="account-small-icon">
                        <TopicGlyph id={i === 1 ? "accounts" : "transactions"} size={16} />
                      </span>
                      <strong>{name}</strong>
                    </div>
                    <span className="account-address">
                      {["7xKp…9mRb", "PDA: 8aFv…4kZs", "3nWa…2dFe"][i]}
                    </span>
                    <span className="account-balance" key={transfer}>
                      {i === 0
                        ? Math.max(0, 2 - transfer * 0.1).toFixed(1)
                        : i === 1
                          ? "0.002"
                          : (1 + transfer * 0.1).toFixed(1)}{" "}
                      <small>SOL</small>
                    </span>
                    <span className="account-owner">
                      Owner <b>{i === 1 ? "Counter program" : "System program"}</b>
                    </span>
                    <div className="account-data-blocks">
                      {Array.from({ length: 8 }, (_, j) => (
                        <i key={j} style={{ animationDelay: `${j * 100}ms` }} />
                      ))}
                    </div>
                    <span className="account-card-footer">
                      {selectedAccount === i ? "Inspecting account" : "Tap to inspect"}
                    </span>
                  </button>
                ))}
              </div>
              <div className="account-inspection" key={`${selectedAccount}-${step}`}>
                <span className="inspection-label">
                  {step === 4 ? "PDA DERIVATION" : "INSIDE THIS ACCOUNT"}
                </span>
                <span>
                  {step === 4 ? (
                    <>
                      seeds + program ID + bump <b>→ deterministic address</b>
                    </>
                  ) : selectedAccount === 1 ? (
                    <>
                      data: <b>{"{ count: 1 }"}</b> <span className="inspection-separator">|</span>{" "}
                      owner: <b>Counter program</b>
                    </>
                  ) : (
                    <>
                      data: <b>empty</b> <span className="inspection-separator">|</span> owner:{" "}
                      <b>System program</b>
                    </>
                  )}
                </span>
              </div>
            </>
          )}
          {lesson.id === "staking" && (
            <>
              <div className="staking-vote-status">
                <span className="consensus-shield">
                  <TopicGlyph id="staking" size={28} />
                  <span className="shield-orbit" />
                </span>
                <div>
                  <span>ILLUSTRATIVE NETWORK · 3 VALIDATORS</span>
                  <strong>
                    {step < 3
                      ? "Every vote has a weight."
                      : voted > 66.6667
                        ? "Supermajority stake reached."
                        : "Votes are arriving…"}
                  </strong>
                </div>
                <span className="stake-total">
                  {total} <small>SOL active</small>
                </span>
              </div>
              <div className="validator-grid">
                {validatorStake.map((stake, i) => (
                  <div
                    className={`validator-card ${i < voteCount ? "validator-voted" : ""}`}
                    key={i}
                  >
                    <div className="validator-card-top">
                      <span className={`validator-ident validator-${i}`}>{["A", "B", "C"][i]}</span>
                      <span>
                        {i < voteCount ? (
                          <>
                            <Check /> Voted
                          </>
                        ) : (
                          "Awaiting vote"
                        )}
                      </span>
                    </div>
                    <span className="validator-name">Validator {["A", "B", "C"][i]}</span>
                    <strong>
                      {Math.round((stake / total) * 100)}
                      <small>%</small>
                    </strong>
                    <div className="validator-weight">
                      <span style={{ width: `${(stake / total) * 100}%` }} />
                    </div>
                    <span className="validator-stake">{stake} SOL delegated</span>
                  </div>
                ))}
              </div>
              <div className="supermajority-meter">
                <div className="supermajority-label">
                  <span>PARTICIPATING STAKE</span>
                  <strong>
                    {Math.round(voted)}% <span>/ &gt;⅔ required</span>
                  </strong>
                </div>
                <div className="supermajority-track">
                  <span style={{ width: `${voted}%` }} />
                  <i />
                </div>
                <span className="supermajority-caption">
                  A simplified illustration of voting weight, not a full consensus simulation.
                </span>
              </div>
            </>
          )}
        </div>
        <div className="visual-experiment">
          <span>
            <span className="experiment-spark">
              <svg
                width="13"
                height="13"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
              >
                <path d="m10 2 2.5 5.5L18 10l-5.5 2.5L10 18l-2.5-5.5L2 10l5.5-2.5Z" />
              </svg>
            </span>
            <span>
              {lesson.id === "history"
                ? "Give the clock something to remember."
                : lesson.id === "transactions"
                  ? "Follow it again. Notice what changes."
                  : lesson.id === "accounts"
                    ? "See state change, without writing a line."
                    : "Change the delegation. Watch the weights."}
            </span>
          </span>
          <button
            onClick={lesson.id === "transactions" ? onReplay : experimentAction}
            disabled={lesson.id === "accounts" && transfer >= 20}
          >
            <span>
              {lesson.id === "history"
                ? "+ Add an event"
                : lesson.id === "transactions"
                  ? "↻ Replay journey"
                  : lesson.id === "accounts"
                    ? "Transfer 0.1 SOL"
                    : "+ Delegate 5 SOL to A"}
            </span>
            <span>→</span>
          </button>
        </div>
      </div>
      <div className="visual-takeaway" key={`takeaway-${step}`}>
        <span className="takeaway-icon">
          <Check />
        </span>
        <div>
          <span>THE IDEA TO TAKE WITH YOU</span>
          <p>{current.takeaway}</p>
        </div>
        <span className="visual-step-count">
          {String(step + 1).padStart(2, "0")}
          <span> / 06</span>
        </span>
      </div>
    </section>
  );
}
