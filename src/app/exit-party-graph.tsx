"use client";

import { select } from "d3-selection";
import { zoom, zoomIdentity } from "d3-zoom";
import { useEffect, useId, useRef, useState } from "react";
import { characterGenders, characterSides, characters, connections, type CharacterId } from "./exit-party-data";
import styles from "./exit-party-graph.module.css";

function isCounterpart(label?: string) {
  return label === "Counterpart" || label === "Counterparts";
}
const characterIds = Object.keys(characters) as CharacterId[];
const alphabeticalCharacterIds = [...characterIds].sort((left, right) =>
  characters[left][0].localeCompare(characters[right][0], "en"),
);
const crossSideDottedNodes = new Set(connections.flatMap(([from, to, label, , dotted = isCounterpart(label)]) => {
  const fromSide = characterSides[from];
  const toSide = characterSides[to];
  return dotted && fromSide && toSide && fromSide !== toSide ? [from, to] : [];
}));
const sharedSources = ["nico", "kareem"] as const;
const sharedTargets = ["marlowe", "samir"] as const;
const sharedLabels = { marlowe: "Daughter", samir: "Son" };
const sharedX = (characters.nico[1] + characters.kareem[1]) / 2;
const sharedY = (characters.nico[2] + characters.kareem[2]) / 2;
const sharedName = sharedSources.map((id) => characters[id][0]).join(" & ");
type GroupFocus = "A" | "B" | "counterparts";

// Shift labels out of the paths of nearby connections.
const labelOffsets: Partial<Record<CharacterId, number>> = {
  ari: 70,
  eddie: -40,
  esme: -69,
  bill: 52,
  pilar: 40,
  latika: 45,
  ibarri: -32,
  anton: 46,
  antonCousin: -25,
  albert: 35,
  felix: -45,
  drew: -32,
  cali: 13,
  eduardo: 35,
  ilieva: -35,
  luis: 18,
  gloria: -51,
  kareemRoommate: 38,
  nico: 75,
  kareem: -63,
  james: 42,
  saraya: 46,
  sebastian: 53,
  cole: 34,
  marlowe: -76,
  samir: 32,
};

// Move badges away from nearby connections and labels.
const badgeDirections: Partial<Record<CharacterId, [x: number, y: number]>> = {
  ari: [1, 1],
  eddie: [0, -1],
  bill: [-1, -1],
  ibarri: [1, 1],
  anton: [0, -1],
  luis: [-1, 0.5],
  ilieva: [-1, -1],
  david: [-1, -1],
  felix: [0, -1.5],
  gloria: [-1, -1],
  drew: [-1, -1],
  dancer: [1.5, 0],
  eduardo: [-1, -1],
  nico: [1, 1],
  kareemRoommate: [-1, -1],
  james: [-1, -1],
  bruno: [-1, -1],
  sebastian: [0, -1.5],
  aurelie: [-1, -1],
  obie: [-1, -1],
  marie: [-1, -1],
  chris: [-1, 0],
  marlowe: [-1, -1],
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
  straight = false,
) {
  // Seed each curve from its endpoints so it stays put when the graph rerenders.
  let seed = 0;
  for (const character of key) seed = (Math.imul(seed, 31) + character.charCodeAt(0)) >>> 0;
  const variation = (seed % 101) / 50 - 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const distance = Math.hypot(dx, dy);
  const bend = straight ? 0 : variation * Math.min(distance * 0.16, 26);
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
  const [groupFocus, setGroupFocus] = useState<GroupFocus | "">("");
  const [edgeTooltip, setEdgeTooltip] = useState<{ label: string; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const graph = useRef<SVGGElement>(null);
  const edgeTap = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const ripple = useRef<Animation[]>([]);
  const resetZoom = useRef<() => void>(() => {});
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
    resetZoom.current = () => surface.call(behavior.transform, zoomIdentity);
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

  function edgeLabelProps(label: string) {
    function showTooltip(event: React.MouseEvent<SVGGElement>) {
      const bounds = event.currentTarget.closest("section")?.getBoundingClientRect();
      if (bounds) {
        setEdgeTooltip({ label, x: event.clientX - bounds.left, y: event.clientY - bounds.top });
      }
    }

    function hoverTooltip(event: React.PointerEvent<SVGGElement>) {
      if (event.pointerType !== "touch") showTooltip(event);
    }

    return {
      "data-edge-label": label,
      onPointerDown: startEdgeTap,
      onPointerUp: (event: React.PointerEvent<SVGGElement>) => {
        if (finishEdgeTap(event)) showTooltip(event);
      },
      onPointerCancel: () => { edgeTap.current = null; },
      onPointerEnter: hoverTooltip,
      onPointerMove: hoverTooltip,
      onPointerLeave: (event: React.PointerEvent<SVGGElement>) => {
        if (event.pointerType !== "touch") setEdgeTooltip(null);
      },
      onClick: (event: React.MouseEvent<SVGGElement>) => {
        event.stopPropagation();
        showTooltip(event);
      },
    };
  }

  function activateNode(id: CharacterId) {
    setGroupFocus("");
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
  const showCounterparts = groupFocus === "counterparts";

  function matchesFocus(id: CharacterId) {
    return showCounterparts ? crossSideDottedNodes.has(id) : characterSides[id] === groupFocus;
  }

  function toggleGroupFocus(group: GroupFocus) {
    setActive("");
    setGroupFocus((current) => current === group ? "" : group);
  }

  return (
    <section className={styles.section} aria-label="Exit Party character graph">
      <div className={styles.toolbar}>
        <label>
          Character
          <select value={active} onChange={(event) => {
            setGroupFocus("");
            setActive(event.target.value as CharacterId | "");
          }}>
            <option value="">All characters</option>
            {alphabeticalCharacterIds.map((id) => <option key={id} value={id}>{characters[id][0]}</option>)}
          </select>
        </label>
        <div className={styles.buttons}>
          {(["A", "B"] as const).map((side) => (
            <button key={side} type="button" title={`Side ${side}`} aria-label={`Side ${side}`}
              data-side={side} aria-pressed={groupFocus === side} onClick={() => toggleGroupFocus(side)}>{side}</button>
          ))}
          <button type="button" title="Doppelgängers" aria-label="Doppelgängers" aria-pressed={showCounterparts}
            onClick={() => toggleGroupFocus("counterparts")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="8" cy="7" r="3" />
              <circle cx="16" cy="7" r="3" />
              <path d="M2 20v-2a6 6 0 0 1 12 0v2M22 20v-2a6 6 0 0 0-6-6" />
            </svg>
          </button>
          <button type="button" title="Reset" aria-label="Reset" onClick={() => {
            resetZoom.current();
            setGroupFocus("");
            setActive("");
          }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7" />
            </svg>
          </button>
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
              const highlighted = groupFocus
                ? !showCounterparts && matchesFocus(to) && sharedSources.every(matchesFocus)
                : !active || relatedBranches.includes(to);
              return (
                <g key={to} opacity={highlighted ? 1 : 0.18}
                  {...edgeLabelProps(sharedLabels[to])}>
                  <path d={path} className={styles.edgeHoverTarget} />
                  <path d={path} className={styles.edge} markerEnd={`url(#${arrow})`} />
                </g>
              );
            })}
            {connections.map(([from, to, label, both, dotted = isCounterpart(label)]) => {
              const [, x1, y1] = characters[from];
              const [, x2, y2] = characters[to];
              const sharedSpine = from === sharedSources[0] && to === sharedSources[1];
              const path = connectionPath(
                `${from}-${to}`, x1, y1, x2, y2, nodeRadius(from) + 2, nodeRadius(to) + 2, sharedSpine,
              );
              const highlighted = groupFocus ? matchesFocus(from) && matchesFocus(to) && (!showCounterparts || dotted)
                : !active || active === from || active === to ||
                  (sharedSpine && relatedBranches.length > 0);
              return (
                <g key={`${from}-${to}`} opacity={highlighted ? 1 : 0.18}
                  {...(label && edgeLabelProps(label))}>
                  {label && <path d={path} className={styles.edgeHoverTarget} />}
                  <path d={path} className={dotted ? `${styles.edge} ${styles.counterpartsEdge}` : styles.edge}
                    markerStart={both && !dotted ? `url(#${arrow})` : undefined}
                    markerEnd={dotted ? undefined : `url(#${arrow})`} />
                  {dotted && (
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
              const labelAbove = id === "antonCousin" || id === "dancer";
              const labelY = labelAbove ? -radius - 10 : radius + 18;
              const [badgeX, badgeY] = badgeDirections[id] ?? [1, -1];
              const counterpart = crossSideDottedNodes.has(id);
              const highlighted = groupFocus ? matchesFocus(id) : !active || visible.has(id);
              const activate = () => activateNode(id);
              return (
                <g key={id} data-character={id} data-gender={characterGenders[id]}
                  data-cross-side-dotted={counterpart || undefined}
                  className={styles.character} transform={`translate(${x},${y})`}
                  opacity={highlighted ? 1 : 0.35}
                  role="button" tabIndex={0} aria-label={side ? `${name}, ${side}-side` : name}
                  aria-pressed={groupFocus ? highlighted : active === id}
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
                        transform={`translate(${badgeX * (radius + 5)},${badgeY * (radius + 5)})`} aria-hidden="true">
                        <rect x={-13} y={-13} width={26} height={26} rx={5} />
                        <text y={6}>{side}</text>
                      </g>
                    )}
                    <text x={labelX} y={labelY}>{name}</text>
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
            <li key={to}>{sharedName} → {characters[to][0]} ({sharedLabels[to]})</li>
          ))}</ul>}
        </> : <p>{showCounterparts ? "Showing counterparts across A-Side and B-Side."
          : groupFocus ? `Showing ${groupFocus}-Side characters.` : "Select a character to see their connections."}</p>}
      </div>
    </section>
  );
}
