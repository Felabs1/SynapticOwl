"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useWallet } from "@solana/wallet-adapter-react";
import { LessonBoard } from "@/components/board/LessonBoard";
import { useBoard, type BoardStep } from "@/lib/board";
import { boardTools, flushHeldSteps } from "@/lib/boardTools";
import { useDemo } from "@/lib/demo";
import { narrator, useNarrator } from "@/lib/narrator";
import { speech, stripAudioTags } from "@/lib/speech";
import { useTranscript } from "@/lib/transcript";
import { Icon, Owl } from "./icons";
import { CONCEPTS, TOPICS, topicFromPrompt, type LessonId } from "./lessons";
import { CaptionLine, ConceptCard, Landing, VoiceDock } from "./parts";
import { TheoryBoard, TopicLibrary } from "./TheoryBoard";
import { CredentialCard, WalletChip } from "./Wallet";

/**
 * SynapticOwl app shell, ported from the Figma Make prototype.
 *
 * - The LIVE board (lessonId "anchor") answers anything: the ElevenLabs agent drives the board
 *   through client tools and the transcript shows what was actually said. Two ways in:
 *     voice: mic on, the agent talks (VoiceConversation);
 *     text:  no mic needed, the learner types and each reply is read out in the tutor's voice
 *            through /api/tts (TextConversation, textOnly).
 *   Without an agent configured, the scripted demo lesson (lessons/counter-program.json) plays.
 * - The other topics (Proof of History, transactions, accounts, staking) are the prototype's
 *   scripted visual lessons (TheoryBoard), narrated step by step in the tutor's voice.
 */

const VOICE_READY = !!process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID;
/** Live sessions bill by the minute: end them when nobody is using them. */
const IDLE_END_MS = 2 * 60_000; // no messages, speech or typing for 2 minutes
const HIDDEN_END_MS = 30_000; // tab hidden / switched away for 30 seconds
/** How the current agent session was started. Read by the onMessage callback. */
const session = { mode: "voice" as "voice" | "text" };
/** Each persona: personality (sent as {{persona}}) + its own ElevenLabs voice (premade voices). */
const PERSONAS = [
  { name: "Sol, Hype YouTuber", blurb: "Big energy. Clear explanations.", voiceId: "TX3LPaxmHKxFdv7VOQHJ" /* Liam */, style: "Sol, a high-energy tech YouTuber: enthusiastic, uses analogies, always accurate" },
  { name: "Professor Ledger", blurb: "Deep dives. First principles.", voiceId: "onwK4e9ZLuTAKqWW03F9" /* Daniel */, style: "Professor Ledger, a rigorous computer science professor: precise terms, first principles, probing follow-up questions" },
  { name: "Calm Mentor", blurb: "Slow down. Make it stick.", voiceId: "SAz9YHcvj6GT2YYXdXww" /* River */, style: "a calm, patient mentor: slow pace, small steps, lots of reassurance" },
];
const PERSONA_KEY = "synapticowl.persona";
const personaByName = (name: string) => PERSONAS.find((p) => p.name === name) ?? PERSONAS[0];
/** Playback speed → ms per typed character on the board. */
const TYPING_MS: Record<number, number> = { 0.75: 26, 1: 18, 1.5: 10 };

function describeStep(s: BoardStep): string {
  const a = s.args ?? {};
  switch (s.tool) {
    case "write_code": {
      const n = String(a.code ?? "").replace(/\n$/, "").split("\n").length;
      return `Write ${n} line${n === 1 ? "" : "s"} of ${a.file}`;
    }
    case "highlight_lines":
      return `Focus on lines ${a.from}–${a.to}`;
    case "annotate":
      return `Note: ${a.text}`;
    case "draw_diagram":
      return "Draw the big picture";
    case "update_diagram":
      return "Update the diagram";
    case "run_terminal":
      return `Run ${a.command}`;
    case "show_concept_card":
      return `Concept: ${a.term}`;
    case "show_scene":
      return a.title ? `Scene: ${a.title}` : `Show ${a.type}`;
    case "update_scene":
      return "Update the scene";
    case "clear_board":
      return "Fresh board";
  }
}

// Development-only handle for driving the board / transcript from the browser console.
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  (window as unknown as { __owl: unknown }).__owl = { boardTools, transcript: useTranscript, board: useBoard };
}

export function OwlApp() {
  const addMessage = useCallback((role: "user" | "agent", text: string) => {
    const t = useTranscript.getState();
    const last = t.entries[t.entries.length - 1];
    // Typed messages are added locally when sent; skip the echo if the SDK reports them too.
    const clean = role === "agent" ? stripAudioTags(text) : text;
    if (!clean) return;
    if (role === "user" && last?.role === "user" && last.text === clean.trim()) return;
    t.add(role === "user" ? "user" : "tutor", clean);
    // Text mode has no agent audio: read each reply out in the tutor's voice.
    if (role === "agent" && session.mode === "text") narrator.say(clean);
  }, []);

  return (
    <ConversationProvider
      clientTools={boardTools}
      onMessage={({ message, role }) => addMessage(role, message)}
      // Exact word timings as the tutor's audio plays: drives captions and cue-timed visuals.
      onAudioAlignmentPlayback={({ alignment }) => speech.alignment(alignment.chars, alignment.char_start_times_ms)}
      onInterruption={() => speech.cancel()}
      onError={(e) => console.error("ElevenLabs error", e)}
    >
      <Shell />
    </ConversationProvider>
  );
}

function Shell() {
  const [screen, setScreen] = useState<"landing" | "lesson">("landing");
  const [lessonId, setLessonId] = useState<LessonId>("anchor");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [theoryProgress, setTheoryProgress] = useState(0);
  const [mode, setMode] = useState<"lesson" | "interruption" | "quiz">("lesson");
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  // Remember the chosen tutor across reloads.
  const [persona, setPersona] = useState(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(PERSONA_KEY) : null;
    return saved && PERSONAS.some((p) => p.name === saved) ? saved : PERSONAS[0].name;
  });
  const [personaOpen, setPersonaOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [sound, setSound] = useState(true);
  const [autoplay, setAutoplay] = useState(true);
  const [copied, setCopied] = useState(false);
  const [answer, setAnswer] = useState<number | null>(null);
  const [concept, setConcept] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [asked, setAsked] = useState("");
  const [voiceError, setVoiceError] = useState("");
  /** Why the last session was ended automatically (shown in the dock). */
  const [autoEnded, setAutoEnded] = useState("");
  /** The question that opened the live board (null = the counter lesson). */
  const [liveTitle, setLiveTitle] = useState<string | null>(null);
  const [sessionMode, setSessionMode] = useState<"voice" | "text">("voice");
  const [narrationDone, setNarrationDone] = useState(false);
  const narrationKey = useRef("");
  const transcriptRef = useRef<HTMLDivElement>(null);
  const pendingMessage = useRef<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  // Live data
  const conversation = useConversation();
  const { publicKey } = useWallet();
  const live = conversation.status === "connected";
  const connecting = conversation.status === "connecting";
  const { timeline, cursor, seek, snapshot, setTypingSpeed } = useBoard();
  const demo = useDemo();
  const entries = useTranscript((s) => s.entries);
  const narrating = useNarrator((s) => s.speaking);
  const narrationOn = useNarrator((s) => s.enabled);
  const textMode = live && sessionMode === "text";

  const tutorName = persona.split(",")[0];
  const lesson = TOPICS.find((t) => t.id === lessonId)!;
  const isTheory = lessonId !== "anchor";
  const boardStepNames = useMemo(() => timeline.map(describeStep), [timeline]);
  const stepNames = isTheory ? lesson.steps.map((s) => s.name) : boardStepNames;
  const dockStep = isTheory ? step : Math.max(0, cursor - 1);
  const active = screen === "lesson" && !paused && mode === "lesson" && !concept && !libraryOpen && !settings;
  const activeFile = snapshot.activeFile ? snapshot.files[snapshot.activeFile] : null;
  const lessonNotes = `${lesson.title}\n\n${lesson.steps.map((s, i) => `${i + 1}. ${s.name}\n${s.takeaway}`).join("\n\n")}`;

  // ---------------------------------------------------------------- voice
  /**
   * Start (or continue) a tutor session. "voice" uses the mic; "text" needs no mic and
   * the replies are read out loud. If the mic is missing or blocked, falls back to text.
   */
  const startTutor = useCallback(
    async (firstMessage?: string, wanted: "voice" | "text" = "voice") => {
      setVoiceError("");
      setAutoEnded("");
      if (!VOICE_READY) {
        demo.play();
        return;
      }
      if (live) {
        if (firstMessage) {
          useTranscript.getState().add("user", firstMessage);
          conversation.sendUserMessage(firstMessage);
        }
        return;
      }
      demo.stop();
      narrator.stop();
      speech.reset();
      pendingMessage.current = firstMessage ?? null;

      let mode = wanted;
      if (mode === "voice") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((t) => t.stop());
        } catch {
          mode = "text";
          setVoiceError("No microphone available, so you’re in type mode. Owl still answers out loud.");
        }
      }
      session.mode = mode;
      setSessionMode(mode);
      try {
        const res = await fetch("/api/signed-url");
        const json = await res.json();
        if (!json.signedUrl) throw new Error(json.error ?? "Couldn’t reach the tutor");
        conversation.startSession({
          signedUrl: json.signedUrl,
          textOnly: mode === "text",
          dynamicVariables: {
            wallet: publicKey?.toBase58() ?? "",
            persona: personaByName(persona).style,
          },
          // The persona's own voice for this session.
          overrides: { tts: { voiceId: personaByName(persona).voiceId } },
        });
      } catch (e) {
        setVoiceError(e instanceof Error ? e.message : String(e));
      }
    },
    [conversation, demo, live, persona, publicKey],
  );

  // Deliver a question typed (or picked) before the session finished connecting.
  useEffect(() => {
    if (live && pendingMessage.current) {
      useTranscript.getState().add("user", pendingMessage.current);
      conversation.sendUserMessage(pendingMessage.current);
      pendingMessage.current = null;
    }
  }, [live, conversation]);

  // Narration and saved choice follow the selected persona.
  useEffect(() => {
    const p = personaByName(persona);
    narrator.setVoice(p.voiceId, "hq" in p && p.hq === true);
    window.localStorage.setItem(PERSONA_KEY, persona);
  }, [persona]);
  const startTutorRef = useRef(startTutor);
  startTutorRef.current = startTutor;

  const stopTutor = useCallback(() => {
    conversation.endSession();
    narrator.stop();
  }, [conversation]);

  /** Mic button: end the session, or start talking (switching from type mode if needed). */
  function micPressed() {
    if (live && !textMode) return stopTutor();
    if (isTheory) openLiveBoard(`Questions about ${lesson.shortTitle}`);
    if (textMode) {
      stopTutor();
      window.setTimeout(() => startTutor(undefined, "voice"), 400);
      return;
    }
    startTutor(undefined, "voice");
  }

  // ---------------------------------------------------------------- scripted theory lessons
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!active || !isTheory || theoryProgress >= 1) return;
    if (reducedMotion) return setTheoryProgress(1);
    const timer = window.setInterval(() => setTheoryProgress((p) => Math.min(1, p + 0.006 * speed)), 60);
    return () => clearInterval(timer);
  }, [active, isTheory, speed, theoryProgress, reducedMotion]);

  useEffect(() => {
    if (!active || !isTheory || theoryProgress < 1) return;
    if (narrationOn && !narrationDone) return; // let the tutor finish the sentence
    if (step === lesson.steps.length - 1) {
      setPaused(true);
      return;
    }
    if (!autoplay) return;
    const timer = window.setTimeout(() => {
      setStep((s) => s + 1);
      setTheoryProgress(0);
    }, 1800 / speed);
    return () => clearTimeout(timer);
  }, [active, isTheory, theoryProgress, step, lesson.steps.length, autoplay, speed, narrationOn, narrationDone]);

  useEffect(() => setTypingSpeed(TYPING_MS[speed] ?? 18), [speed, setTypingSpeed]);

  // Narrate each visual-lesson step in the tutor's voice.
  const stepKey = isTheory && screen === "lesson" ? `${lessonId}:${step}` : "";
  useEffect(() => {
    narrationKey.current = stepKey;
    if (!stepKey) return;
    setNarrationDone(false);
    const caption = lesson.steps[step]?.caption ?? "";
    narrator.speak(caption).then(() => {
      if (narrationKey.current === stepKey) setNarrationDone(true);
    });
    const next = lesson.steps[step + 1]?.caption;
    if (next) narrator.preload(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);
  // Stop narrating when leaving the visual lessons.
  useEffect(() => {
    if (!isTheory || screen !== "lesson") narrator.stop();
  }, [isTheory, screen]);
  // Pause narration whenever the visual lesson is paused or covered by a panel.
  const narrationHeld = isTheory && screen === "lesson" && (paused || mode !== "lesson" || !!concept || settings || libraryOpen);
  useEffect(() => {
    if (narrationHeld) narrator.pause();
    else narrator.resume();
  }, [narrationHeld]);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (e.code === "Space" && screen === "lesson" && mode === "lesson" && !["INPUT", "TEXTAREA", "BUTTON", "SELECT"].includes(tag)) {
        e.preventDefault();
        togglePause();
      }
      if (e.key === "Escape") {
        setMode("lesson");
        setSettings(false);
        setConcept(null);
        setPersonaOpen(false);
        setLibraryOpen(false);
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });

  // ---------------------------------------------------------------- actions
  function selectTopic(id: LessonId, quiz = false) {
    setLessonId(id);
    setLibraryOpen(false);
    setScreen("lesson");
    setStep(0);
    setTheoryProgress(0);
    setPaused(quiz);
    setMode(quiz ? "quiz" : "lesson");
    setAnswer(null);
    setConcept(null);
    setAsked("");
    setQuestionText("");
  }

  /** Landing chips and the big mic: scripted visual lessons, or the counter lesson by voice. */
  function start(prompt = "") {
    const id = prompt ? topicFromPrompt(prompt) : "anchor";
    selectTopic(id, prompt.includes("Quiz"));
    setLiveTitle(null);
    if (id === "anchor") startTutor(prompt || undefined, "voice");
    else if (prompt) setAsked(prompt);
  }

  /** Switch to the live board for an open-ended question. */
  function openLiveBoard(title: string) {
    selectTopic("anchor");
    setLiveTitle(title);
  }

  /** Any typed question from the landing page: open the live board and ask in type mode. */
  function askFromLanding(question: string) {
    if (!VOICE_READY) return start(question);
    openLiveBoard(question);
    useBoard.getState().reset();
    useTranscript.getState().clear();
    startTutor(question, "text");
  }

  function jump(next: number) {
    if (isTheory) {
      setStep(next);
      setTheoryProgress(1);
      setPaused(true);
    } else {
      seek(next + 1);
    }
    setMode("lesson");
  }

  function togglePause() {
    if (isTheory) setPaused((p) => !p);
    else if (textMode) narrating ? narrator.stop() : undefined;
    else if (live) conversation.setMuted(!conversation.isMuted);
    else demo.togglePause();
  }

  /** Send a question to the live tutor (starting a session if needed). */
  function ask(text: string) {
    setMode("lesson");
    if (VOICE_READY) {
      // Open-ended questions are answered on the live board, by voice if a voice session is on.
      if (isTheory) openLiveBoard(text);
      return startTutor(text, live ? sessionMode : "text");
    }
    // No agent: fall back to the prototype's canned answers.
    if (isTheory) {
      setAsked(text);
      const match = Object.keys(CONCEPTS).find((k) => text.toLowerCase().includes(k.toLowerCase()));
      setConcept(match || lesson.sideConcept);
    } else if (/discriminator|space/i.test(text)) setMode("interruption");
    else {
      setAsked(text);
      setConcept(/pda/i.test(text) ? "PDA" : /rent/i.test(text) ? "Rent" : "Let’s unpack that");
    }
  }

  function sideQuestion() {
    if (isTheory && !live) return setConcept(lesson.sideConcept);
    ask(lesson.sideQuestion);
  }

  async function copyCode() {
    const text = isTheory ? lessonNotes : (activeFile?.lines.join("\n") ?? "");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setConcept(isTheory ? "Lesson notes" : "Copy code");
    }
  }

  // ---------------------------------------------------------------- derived UI
  const theoryCaption = (() => {
    const source = lesson.steps[step]?.caption || lesson.steps[0]?.caption || "";
    return source.slice(0, Math.max(45, Math.ceil(source.length * Math.min(1, theoryProgress * 1.35))));
  })();
  const tutorTalking = live && !textMode ? conversation.isSpeaking : narrating;

  // Save credits: end a live session that's idle or in a hidden tab.
  const lastActivity = useRef(Date.now());
  useEffect(() => {
    lastActivity.current = Date.now();
  }, [entries.length, tutorTalking, questionText, live]);
  useEffect(() => {
    if (!live) return;
    let hiddenSince = document.hidden ? Date.now() : 0;
    const onVisibility = () => {
      hiddenSince = document.hidden ? Date.now() : 0;
    };
    document.addEventListener("visibilitychange", onVisibility);
    const check = window.setInterval(() => {
      const now = Date.now();
      if (hiddenSince && now - hiddenSince > HIDDEN_END_MS) {
        stopTutor();
        setAutoEnded("You switched away, so I ended the session to save credits.");
      } else if (!tutorTalking && now - lastActivity.current > IDLE_END_MS) {
        stopTutor();
        setAutoEnded("No activity for 2 minutes, so I ended the session to save credits.");
      }
    }, 5000);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(check);
    };
  }, [live, tutorTalking, stopTutor]);

  // When the tutor FINISHES talking (not before it starts: it calls tools first), land any
  // visuals whose cue words were never heard. Each cue also has its own timeout.
  const wasTalking = useRef(false);
  useEffect(() => {
    const finished = wasTalking.current && !tutorTalking;
    wasTalking.current = tutorTalking;
    if (!finished) return;
    const t = window.setTimeout(flushHeldSteps, 2500);
    return () => window.clearTimeout(t);
  }, [tutorTalking]);
  const lastTutorIndex = entries.map((e) => e.role).lastIndexOf("tutor");

  const dockStatus = isTheory
    ? undefined
    : voiceError
      ? { title: "Voice didn’t start", subtitle: voiceError }
      : connecting
        ? { title: "Connecting to Owl…", subtitle: "One second" }
        : textMode
          ? narrating
            ? { title: `${tutorName} is answering`, subtitle: "Type below to ask more" }
            : { title: "Type mode: no mic needed", subtitle: "Ask below · Owl answers out loud" }
        : live
          ? conversation.isMuted
            ? { title: "Mic muted", subtitle: "Press play to unmute" }
            : conversation.isSpeaking
              ? { title: `${tutorName} is explaining`, subtitle: "Interrupt anytime: just talk" }
              : { title: "Listening…", subtitle: "Ask anything about Solana" }
          : autoEnded
            ? { title: "Session paused", subtitle: `${autoEnded} Tap the mic or type to continue.` }
          : demo.playing
            ? { title: `Demo lesson · step ${demo.index + 1} of ${demo.total}`, subtitle: demo.paused ? "Paused" : "Scripted narration" }
            : VOICE_READY
              ? { title: "Tap the mic or type a question", subtitle: "No mic? Typing works too" }
              : { title: "Press play for the demo lesson", subtitle: "Voice tutor not connected yet" };

  const sidebarConcepts: { term: string; text: string }[] = isTheory
    ? lesson.concepts.map((c) => ({ term: c, text: CONCEPTS[c]?.analogy ?? "" }))
    : snapshot.cards.length
      ? snapshot.cards.map((c) => ({ term: c.term, text: c.definition }))
      : lesson.concepts.map((c) => ({ term: c, text: CONCEPTS[c]?.analogy ?? "" }));
  // The tutor adds a card per new term; show the latest few so the conversation keeps its space.
  const MAX_CONCEPTS = 3;
  const visibleConcepts = sidebarConcepts.slice(-MAX_CONCEPTS).reverse();

  useEffect(() => {
    transcriptRef.current?.scrollTo({ top: transcriptRef.current.scrollHeight });
  }, [entries.length, theoryCaption, asked, mode, screen]);

  // ---------------------------------------------------------------- render
  return (
    <div className={`app ${screen === "landing" ? "is-landing" : ""}`}>
      <header className="topbar">
        <button className="brand" onClick={() => setScreen("landing")} aria-label="SynapticOwl home">
          <span className="brand-mark">
            <Owl size={30} />
          </span>
          <span>
            Synaptic<span className="brand-owl">Owl</span>
          </span>
          <span className="beta-badge">BETA</span>
        </button>
        {screen === "lesson" ? (
          <div className="lesson-title">
            <span className="lesson-title-icon">
              <Icon name="book" size={15} />
            </span>
            <div>
              {liveTitle && !isTheory ? (
                <>
                  <span>ASK OWL ANYTHING</span>
                  <strong>{liveTitle}</strong>
                </>
              ) : (
                <>
                  <span>
                    {isTheory ? "SOLANA EXPLAINED" : "SOLANA DEVELOPMENT"} <span>/</span> LESSON{" "}
                    {String(TOPICS.findIndex((t) => t.id === lessonId) + 1).padStart(2, "0")}
                  </span>
                  <strong>{lesson.title}</strong>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="header-tagline">From curious to on-chain.</div>
        )}
        <div className="header-actions">
          <WalletChip />
          <span className="header-divider" />
          <div className="persona-wrap">
            <button className="persona-button" onClick={() => setPersonaOpen(!personaOpen)} aria-expanded={personaOpen}>
              <span className="persona-avatar">
                <Owl size={20} />
              </span>
              <span>
                <small>YOUR TUTOR</small>
                {persona}
              </span>
              <Icon name="chevron" size={14} />
            </button>
            {personaOpen && (
              <div className="dropdown persona-dropdown">
                <div className="dropdown-label">A DIFFERENT WAY TO CLICK</div>
                {PERSONAS.map((p, i) => (
                  <button
                    key={p.name}
                    onClick={() => {
                      setPersonaOpen(false);
                      if (p.name === persona) return;
                      setPersona(p.name);
                      // Mid-session: restart in the new persona's voice, same mode (talk / type).
                      if (live) {
                        const mode = sessionMode;
                        stopTutor();
                        window.setTimeout(() => startTutorRef.current(undefined, mode), 500);
                      }
                    }}
                  >
                    <span className={`persona-option-avatar persona-${i}`}>
                      <Owl size={21} />
                    </span>
                    <span>
                      <strong>{p.name}</strong>
                      <small>{live && p.name !== persona ? "Switches voice now" : p.blurb}</small>
                    </span>
                    {persona === p.name && <Icon name="check" size={15} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="header-divider" />
          <button
            className={`icon-button settings-button ${settings ? "selected" : ""}`}
            onClick={() => setSettings(!settings)}
            aria-label="Open settings"
          >
            <Icon name="settings" size={19} />
          </button>
        </div>
      </header>

      {screen === "landing" ? (
        <Landing onStart={start} onAsk={askFromLanding} onExplore={() => setLibraryOpen(true)} voiceReady={VOICE_READY} />
      ) : (
        <>
          <main className="workspace">
            <div className="workspace-top">
              <div className="workspace-label">
                <span className="tiny-dot purple" />
                <span>{isTheory ? "MAKE THE INVISIBLE VISIBLE" : "THE LESSON BOARD"}</span>
                <button className="workspace-tag browse-topics" onClick={() => setLibraryOpen(true)}>
                  Explore topics <Icon name="chevron" size={11} />
                </button>
              </div>
              <div className="view-switcher">
                <button className={mode === "lesson" ? "active" : ""} onClick={() => setMode("lesson")}>
                  <Icon name={isTheory ? "layers" : "code"} size={14} /> {isTheory ? "Visual lesson" : "Lesson"}
                </button>
                <button className={mode === "interruption" ? "active" : ""} onClick={sideQuestion}>
                  <Icon name="question" size={14} /> Side question
                </button>
                <button
                  className={mode === "quiz" ? "active" : ""}
                  onClick={() => {
                    setMode("quiz");
                    setAnswer(null);
                  }}
                >
                  <Icon name="spark" size={14} /> Quiz me
                </button>
              </div>
            </div>
            <div className={`lesson-layout ${isTheory ? "theory-layout" : ""} ${mode === "interruption" ? "board-paused" : ""}`}>
              <div className="lesson-board">
                {isTheory ? (
                  <TheoryBoard
                    key={lessonId}
                    lesson={lesson}
                    step={step}
                    progress={theoryProgress}
                    playing={active}
                    speed={speed}
                    onReplay={() => {
                      setStep(0);
                      setTheoryProgress(0);
                      setPaused(false);
                      setMode("lesson");
                    }}
                  />
                ) : (
                  <LessonBoard />
                )}
                <div className="board-note">
                  <span>
                    <Icon name={isTheory ? "layers" : "code"} size={13} />{" "}
                    {isTheory ? "Real concepts. Illustrative animations." : "Real code. Simulated terminal."}
                  </span>
                  <span>Your next “aha” is one question away.</span>
                </div>
              </div>

              <aside className={`lesson-sidebar ${mode === "quiz" ? "quiz-active" : ""}`}>
                <section className="panel transcript-panel">
                  <div className="panel-heading">
                    <span>
                      <Icon name="volume" size={15} /> {mode === "quiz" ? "KNOWLEDGE CHECK" : "THE CONVERSATION"}
                    </span>
                    <span className="transcript-label">
                      {mode === "quiz" ? (
                        "01 / 01"
                      ) : (
                        <>
                          <span className="tiny-dot purple" /> {live ? (textMode ? "Type mode" : "Live transcript") : "Transcript"}
                        </>
                      )}
                    </span>
                  </div>
                  {mode === "quiz" ? (
                    <div className="quiz-content">
                      <div className="quiz-owl">
                        <Owl size={30} />
                        <span>LET’S MAKE IT STICK</span>
                      </div>
                      <h2>
                        {isTheory ? (
                          <>
                            Make the
                            <br />
                            idea stick.
                          </>
                        ) : (
                          <>
                            A little space
                            <br />
                            for a big idea.
                          </>
                        )}
                      </h2>
                      {liveTitle && !isTheory ? (
                        <p>Owl will quiz you on what’s on the board right now, out loud or by typing.</p>
                      ) : (
                        <>
                      <p>{lesson.question}</p>
                      <div className="quiz-options">
                        {lesson.options.map((option, i) => (
                          <button
                            key={option}
                            className={`${answer === i ? (i === 1 ? "answer-correct" : "answer-wrong") : ""} ${answer !== null && i === 1 ? "reveal-correct" : ""}`}
                            onClick={() => setAnswer(i)}
                          >
                            <span className="option-letter">{String.fromCharCode(65 + i)}</span>
                            {option}
                            {answer === i && <Icon name={i === 1 ? "check" : "close"} size={17} />}
                          </button>
                        ))}
                      </div>
                      {answer !== null ? (
                        <div className={`quiz-feedback ${answer === 1 ? "correct" : ""}`}>
                          <strong>{answer === 1 ? "Exactly. You’ve got this." : "Not quite. Let’s connect the dots."}</strong>
                          <p>{lesson.explanation}</p>
                          <button onClick={() => setMode("lesson")}>
                            Back to the lesson <Icon name="arrow" size={14} />
                          </button>
                        </div>
                      ) : (
                        <div className="quiz-hint">
                          <Icon name="mic" size={14} /> Tap an answer
                        </div>
                      )}
                        </>
                      )}
                      {!isTheory && VOICE_READY && (
                        <button className="voice-quiz-button" onClick={() => ask("Quiz me on what we just built so I can earn my on-chain credential.")}>
                          <Icon name="spark" size={14} /> Let Owl quiz you to earn your credential
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="transcript-content" ref={transcriptRef}>
                        <div className="transcript-date">
                          <span /> Today, a little more on-chain <span />
                        </div>
                        {isTheory ? (
                          <>
                            <CaptionLine user>{asked || `Help me understand ${lesson.shortTitle.toLowerCase()}.`}</CaptionLine>
                            <CaptionLine name={tutorName}>
                              {`Absolutely. Let’s make ${lesson.shortTitle.toLowerCase()} visual. No code needed — just follow along, and interrupt whenever you like.`}
                            </CaptionLine>
                            <div className="transcript-step">
                              <span /> STEP {step + 1} · {stepNames[step]?.toUpperCase()} <span />
                            </div>
                            <div className="active-lesson-caption">
                              <CaptionLine name={tutorName} current={active}>
                                {theoryCaption}
                              </CaptionLine>
                            </div>
                          </>
                        ) : entries.length === 0 ? (
                          <>
                            <CaptionLine name={tutorName}>
                              {VOICE_READY
                                ? "Hey! Tap the mic, or type below if you’d rather not talk. Ask me anything about Solana, like “Teach me how to write a simple smart contract.”"
                                : "The voice tutor isn’t connected yet. Press play below and I’ll walk you through building a counter program."}
                            </CaptionLine>
                            {asked && <CaptionLine user>{asked}</CaptionLine>}
                          </>
                        ) : (
                          entries.map((e, i) =>
                            e.role === "user" ? (
                              <CaptionLine key={e.id} user>
                                {e.text}
                              </CaptionLine>
                            ) : (
                              <CaptionLine key={e.id} name={tutorName} current={i === lastTutorIndex && tutorTalking}>
                                {e.text}
                              </CaptionLine>
                            ),
                          )
                        )}
                        <button className="suggested-question" onClick={sideQuestion}>
                          <Icon name="question" size={14} /> {lesson.sideQuestion} <Icon name="arrow" size={13} />
                        </button>
                      </div>
                      <form
                        className={`question-input ${live && !textMode ? "input-listening" : ""}`}
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!questionText.trim()) return;
                          ask(questionText.trim());
                          setQuestionText("");
                        }}
                      >
                        <Icon name="mic" size={15} />
                        <input
                          value={questionText}
                          onChange={(e) => setQuestionText(e.target.value)}
                          placeholder={live && !textMode ? "Talk, or type your question" : "Type any question · Owl answers out loud"}
                          aria-label="Ask your tutor a question"
                        />
                        <button aria-label="Send question" type="submit">
                          <Icon name="arrow" size={16} />
                        </button>
                      </form>
                    </>
                  )}
                </section>
                <section className="concepts-section">
                  <div className="concepts-heading">
                    <span>
                      <Icon name="book" size={14} /> THINGS THAT CLICKED
                    </span>
                    <span>
                      {sidebarConcepts.length} concept{sidebarConcepts.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {visibleConcepts.map((c) => (
                    <ConceptCard key={c.term} title={c.term} onClick={() => setConcept(c.term)}>
                      {c.text}
                    </ConceptCard>
                  ))}
                  {sidebarConcepts.length > MAX_CONCEPTS && (
                    <div className="concepts-more">
                      + {sidebarConcepts.length - MAX_CONCEPTS} earlier concept
                      {sidebarConcepts.length - MAX_CONCEPTS === 1 ? "" : "s"}
                    </div>
                  )}
                  {!isTheory && <CredentialCard lessonId={1} />}
                </section>
              </aside>
            </div>
          </main>
          <VoiceDock
            step={dockStep}
            paused={isTheory ? paused || mode !== "lesson" : !tutorTalking}
            listening={live && !textMode}
            speaking={tutorTalking}
            speed={speed}
            copied={copied}
            onJump={jump}
            onPause={togglePause}
            onMic={micPressed}
            onSpeed={() => setSpeed(speed === 0.75 ? 1 : speed === 1 ? 1.5 : 0.75)}
            onCopy={copyCode}
            names={stepNames}
            title={isTheory ? lesson.shortTitle : liveTitle ? "Ask Owl anything" : "Live lesson board"}
            duration={isTheory ? lesson.duration : `${timeline.length} steps`}
            theory={isTheory}
            status={dockStatus}
          />
        </>
      )}

      {mode === "interruption" && screen === "lesson" && !isTheory && (
        <div className="modal-backdrop interruption-backdrop">
          <section className="interruption-modal" role="dialog" aria-modal="true" aria-labelledby="interruption-title">
            <div className="interruption-top">
              <span className="side-question-pill">
                <Icon name="question" size={13} /> Side question <span>·</span> Lesson paused
              </span>
              <button className="icon-button" onClick={() => setMode("lesson")} aria-label="Close side question">
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="interruption-avatar">
              <Owl size={35} />
              <span className="speaking-bars">
                <i />
                <i />
                <i />
              </span>
            </div>
            <div className="modal-eyebrow">GREAT QUESTION. LET’S ZOOM IN.</div>
            <h2 id="interruption-title">“Wait, what’s a discriminator?”</h2>
            <p>
              Think of it as your account’s name tag.
              <br />
              Anchor checks these first 8 bytes to know <em>what kind</em> of account it’s reading.
            </p>
            <div className="focus-code">
              <code>
                #[account(init, payer = user,{" "}
                <span>
                  space = <b>8</b> + <b>8</b>
                </span>
                )]
              </code>
            </div>
            <div className="byte-diagram">
              <div className="byte-section discriminator-bytes">
                <span className="bytes-label">THE NAME TAG</span>
                <div className="byte-cells">
                  {["A7", "E2", "19", "B4", "03", "F8", "6C", "D1"].map((b, i) => (
                    <i key={i}>{b}</i>
                  ))}
                </div>
                <strong>8-byte discriminator</strong>
                <span>“I’m a Counter account.”</span>
              </div>
              <span className="bytes-plus">+</span>
              <div className="byte-section count-bytes">
                <span className="bytes-label">THE ACTUAL DATA</span>
                <div className="byte-cells">
                  {Array.from({ length: 8 }, (_, i) => (
                    <i key={i}>{i === 7 ? "01" : "00"}</i>
                  ))}
                </div>
                <strong>8-byte count</strong>
                <span>Your u64 value.</span>
              </div>
            </div>
            <div className="total-space">
              <span /> 16 bytes total. That’s all the space we need. <span />
            </div>
            <button className="primary-button resume-button" onClick={() => setMode("lesson")}>
              Got it. Back to building <Icon name="arrow" size={16} />
            </button>
            <span className="resume-note">Right where we left off. No rewinding required.</span>
          </section>
        </div>
      )}

      {libraryOpen && <TopicLibrary selected={lessonId} onSelect={selectTopic} onClose={() => setLibraryOpen(false)} />}

      {settings && (
        <div className="modal-backdrop" onClick={() => setSettings(false)}>
          <section
            className="settings-modal panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="settings-title">
              <div>
                <span className="modal-eyebrow">MAKE YOURSELF AT HOME</span>
                <h2 id="settings-title">Your learning space.</h2>
              </div>
              <button className="icon-button" onClick={() => setSettings(false)} aria-label="Close settings">
                <Icon name="close" />
              </button>
            </div>
            <div className="setting-row">
              <div>
                <strong>Read lessons out loud</strong>
                <p>Narrate visual lessons and typed answers in the tutor’s voice.</p>
              </div>
              <button
                className={`toggle ${narrationOn ? "toggle-on" : ""}`}
                role="switch"
                aria-checked={narrationOn}
                aria-label="Read lessons out loud"
                onClick={() => {
                  useNarrator.getState().setEnabled(!narrationOn);
                  setSound(!narrationOn);
                }}
              >
                <span />
              </button>
            </div>
            <div className="setting-row">
              <div>
                <strong>Keep the lesson moving</strong>
                <p>Automatically advance visual lessons.</p>
              </div>
              <button
                className={`toggle ${autoplay ? "toggle-on" : ""}`}
                role="switch"
                aria-checked={autoplay}
                aria-label="Auto advance lesson"
                onClick={() => setAutoplay(!autoplay)}
              >
                <span />
              </button>
            </div>
            <div className="setting-row">
              <div>
                <strong>Playback speed</strong>
                <p>How fast code is typed and visuals advance.</p>
              </div>
              <select aria-label="Playback speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                <option value={0.75}>0.75×</option>
                <option value={1}>1×</option>
                <option value={1.5}>1.5×</option>
              </select>
            </div>
            <div className="settings-note">
              <Icon name="question" size={15} />{" "}
              {VOICE_READY
                ? "Talk with your mic, or type: Owl answers out loud either way (ElevenLabs). Terminal output is simulated."
                : "Voice tutor not configured: the Anchor lesson plays a scripted demo. Terminal output is simulated."}
            </div>
          </section>
        </div>
      )}

      {concept && (
        <div className="modal-backdrop" onClick={() => setConcept(null)}>
          <section
            className="concept-modal panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="concept-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="concept-modal-top">
              <span className="concept-icon">
                <Icon name="book" size={21} />
              </span>
              <button className="icon-button" onClick={() => setConcept(null)} aria-label="Close concept">
                <Icon name="close" />
              </button>
            </div>
            <div className="modal-eyebrow">ONE MORE THING THAT CLICKS</div>
            <h2 id="concept-title">{concept}</h2>
            {concept === "Copy code" || concept === "Lesson notes" ? (
              <>
                <p>Clipboard access isn’t available here. Select and copy the text below.</p>
                <textarea
                  readOnly
                  value={concept === "Lesson notes" ? lessonNotes : (activeFile?.lines.join("\n") ?? "")}
                  aria-label="Text to copy"
                  onFocus={(e) => e.target.select()}
                />
              </>
            ) : (
              <>
                <p>
                  {CONCEPTS[concept]?.description ??
                    snapshot.cards.find((c) => c.term === concept)?.definition ??
                    "Instructions are the actions and accounts are the memory. Anchor connects the two: a Context lists the accounts an instruction needs, and checks them before your code runs."}
                </p>
                <div className="concept-analogy">
                  <Icon name="spark" size={18} />
                  <span>{CONCEPTS[concept]?.analogy ?? "Your program is the recipe. Your accounts hold the ingredients."}</span>
                </div>
              </>
            )}
            <button className="primary-button" onClick={() => setConcept(null)}>
              That clicks <Icon name="check" size={16} />
            </button>
          </section>
        </div>
      )}
      {!sound && <style>{".speaking-bars { animation: none; opacity: .35 } .speaking-bars i { animation: none }"}</style>}
    </div>
  );
}
