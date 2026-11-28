"use client";

import { useEffect, useRef, useState } from "react";
import { useBoard, type Scene as SceneModel } from "@/lib/board";
import { Icon } from "@/components/owl/icons";

/**
 * Animated explainer scenes (show_scene). Each type has continuous built-in motion so the
 * board feels alive between the tutor's updates: blocks stack, counters tick, packets travel.
 */

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------------------------------------------------------------- compare
interface Side {
  label: string;
  value: string;
  note?: string;
  pace: number; // seconds per new block (visual pace)
}

function Stack({ side, accent }: { side: Side; accent: "orange" | "purple" }) {
  const [blocks, setBlocks] = useState(1);
  const [progress, setProgress] = useState(0);
  const start = useRef(Date.now());

  useEffect(() => {
    start.current = Date.now();
    setBlocks(1);
    if (reduced()) return;
    const id = setInterval(() => {
      const elapsed = (Date.now() - start.current) / 1000;
      setBlocks(1 + Math.floor(elapsed / side.pace));
      setProgress((elapsed % side.pace) / side.pace);
    }, 60);
    return () => clearInterval(id);
  }, [side.pace]);

  const shown = Math.min(blocks, 6);
  const waiting = side.pace > 4;
  return (
    <div className={`scene-side side-${accent}`}>
      <div className="scene-side-head">
        <span className="scene-side-icon">{side.label.slice(0, 1)}</span>
        <strong>{side.label}</strong>
      </div>
      <span className="scene-value" key={side.value}>
        {side.value}
      </span>
      <div className="scene-clock" style={{ "--p": `${progress * 360}deg` } as React.CSSProperties} />
      <div className="scene-stack">
        {Array.from({ length: shown }, (_, i) => (
          <i key={blocks - shown + i} className="scene-block" />
        ))}
      </div>
      <span className="scene-note">{side.note ?? (waiting ? "next block · waiting" : `+1 block / ${side.value}`)}</span>
      <span className="scene-count">{blocks} block{blocks === 1 ? "" : "s"}</span>
    </div>
  );
}

function Compare({ data }: { data: { left: Side; right: Side } }) {
  return (
    <div className="scene-compare">
      <Stack side={data.left} accent="orange" />
      <span className="scene-vs">vs</span>
      <Stack side={data.right} accent="purple" />
    </div>
  );
}

// ---------------------------------------------------------------- stat
function Stat({ data }: { data: { value: number; from: number; unit: string; label: string; decimals: number } }) {
  const [shown, setShown] = useState(data.from);
  useEffect(() => {
    if (reduced()) return setShown(data.value);
    const t0 = performance.now();
    const dur = 1600;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(data.from + (data.value - data.from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [data.value, data.from]);

  const text = shown.toLocaleString(undefined, {
    minimumFractionDigits: data.decimals,
    maximumFractionDigits: data.decimals,
  });
  return (
    <div className="scene-stat">
      <div className="scene-stat-ring" />
      <span className="scene-stat-value">
        {text}
        <small>{data.unit}</small>
      </span>
      <span className="scene-stat-label">{data.label}</span>
    </div>
  );
}

// ---------------------------------------------------------------- timeline
function Timeline({ data, reveal }: { data: { events: { date: string; label: string; tag: string }[] }; reveal: number }) {
  return (
    <ol className="scene-timeline">
      {data.events.slice(0, Math.max(1, reveal)).map((e, i) => (
        <li key={`${i}-${e.date}`} className={`tag-${e.tag}`}>
          <span className="scene-dot" />
          <span className="scene-date">{e.date}</span>
          <span className="scene-event">{e.label}</span>
        </li>
      ))}
    </ol>
  );
}

// ---------------------------------------------------------------- flow
function Flow({ data, reveal }: { data: { steps: string[]; packet?: string }; reveal: number }) {
  const steps = data.steps.slice(0, Math.max(2, reveal));
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const id = setInterval(() => setAt((a) => (a + 1) % steps.length), 1100);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <div className="scene-flow" style={{ "--n": steps.length } as React.CSSProperties}>
      <div className="scene-flow-track">
        <span className="scene-packet" style={{ left: `calc(${(at / Math.max(1, steps.length - 1)) * 100}% )` }}>
          {data.packet ?? "tx"}
        </span>
      </div>
      <div className="scene-flow-steps">
        {steps.map((s, i) => (
          <div key={`${i}-${s}`} className={`scene-step ${i === at ? "step-live" : i < at ? "step-done" : ""}`}>
            <b>{i + 1}</b>
            <span>{s}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- takeaway
function Takeaway({ data }: { data: { text: string; highlight?: string } }) {
  const parts = data.highlight ? data.text.split(data.highlight) : [data.text];
  return (
    <div className="scene-takeaway">
      <span className="scene-takeaway-pill">REMEMBER THIS</span>
      <p>
        {parts.map((p, i) => (
          <span key={i}>
            {p}
            {i < parts.length - 1 && <em>{data.highlight}</em>}
          </span>
        ))}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- panel
const TITLES: Record<SceneModel["type"], string> = {
  compare: "SIDE BY SIDE",
  stat: "BY THE NUMBERS",
  timeline: "WHAT HAPPENED",
  flow: "STEP BY STEP",
  takeaway: "THE TAKEAWAY",
};

export function Scene() {
  const scene = useBoard((s) => s.snapshot.scene);
  if (!scene) return null;
  return (
    <section className="panel scene-panel">
      <div className="panel-heading">
        <span>
          <Icon name="spark" size={15} /> {(scene.title ?? TITLES[scene.type]).toUpperCase()}
        </span>
        <span className="live-label">
          <span className="tiny-dot green" /> Live
        </span>
      </div>
      {/* Keyed by scene id so a new scene animates in; updates keep their running motion. */}
      <div className="scene-canvas" key={scene.id}>
        <div className="diagram-grid" />
        {scene.type === "compare" && <Compare data={scene.data} />}
        {scene.type === "stat" && <Stat data={scene.data} />}
        {scene.type === "timeline" && <Timeline data={scene.data} reveal={scene.reveal} />}
        {scene.type === "flow" && <Flow data={scene.data} reveal={scene.reveal} />}
        {scene.type === "takeaway" && <Takeaway data={scene.data} />}
      </div>
    </section>
  );
}
