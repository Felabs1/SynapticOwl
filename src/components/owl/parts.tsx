"use client";

/** Layout pieces from the SynapticOwl design prototype (src/App.tsx), adapted to live data. */
import { useState, type CSSProperties, type ReactNode } from "react";
import { Icon, Owl } from "./icons";

export function CaptionLine({
  user,
  children,
  current = false,
  name = "Sol",
}: {
  user?: boolean;
  children: ReactNode;
  current?: boolean;
  name?: string;
}) {
  return (
    <div
      className={`caption-line ${current ? "current-caption" : ""} ${user ? "user-caption" : ""}`}
    >
      <div className={user ? "user-avatar" : "tutor-avatar"}>
        {user ? <span /> : <Owl size={19} />}
      </div>
      <div className="caption-body">
        <div className="caption-meta">
          <strong>{user ? "You" : name}</strong>
          <span>
            {current ? (
              <span className="speaking-label">
                <span className="speaking-bars">
                  <i />
                  <i />
                  <i />
                </span>{" "}
                Speaking
              </span>
            ) : user ? (
              "just now"
            ) : (
              "a moment ago"
            )}
          </span>
        </div>
        <p>
          {children}
          {current && <span className="caption-cursor" />}
        </p>
      </div>
    </div>
  );
}
export function ConceptCard({
  title,
  children,
  onClick,
}: {
  title: string;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="concept-card" onClick={onClick}>
      <span className="concept-icon">
        <Icon name="book" size={16} />
      </span>
      <span>
        <strong>
          {title}
          <Icon name="external" size={12} />
        </strong>
        <span>{children}</span>
      </span>
    </button>
  );
}

export function Timeline({
  step,
  onJump,
  names,
  title = "YOUR FIRST SOLANA PROGRAM",
  duration = "12 min",
}: {
  step: number;
  onJump: (step: number) => void;
  names: string[];
  title?: string;
  duration?: string;
}) {
  const last = Math.max(1, names.length - 1);
  return (
    <div className="timeline-wrap">
      <div className="timeline-heading">
        <span>{title.toUpperCase()}</span>
        <span>
          Step <b>{Math.max(0, step) + 1}</b> of {Math.max(1, names.length)}{" "}
          <span className="timeline-duration">~{duration}</span>
        </span>
      </div>
      <div className="timeline">
        <div className="timeline-track" />
        <div
          className="timeline-progress"
          style={{ width: `${(Math.max(0, step) / last) * 100}%` }}
        />
        {names.map((name, i) => (
          <button
            key={`${i}-${name}`}
            onClick={() => onJump(i)}
            aria-label={`Step ${i + 1}: ${name}`}
            aria-current={i === step ? "step" : undefined}
            className={`timeline-dot ${i < step ? "completed" : ""} ${i === step ? "current" : ""}`}
          >
            <span className="timeline-tooltip">
              {i + 1}. {name}
            </span>
            {i < step && <Icon name="check" size={8} />}
          </button>
        ))}
      </div>
      <div className="timeline-bottom">
        <span>{names[step] ?? "Waiting for the first step"}</span>
        <span>{names.length ? Math.round(((step + 1) / names.length) * 100) : 0}% complete</span>
      </div>
    </div>
  );
}

export function VoiceDock({
  step,
  paused,
  listening,
  speed,
  copied,
  onJump,
  onPause,
  onMic,
  onSpeed,
  onCopy,
  names,
  title,
  duration,
  theory = false,
  speaking = false,
  status,
}: {
  step: number;
  paused: boolean;
  listening: boolean;
  speed: number;
  copied: boolean;
  onJump: (step: number) => void;
  onPause: () => void;
  onMic: () => void;
  onSpeed: () => void;
  onCopy: () => void;
  names: string[];
  title?: string;
  duration?: string;
  theory?: boolean;
  /** Tutor audio is playing (animates the waveform). */
  speaking?: boolean;
  /** Overrides the dock's status text, e.g. live voice session state. */
  status?: { title: string; subtitle: string };
}) {
  return (
    <footer className="voice-dock">
      <div className="dock-voice">
        <button
          className={`mic-button ${listening ? "mic-listening" : ""}`}
          onClick={onMic}
          aria-label={listening ? "End voice session" : "Talk to Owl"}
        >
          <Icon name="mic" size={23} />
        </button>
        <div className="voice-status">
          <strong>
            {status?.title ??
              (listening
                ? "Listening…"
                : paused
                  ? "Take your time."
                  : `Explaining step ${step + 1} of ${names.length}`)}
          </strong>
          <span>
            {status?.subtitle ??
              (listening ? "Go ahead. I’m all ears." : paused ? "Resume whenever you’re ready" : "You can interrupt anytime")}
          </span>
        </div>
        <span className={`waveform ${paused && !listening && !speaking ? "waveform-paused" : ""}`}>
          {Array.from({ length: 19 }, (_, i) => (
            <i
              key={i}
              style={
                {
                  "--h": `${8 + (Math.sin(i * 2.4) + 1) * 12}px`,
                  animationDelay: `${i * 63}ms`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      </div>
      <Timeline step={step} onJump={onJump} names={names} title={title} duration={duration} />
      <div className="playback-controls">
        <div className="playback-buttons">
          <button
            className="icon-button"
            onClick={() => onJump(Math.max(0, step - 1))}
            aria-label="Previous step"
            disabled={step === 0}
          >
            <Icon name="back" size={17} />
          </button>
          <button
            className="pause-button"
            onClick={onPause}
            aria-label={paused ? "Resume lesson" : "Pause lesson"}
          >
            <Icon name={paused ? "play" : "pause"} size={17} />
          </button>
          <button
            className="icon-button"
            onClick={() => onJump(Math.min(names.length - 1, step + 1))}
            aria-label="Next step"
            disabled={step === names.length - 1}
          >
            <Icon name="next" size={17} />
          </button>
          <button className="speed-button" onClick={onSpeed} title="Change playback speed">
            {speed}×
          </button>
          <span className="controls-divider" />
          <button
            className={`icon-button ${copied ? "copied" : ""}`}
            onClick={onCopy}
            aria-label={copied ? "Copied" : theory ? "Copy lesson notes" : "Copy code"}
            title={copied ? "Copied!" : theory ? "Copy lesson notes" : "Copy code"}
          >
            <Icon name={copied ? "check" : "copy"} size={17} />
          </button>
        </div>
        <span className="keyboard-hint">
          <kbd>space</kbd> to {paused ? "resume" : "pause"}
        </span>
      </div>
    </footer>
  );
}

export function Landing({
  onStart,
  onExplore,
  onAsk,
  voiceReady,
}: {
  onStart: (topic?: string) => void;
  onExplore: () => void;
  /** A typed question: any Solana topic, answered by the live tutor (no mic needed). */
  onAsk: (question: string) => void;
  voiceReady: boolean;
}) {
  const [question, setQuestion] = useState("");
  return (
    <main className="landing">
      <div className="landing-glow" />
      <div className="landing-eyebrow">
        <span className="tiny-dot green" /> YOUR CURIOSITY. YOUR PACE. YOUR SOLANA ERA.
      </div>
      <div className="hero-owl">
        <Owl size={65} />
      </div>
      <h1>
        Learn Solana
        <br />
        by <span>talking to it.</span>
      </h1>
      <p className="landing-subtitle">
        From “how does it work?” to “now I get it.”
        <br />
        <span>Talk through the theory. Watch ideas move. Build when you’re ready.</span>
      </p>
      <div className="landing-mic-wrap">
        <button
          className="mic-button landing-mic"
          onClick={() => onStart()}
          aria-label="Start your first lesson"
        >
          <Icon name="mic" size={29} />
        </button>
      </div>
      <span className="landing-mic-label">Let’s make something click.</span>
      <span className="landing-mic-hint">
        {voiceReady
          ? "Tap to talk · no mic? Type below and Owl answers out loud"
          : "Voice tutor not connected yet · plays the scripted demo lesson"}
      </span>
      <form
        className="landing-ask"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) onAsk(question.trim());
        }}
      >
        <Icon name="spark" size={16} />
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about Solana… e.g. How do PDAs work?"
          aria-label="Type a question for Owl"
        />
        <button type="submit" aria-label="Ask Owl" disabled={!question.trim()}>
          <Icon name="arrow" size={16} />
        </button>
      </form>
      <div className="suggestion-chips">
        {[
          "Explain Proof of History",
          "Follow a transaction",
          "Explain staking",
          "Write my first smart contract",
        ].map((text, i) => (
          <button key={text} onClick={() => onStart(text)}>
            <Icon
              name={i === 3 ? "code" : i === 1 ? "arrow" : i === 2 ? "spark" : "layers"}
              size={15}
            />
            {text}
            <Icon name="arrow" size={14} />
          </button>
        ))}
      </div>
      <button className="explore-all-topics" onClick={onExplore}>
        Explore all 5 topics <Icon name="arrow" size={13} />
      </button>
      <div className="landing-feature-strip">
        <span>
          <Icon name="volume" size={15} /> Talk, don’t type
        </span>
        <i />
        <span>
          <Icon name="layers" size={15} /> Watch concepts come alive
        </span>
        <i />
        <span>
          <Icon name="spark" size={15} /> Interrupt. Explore. Understand.
        </span>
      </div>
      <div className="landing-bottom">
        <span className="solana-mark">
          <i />
          <i />
          <i />
        </span>{" "}
        Built for curious minds. Powered by Solana.
        <span className="demo-pill">{voiceReady ? "LIVE VOICE TUTOR" : "DEMO MODE"}</span>
      </div>
      <div className="landing-decoration decoration-left">
        <div>
          <span className="tiny-dot purple" /> A little less abstract.
        </div>
        <div className="landing-mini-chain">
          <span>
            #<small>7f3a</small>
          </span>
          <i />
          <span>
            #<small>b8e2</small>
          </span>
          <i />
          <span>
            #<small>9c41</small>
          </span>
        </div>
        <span className="decoration-caption">
          <Icon name="check" size={12} /> One hash. Then the next. Now it clicks.
        </span>
      </div>
      <div className="landing-decoration decoration-right">
        <Owl size={21} />
        <p>
          “A shared clock. Not a wristwatch.
          <br />
          Let me show you the difference.”
        </p>
        <span className="decoration-caption">
          <span className="speaking-bars">
            <i />
            <i />
            <i />
          </span>{" "}
          Sol makes it click.
        </span>
      </div>
    </main>
  );
}
