"use client";

import { useBoard, type DiagramNode } from "@/lib/board";

const W = 180;
const H = 64;
const GAP = 70;

const COLORS: Record<DiagramNode["kind"], string> = {
  wallet: "#14F195",
  program: "#9945FF",
  account: "#00C2FF",
  pda: "#FFB547",
  tx: "#FF6B9A",
};

/**
 * Boxes-and-arrows diagram, laid out left to right in node order.
 * TODO: smarter layout (dagre/elk) and animated transitions between states.
 */
export function Diagram() {
  const { diagrams, activeDiagram } = useBoard((s) => s.snapshot);
  const d = activeDiagram ? diagrams[activeDiagram] : null;
  if (!d) return <div className="panel empty">Diagrams will appear here.</div>;

  const pos = new Map(d.nodes.map((n, i) => [n.id, { x: 20 + i * (W + GAP), y: 40 }]));
  const width = 40 + d.nodes.length * (W + GAP);

  return (
    <div className="panel diagram">
      <svg viewBox={`0 0 ${width} 160`} width="100%">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
          </marker>
        </defs>
        {d.edges.map((e, i) => {
          const a = pos.get(e.from);
          const b = pos.get(e.to);
          if (!a || !b) return null;
          const pulsing = d.pulse === `${e.from}->${e.to}`;
          return (
            <g key={i} className={pulsing ? "pulse" : ""}>
              <line x1={a.x + W} y1={a.y + H / 2} x2={b.x} y2={b.y + H / 2} stroke="currentColor" markerEnd="url(#arrow)" />
              {e.label && (
                <text x={(a.x + W + b.x) / 2} y={a.y + H / 2 - 8} textAnchor="middle" className="edge-label">
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {d.nodes.map((n) => {
          const p = pos.get(n.id)!;
          return (
            <g key={n.id} className="node">
              <rect x={p.x} y={p.y} width={W} height={H} rx={10} fill="none" stroke={COLORS[n.kind] ?? "#888"} strokeWidth={2} />
              <text x={p.x + W / 2} y={p.y + 26} textAnchor="middle" className="node-label">{n.label}</text>
              {n.data && <text x={p.x + W / 2} y={p.y + 48} textAnchor="middle" className="node-data">{n.data}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
