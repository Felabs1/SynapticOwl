"use client";

import { Fragment } from "react";
import { useBoard, type DiagramEdge, type DiagramNode as Node, type NodeKind } from "@/lib/board";
import { Icon, type IconName } from "@/components/owl/icons";

/**
 * "The big picture" panel: the active board diagram drawn as the design's vertical
 * stack of nodes. Consecutive nodes are joined by a connector labelled with the
 * edge between them (in either direction).
 */

const ICON: Record<NodeKind, IconName> = {
  wallet: "wallet",
  program: "code",
  account: "layers",
  pda: "layers",
  tx: "arrow",
};
const SUBTITLE: Record<NodeKind, string> = {
  wallet: "Transaction signer",
  program: "Your on-chain logic",
  account: "Account data",
  pda: "Program-derived address",
  tx: "Transaction",
};

function edgeBetween(edges: DiagramEdge[], a: string, b: string) {
  return edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
}

function NodeBox({ node }: { node: Node }) {
  const active = node.kind === "program";
  return (
    <div className={`diagram-node ${active ? "node-active" : ""}`}>
      <span className="node-icon">
        <Icon name={ICON[node.kind] ?? "layers"} size={18} />
      </span>
      <div>
        <strong>{node.label}</strong>
        <span>
          {node.data ? (
            <span className="count-value">
              <b key={node.data}>{node.data}</b>
            </span>
          ) : (
            SUBTITLE[node.kind] ?? node.kind
          )}
        </span>
      </div>
      {active && <span className="node-status" />}
    </div>
  );
}

export function Diagram() {
  const { diagrams, activeDiagram } = useBoard((s) => s.snapshot);
  const d = activeDiagram ? diagrams[activeDiagram] : null;

  return (
    <section className="panel diagram-panel">
      <div className="panel-heading">
        <span>
          <Icon name="layers" size={15} /> THE BIG PICTURE
        </span>
        <span className="live-label">
          <span className="tiny-dot green" /> Live
        </span>
      </div>
      <div className="diagram-canvas">
        <div className="diagram-grid" />
        {!d ? (
          <p className="board-empty-note">Accounts and programs get drawn here as Owl explains them.</p>
        ) : (
          <>
            {d.nodes.map((node, i) => {
              const next = d.nodes[i + 1];
              const edge = next ? edgeBetween(d.edges, node.id, next.id) : undefined;
              const pulsing = !!edge && d.pulse === `${edge.from}->${edge.to}`;
              return (
                <Fragment key={node.id}>
                  <NodeBox node={node} />
                  {next && (
                    <div className={`diagram-connector ${next.kind === "account" || next.kind === "pda" ? "green-connector" : ""} ${pulsing ? "connector-pulse" : ""}`}>
                      <span className="connector-line" />
                      {edge?.label && <span className="connector-label">{edge.label}</span>}
                      <span className="connector-arrow">⌄</span>
                    </div>
                  )}
                </Fragment>
              );
            })}
            <div className="diagram-legend">
              <span className="tiny-dot purple" /> Program <span className="tiny-dot green" /> Account data
            </div>
          </>
        )}
      </div>
    </section>
  );
}
