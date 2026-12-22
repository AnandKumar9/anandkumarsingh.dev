"use client";

import { select } from "d3-selection";
import { zoom, zoomIdentity } from "d3-zoom";
import { useEffect, useId, useRef, useState } from "react";
import { characterGenders, characters, connections, type CharacterId } from "./exit-party-data";
import styles from "./exit-party-graph.module.css";

const characterIds = Object.keys(characters) as CharacterId[];
const sharedSources = ["nico", "kareem"] as const;
const sharedTargets = ["marlowe", "samir"] as const;
const sharedX = (characters.nico[1] + characters.kareem[1]) / 2;
const sharedY = (characters.nico[2] + characters.kareem[2]) / 2;
const sharedName = sharedSources.map((id) => characters[id][0]).join(" & ");

// Shift labels out of the paths of nearby connections while keeping them below their nodes.
const labelOffsets: Partial<Record<CharacterId, number>> = {
  ari: 24,
  eddie: -27,
  esme: -35,
  bill: 27,
  latika: 23,
  david: 10,
  drew: -12,
  gloria: -85,
  sebastian: 22,
  cole: -24,
  marlowe: -54,
  samir: 34,
};

const outgoingCounts = new Map<CharacterId, number>();
for (const [from, to, , both] of connections) {
  outgoingCounts.set(from, (outgoingCounts.get(from) ?? 0) + 1);
  if (both) outgoingCounts.set(to, (outgoingCounts.get(to) ?? 0) + 1);
}

function nodeRadius(id: CharacterId) {
  return 7 + 2 * (outgoingCounts.get(id) ?? 0);
}

function svgCoordinate(value: number) {
  // Stabilize SVG attributes across server and browser floating-point calculations.
  return value.toFixed(3);
}

function characterNeighborhood(id: CharacterId | "") {
  const related = id ? connections.filter(([from, to]) => from === id || to === id) : [];
  const relatedBranches = sharedTargets.filter((to) => id === to || id === "nico" || id === "kareem");
  const visible = new Set<CharacterId>(related.flatMap(([from, to]) => [from, to]));
  if (id) visible.add(id);
  if (relatedBranches.length) {
    sharedSources.forEach((source) => visible.add(source));
    relatedBranches.forEach((target) => visible.add(target));
  }
  return { related, relatedBranches, visible };
}

export default function ExitPartyGraph() {
  const [active, setActive] = useState<CharacterId | "">("");
  const [edgeTooltip, setEdgeTooltip] = useState<{ label: string; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const graph = useRef<SVGGElement>(null);
  const edgeTap = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const ripple = useRef<Animation[]>([]);
  const controls = useRef<(factor?: number) => void>(() => {});
  const arrow = useId();

  useEffect(() => {
    if (!svg.current || !graph.current) return;
    const surface = select(svg.current);
    const layer = select(graph.current);
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.75, 5])
      .filter((event) => event.type !== "wheel" && !event.button &&
        !event.target.closest("[data-character]") &&
        !(event.type === "touchstart" && event.target.closest("[data-edge-label]")))
      .on("zoom", (event) => {
        layer.attr("transform", event.transform.toString());
        setEdgeTooltip(null);
      });

    surface.call(behavior);
    surface.on("dblclick.zoom", null);
    controls.current = (factor) => {
      if (factor === undefined) surface.call(behavior.transform, zoomIdentity);
      else surface.call(behavior.scaleBy, factor);
    };
    return () => {
      surface.on(".zoom", null);
      ripple.current.forEach((animation) => animation.cancel());
    };
  }, []);

  function startEdgeTap(event: React.PointerEvent<SVGGElement>) {
    if (event.pointerType === "touch" && event.isPrimary) {
      edgeTap.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }

  function finishEdgeTap(event: React.PointerEvent<SVGGElement>) {
    const start = edgeTap.current;
    if (event.pointerType !== "touch" || start?.pointerId !== event.pointerId) return false;
    edgeTap.current = null;
    return Math.hypot(event.clientX - start.x, event.clientY - start.y) <= 10;
  }

  function activateNode(id: CharacterId) {
    setActive(active === id ? "" : id);
    ripple.current.forEach((animation) => animation.cancel());
    ripple.current = [];
    if (!graph.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const [, x, y] = characters[id];
    for (const nodeId of characterNeighborhood(id).visible) {
      const node = graph.current.querySelector<SVGGElement>(`[data-character="${nodeId}"] > g`);
      if (!node) continue;
      const [, nodeX, nodeY] = characters[nodeId];
      const distance = Math.hypot(nodeX - x, nodeY - y);
      const travel = 6 / (1 + distance / 550);
      ripple.current.push(node.animate(
        [
          { transform: "translateX(0)" },
          { transform: `translateX(${travel}px)`, offset: 0.22 },
          { transform: `translateX(${-travel * 0.65}px)`, offset: 0.48 },
          { transform: `translateX(${travel * 0.25}px)`, offset: 0.72 },
          { transform: "translateX(0)" },
        ],
        { duration: 460, delay: Math.min(distance * 0.28, 260) },
      ));
    }
  }

  const { related, relatedBranches, visible } = characterNeighborhood(active);

  return (
    <section className={styles.section} aria-label="Exit Party character graph">
      <div className={styles.toolbar}>
        <label>
          Character
          <select value={active} onChange={(event) => setActive(event.target.value as CharacterId | "")}>
            <option value="">All characters</option>
            {characterIds.map((id) => <option key={id} value={id}>{characters[id][0]}</option>)}
          </select>
        </label>
        <div className={styles.buttons}>
          <button type="button" onClick={() => controls.current(1 / 1.4)} aria-label="Zoom out">−</button>
          <button type="button" onClick={() => controls.current(1.4)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => { controls.current(); setActive(""); }}>Reset</button>
        </div>
      </div>
      <div className={styles.viewport} onScroll={() => setEdgeTooltip(null)}>
        <svg ref={svg} viewBox="0 0 1220 810" aria-label="Character relationships. Drag the background to pan."
          onClick={() => setEdgeTooltip(null)}>
          <defs>
            <marker id={arrow} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10Z" className={styles.arrow} />
            </marker>
          </defs>
          <g ref={graph}>
            {sharedTargets.map((to) => {
              const [, x, y] = characters[to];
              const dx = x - sharedX;
              const dy = y - sharedY;
              const inset = (nodeRadius(to) + 2) / Math.hypot(dx, dy);
              return (
                <line key={to} className={styles.edge} x1={sharedX} y1={sharedY}
                  x2={svgCoordinate(x - dx * inset)} y2={svgCoordinate(y - dy * inset)}
                  markerEnd={`url(#${arrow})`}
                  opacity={!active || relatedBranches.includes(to) ? 1 : 0.18} />
              );
            })}
            {connections.map(([from, to, label, both]) => {
              const [, x1, y1] = characters[from];
              const [, x2, y2] = characters[to];
              const dx = x2 - x1;
              const dy = y2 - y1;
              const distance = Math.hypot(dx, dy);
              const startInset = (nodeRadius(from) + 2) / distance;
              const endInset = (nodeRadius(to) + 2) / distance;
              const endpoints = {
                x1: svgCoordinate(x1 + dx * startInset),
                y1: svgCoordinate(y1 + dy * startInset),
                x2: svgCoordinate(x2 - dx * endInset),
                y2: svgCoordinate(y2 - dy * endInset),
              };
              const showTooltip = label ? (event: React.MouseEvent<SVGGElement>) => {
                const bounds = event.currentTarget.closest("section")?.getBoundingClientRect();
                if (bounds) {
                  setEdgeTooltip({
                    label,
                    x: event.clientX - bounds.left,
                    y: event.clientY - bounds.top,
                  });
                }
              } : undefined;
              const hoverTooltip = showTooltip ? (event: React.PointerEvent<SVGGElement>) => {
                if (event.pointerType !== "touch") showTooltip(event);
              } : undefined;
              return (
                <g key={`${from}-${to}`} opacity={!active || active === from || active === to ||
                  (from === "nico" && to === "kareem" && relatedBranches.length > 0) ? 1 : 0.18}
                  data-edge-label={label || undefined}
                  onPointerDown={label ? startEdgeTap : undefined}
                  onPointerUp={showTooltip ? (event) => {
                    if (finishEdgeTap(event)) showTooltip(event);
                  } : undefined}
                  onPointerCancel={label ? () => { edgeTap.current = null; } : undefined}
                  onPointerEnter={hoverTooltip}
                  onPointerMove={hoverTooltip}
                  onPointerLeave={label ? (event) => {
                    if (event.pointerType !== "touch") setEdgeTooltip(null);
                  } : undefined}
                  onClick={showTooltip ? (event) => {
                    event.stopPropagation();
                    showTooltip(event);
                  } : undefined}>
                  {label && <line {...endpoints} className={styles.edgeHoverTarget} />}
                  <line {...endpoints} className={styles.edge}
                    markerStart={both ? `url(#${arrow})` : undefined} markerEnd={`url(#${arrow})`} />
                </g>
              );
            })}
            {characterIds.map((id) => {
              const [name, x, y, description] = characters[id];
              const radius = nodeRadius(id);
              const labelX = labelOffsets[id] ?? 0;
              const activate = () => activateNode(id);
              return (
                <g key={id} data-character={id} data-gender={characterGenders[id]} className={styles.character} transform={`translate(${x},${y})`}
                  opacity={!active || visible.has(id) ? 1 : 0.35}
                  role="button" tabIndex={0} aria-label={name} aria-pressed={active === id}
                  onClick={activate} onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      activate();
                    }
                  }}>
                  <title>{description ? `${name} — ${description}` : name}</title>
                  <g>
                    <circle r={radius} />
                    <text x={labelX} y={radius + 18}>{name}</text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      {edgeTooltip && (
        <div className={styles.edgeTooltip} role="tooltip" style={{ left: edgeTooltip.x, top: edgeTooltip.y }}>
          {edgeTooltip.label}
        </div>
      )}
      <div className={styles.details} aria-live="polite">
        {active ? <>
          <strong>{characters[active][0]}</strong>
          {characters[active][3] && <p>{characters[active][3]}</p>}
          {(related.length > 0 || relatedBranches.length > 0) && <ul>{related.map(([from, to, label, both]) => (
            <li key={`${from}-${to}`}><span title={label || undefined}>{characters[from][0]} {both ? "↔" : "→"} {characters[to][0]}</span></li>
          ))}{relatedBranches.map((to) => (
            <li key={to}>{sharedName} → {characters[to][0]}</li>
          ))}</ul>}
        </> : <p>Select a character to see their connections.</p>}
      </div>
    </section>
  );
}
