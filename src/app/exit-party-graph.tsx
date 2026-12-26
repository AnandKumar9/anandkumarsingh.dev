"use client";

import { select } from "d3-selection";
import { zoom, zoomIdentity } from "d3-zoom";
import { useEffect, useId, useRef, useState } from "react";
import { characterGenders, characterSides, characters, connections, type CharacterId } from "./exit-party-data";

function isCounterpart(label?: string) {
  return label === "Counterpart" || label === "Counterparts";
}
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
  return 11 + 2 * (outgoingCounts.get(id) ?? 0);
}

function svgCoordinate(value: number) {
  // Stabilize SVG attributes across server and browser floating-point calculations.
  return value.toFixed(3);
}

function connectionPath(
  key: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  startPadding: number,
  endPadding: number,
) {
  // Seed each curve from its endpoints so it stays put when the graph rerenders.
  let seed = 0;
  for (const character of key) seed = (Math.imul(seed, 31) + character.charCodeAt(0)) >>> 0;
  const variation = (seed % 101) / 50 - 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.hypot(dx, dy);
  const bend = variation * Math.min(distance * 0.16, 26);
  const controlX = (x1 + x2) / 2 - (dy / distance) * bend;
  const controlY = (y1 + y2) / 2 + (dx / distance) * bend;

  // Inset along the curve's endpoint directions so the arrowheads clear the nodes.
  const startInset = startPadding / Math.hypot(controlX - x1, controlY - y1);
  const endInset = endPadding / Math.hypot(controlX - x2, controlY - y2);
  const startX = x1 + (controlX - x1) * startInset;
  const startY = y1 + (controlY - y1) * startInset;
  const endX = x2 + (controlX - x2) * endInset;
  const endY = y2 + (controlY - y2) * endInset;
  return `M${svgCoordinate(startX)} ${svgCoordinate(startY)} Q${svgCoordinate(controlX)} ${svgCoordinate(controlY)} ${svgCoordinate(endX)} ${svgCoordinate(endY)}`;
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
              const path = connectionPath(to, sharedX, sharedY, x, y, 0, nodeRadius(to) + 2);
              return (
                <path key={to} className={styles.edge} d={path}
                  markerEnd={`url(#${arrow})`}
                  opacity={!active || relatedBranches.includes(to) ? 1 : 0.18} />
              );
            })}
            {connections.map(([from, to, label, both]) => {
              const counterparts = isCounterpart(label);
              const [, x1, y1] = characters[from];
              const [, x2, y2] = characters[to];
              const path = connectionPath(
                `${from}-${to}`, x1, y1, x2, y2, nodeRadius(from) + 2, nodeRadius(to) + 2,
              );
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
                  {label && <path d={path} className={styles.edgeHoverTarget} />}
                  <path d={path} className={counterparts ? `${styles.edge} ${styles.counterpartsEdge}` : styles.edge}
                    markerStart={both && !counterparts ? `url(#${arrow})` : undefined}
                    markerEnd={counterparts ? undefined : `url(#${arrow})`} />
                  {counterparts && (
                    <g className={styles.counterpartsEndpoints} aria-hidden="true">
                      <circle cx={x1} cy={y1} r={nodeRadius(from) + 2} />
                      <circle cx={x2} cy={y2} r={nodeRadius(to) + 2} />
                    </g>
                  )}
                </g>
              );
            })}
            {characterIds.map((id) => {
              const [name, x, y, description] = characters[id];
              const radius = nodeRadius(id);
              const side = characterSides[id];
              const labelX = labelOffsets[id] ?? 0;
              const activate = () => activateNode(id);
              return (
                <g key={id} data-character={id} data-gender={characterGenders[id]} className={styles.character} transform={`translate(${x},${y})`}
                  opacity={!active || visible.has(id) ? 1 : 0.35}
                  role="button" tabIndex={0} aria-label={side ? `${name}, ${side}-side` : name} aria-pressed={active === id}
                  onClick={activate} onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      activate();
                    }
                  }}>
                  <title>{description ? `${name} — ${description}` : name}</title>
                  <g>
                    <circle r={radius} />
                    {side && (
                      <g className={styles.sideBadge} data-side={side}
                        transform={`translate(${radius + 5},${-radius - 5})`} aria-hidden="true">
                        <rect x={-13} y={-13} width={26} height={26} rx={5} />
                        <text y={6}>{side}</text>
                      </g>
                    )}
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
          {characterSides[active] && <> ({characterSides[active]}-side)</>}
          {characters[active][3] && <p>{characters[active][3]}</p>}
          {(related.length > 0 || relatedBranches.length > 0) && <ul>{related.map(([from, to, label, both]) => (
            <li key={`${from}-${to}`}>
              {characters[from][0]} {isCounterpart(label) ? "and" : both ? "↔" : "→"} {characters[to][0]}
              {label && <> ({label})</>}
            </li>
          ))}{relatedBranches.map((to) => (
            <li key={to}>{sharedName} → {characters[to][0]}</li>
          ))}</ul>}
        </> : <p>Select a character to see their connections.</p>}
      </div>
    </section>
  );
}
