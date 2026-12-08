import React from 'react';
import { BranchAnalysis, CircuitModel } from '../solver/types';

interface CircuitSchematicProps {
  circuit: CircuitModel;
  voltages?: number[];
  branches?: BranchAnalysis[];
  selectedNode: number | null;
  onSelectNode?: (nodeIdx: number | null) => void;
  showSolvedValues?: boolean;
}

/**
 * Generates an SVG zigzag resistor path along the segment from (x1,y1) to (x2,y2).
 */
function buildResistorPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  zigzagLen = 44,
  amplitude = 6.5,
  peaks = 6
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return `M ${x1} ${y1}`;

  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;

  const actualZig = Math.min(zigzagLen, dist * 0.58);
  const lead = (dist - actualZig) / 2;
  const startX = x1 + ux * lead;
  const startY = y1 + uy * lead;
  const endX = x2 - ux * lead;
  const endY = y2 - uy * lead;

  const pts: string[] = [`M ${x1.toFixed(1)} ${y1.toFixed(1)}`, `L ${startX.toFixed(1)} ${startY.toFixed(1)}`];
  const step = actualZig / (peaks * 2);

  for (let i = 1; i <= peaks * 2 - 1; i++) {
    const along = lead + i * step;
    const sign = i % 2 === 1 ? 1 : -1;
    const offset = i === 1 || i === peaks * 2 - 1 ? amplitude * 0.85 : amplitude;
    const cx = x1 + ux * along + px * (sign * offset);
    const cy = y1 + uy * along + py * (sign * offset);
    pts.push(`L ${cx.toFixed(1)} ${cy.toFixed(1)}`);
  }

  pts.push(`L ${endX.toFixed(1)} ${endY.toFixed(1)}`, `L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
  return pts.join(' ');
}

function fmtNum(val: number, decimals = 2): string {
  const clean = Math.abs(val) < 1e-9 ? 0 : val;
  return Number(clean.toFixed(decimals)).toString();
}

export const CircuitSchematic: React.FC<CircuitSchematicProps> = ({
  circuit,
  voltages,
  branches,
  selectedNode,
  onSelectNode,
  showSolvedValues = false,
}) => {
  const n = circuit.nodeCount;
  const width = 760;
  const height = 340;
  const nodeY = 128;
  const groundY = 278;

  const marginX = n <= 2 ? 190 : n === 3 ? 130 : n === 4 ? 95 : 78;
  const usableWidth = width - marginX * 2;
  const nodePositions: Record<number, { x: number; y: number }> = {};
  for (let i = 1; i <= n; i++) {
    const x = n === 1 ? width / 2 : marginX + ((i - 1) / (n - 1)) * usableWidth;
    nodePositions[i] = { x, y: nodeY };
  }

  type ShuntItem =
    | { kind: 'resistor'; id: string; label: string; value: number; from: number; to: number }
    | { kind: 'source'; id: string; label: string; value: number; from: number; to: number }
    | {
        kind: 'vccs';
        id: string;
        label: string;
        gm: number;
        ctrlPos: number;
        ctrlNeg: number;
        from: number;
        to: number;
      };

  const shuntsByNode: Record<number, ShuntItem[]> = {};
  for (let i = 1; i <= n; i++) shuntsByNode[i] = [];

  const adjacentResistors: { r: (typeof circuit.resistors)[number]; pairKey: string; idxInPair: number; countInPair: number }[] = [];
  const bridgeResistors: { r: (typeof circuit.resistors)[number]; lane: number }[] = [];
  const interNodeSources: { s: (typeof circuit.currentSources)[number]; lane: number }[] = [];

  const adjMap = new Map<string, (typeof circuit.resistors)[number][]>();
  let bridgeLaneCounter = 0;

  for (const r of circuit.resistors) {
    if (r.from === 0 || r.to === 0) {
      const node = r.from === 0 ? r.to : r.from;
      if (node >= 1 && node <= n) {
        shuntsByNode[node].push({
          kind: 'resistor',
          id: r.id,
          label: r.label,
          value: r.resistance,
          from: r.from,
          to: r.to,
        });
      }
    } else if (Math.abs(r.from - r.to) === 1) {
      const a = Math.min(r.from, r.to);
      const b = Math.max(r.from, r.to);
      const key = `${a}-${b}`;
      const list = adjMap.get(key) ?? [];
      list.push(r);
      adjMap.set(key, list);
    } else if (r.from >= 1 && r.to >= 1 && r.from <= n && r.to <= n) {
      bridgeResistors.push({ r, lane: bridgeLaneCounter++ });
    }
  }

  for (const [key, list] of adjMap.entries()) {
    list.forEach((r, idx) => {
      adjacentResistors.push({ r, pairKey: key, idxInPair: idx, countInPair: list.length });
    });
  }

  let interSourceLane = bridgeLaneCounter;
  for (const s of circuit.currentSources) {
    if (s.from === 0 || s.to === 0) {
      const node = s.from === 0 ? s.to : s.from;
      if (node >= 1 && node <= n) {
        shuntsByNode[node].push({
          kind: 'source',
          id: s.id,
          label: s.label,
          value: s.current,
          from: s.from,
          to: s.to,
        });
      }
    } else if (s.from >= 1 && s.to >= 1 && s.from <= n && s.to <= n) {
      interNodeSources.push({ s, lane: interSourceLane++ });
    }
  }

  for (const d of circuit.dependentSources) {
    if (d.from === 0 || d.to === 0) {
      const node = d.from === 0 ? d.to : d.from;
      if (node >= 1 && node <= n) {
        shuntsByNode[node].push({
          kind: 'vccs',
          id: d.id,
          label: d.label,
          gm: d.gm,
          ctrlPos: d.ctrlPos,
          ctrlNeg: d.ctrlNeg,
          from: d.from,
          to: d.to,
        });
      }
    }
  }

  const branchById = new Map<string, BranchAnalysis>();
  if (branches) {
    for (const b of branches) branchById.set(b.id, b);
  }

  const isIncident = (a: number, b: number) =>
    selectedNode !== null && (a === selectedNode || b === selectedNode);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto min-w-[540px] select-none"
        role="img"
        aria-label={`Circuit schematic for ${circuit.name} with ${n} unknown nodes and reference ground`}
        data-testid="circuit-schematic-svg"
      >
        <defs>
          <pattern id="eng-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#F1F5F9" strokeWidth="1" />
          </pattern>
          <marker
            id="arrow-blue"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1D4ED8" />
          </marker>
          <marker
            id="arrow-amber"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#B45309" />
          </marker>
          <marker
            id="arrow-teal"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0F766E" />
          </marker>
        </defs>

        <rect x="0" y="0" width={width} height={height} fill="url(#eng-grid)" rx="6" />

        <line
          x1={Math.max(48, marginX - 58)}
          y1={groundY}
          x2={Math.min(width - 48, width - marginX + 58)}
          y2={groundY}
          stroke="#334155"
          strokeWidth="2.2"
        />
        <g transform={`translate(${width / 2}, ${groundY})`}>
          <line x1="0" y1="0" x2="0" y2="14" stroke="#334155" strokeWidth="2" />
          <line x1="-14" y1="14" x2="14" y2="14" stroke="#334155" strokeWidth="2" />
          <line x1="-9" y1="19" x2="9" y2="19" stroke="#334155" strokeWidth="1.8" />
          <line x1="-4" y1="24" x2="4" y2="24" stroke="#334155" strokeWidth="1.6" />
          <text
            x="0"
            y="40"
            textAnchor="middle"
            className="fill-slate-600 text-[11px] font-mono font-medium"
          >
            Reference Ground (GND = 0.000 V)
          </text>
        </g>

        {bridgeResistors.map(({ r, lane }) => {
          const p1 = nodePositions[r.from];
          const p2 = nodePositions[r.to];
          if (!p1 || !p2) return null;
          const leftX = Math.min(p1.x, p2.x);
          const rightX = Math.max(p1.x, p2.x);
          const bridgeY = 46 - lane * 26;
          const active = isIncident(r.from, r.to);
          const stroke = active ? '#1D4ED8' : '#334155';
          const bInfo = branchById.get(r.id);

          return (
            <g key={r.id}>
              <polyline
                points={`${leftX},${nodeY} ${leftX},${bridgeY} ${leftX + 36},${bridgeY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={active ? 2.2 : 1.7}
              />
              <polyline
                points={`${rightX - 36},${bridgeY} ${rightX},${bridgeY} ${rightX},${nodeY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={active ? 2.2 : 1.7}
              />
              <path
                d={buildResistorPath(leftX + 36, bridgeY, rightX - 36, bridgeY, 52, 6, 6)}
                fill="none"
                stroke={stroke}
                strokeWidth={active ? 2.2 : 1.7}
                strokeLinejoin="round"
              />
              <text
                x={(leftX + rightX) / 2}
                y={bridgeY - 11}
                textAnchor="middle"
                className="fill-slate-900 text-[11px] font-mono font-semibold"
              >
                {r.label} = {fmtNum(r.resistance, 2)} Ω
              </text>
              {showSolvedValues && bInfo && (
                <text
                  x={(leftX + rightX) / 2}
                  y={bridgeY + 18}
                  textAnchor="middle"
                  className="fill-teal-700 text-[10px] font-mono font-medium"
                >
                  {Math.abs(bInfo.current).toFixed(2)} A ({bInfo.flowDirection})
                </text>
              )}
            </g>
          );
        })}

        {interNodeSources.map(({ s, lane }) => {
          const p1 = nodePositions[s.from];
          const p2 = nodePositions[s.to];
          if (!p1 || !p2) return null;
          const leftX = Math.min(p1.x, p2.x);
          const rightX = Math.max(p1.x, p2.x);
          const midX = (leftX + rightX) / 2;
          const bridgeY = 48 - lane * 28;
          const pointingRight = p2.x > p1.x;
          const active = isIncident(s.from, s.to);
          const stroke = active ? '#1D4ED8' : '#B45309';

          return (
            <g key={s.id}>
              <polyline
                points={`${p1.x},${nodeY} ${p1.x},${bridgeY} ${midX - 15},${bridgeY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={active ? 2.2 : 1.7}
              />
              <polyline
                points={`${midX + 15},${bridgeY} ${p2.x},${bridgeY} ${p2.x},${nodeY}`}
                fill="none"
                stroke={stroke}
                strokeWidth={active ? 2.2 : 1.7}
              />
              <circle cx={midX} cy={bridgeY} r="14" fill="#FFFBEB" stroke={stroke} strokeWidth="1.8" />
              <line
                x1={pointingRight ? midX - 7 : midX + 7}
                y1={bridgeY}
                x2={pointingRight ? midX + 7 : midX - 7}
                y2={bridgeY}
                stroke={stroke}
                strokeWidth="1.8"
                markerEnd="url(#arrow-amber)"
              />
              <text
                x={midX}
                y={bridgeY - 19}
                textAnchor="middle"
                className="fill-amber-800 text-[11px] font-mono font-semibold"
              >
                {s.label} = {fmtNum(s.current, 2)} A
              </text>
            </g>
          );
        })}

        {adjacentResistors.map(({ r, idxInPair, countInPair }) => {
          const p1 = nodePositions[r.from];
          const p2 = nodePositions[r.to];
          if (!p1 || !p2) return null;
          const leftX = Math.min(p1.x, p2.x);
          const rightX = Math.max(p1.x, p2.x);
          const yOffset = countInPair === 1 ? 0 : (idxInPair - (countInPair - 1) / 2) * 32;
          const yLine = nodeY + yOffset;
          const active = isIncident(r.from, r.to);
          const stroke = active ? '#1D4ED8' : '#334155';
          const midX = (leftX + rightX) / 2;
          const bInfo = branchById.get(r.id);

          return (
            <g key={r.id}>
              {yOffset !== 0 && (
                <>
                  <line x1={leftX} y1={nodeY} x2={leftX} y2={yLine} stroke={stroke} strokeWidth="1.6" />
                  <line x1={rightX} y1={nodeY} x2={rightX} y2={yLine} stroke={stroke} strokeWidth="1.6" />
                </>
              )}
              <path
                d={buildResistorPath(leftX + 10, yLine, rightX - 10, yLine, 48, 6.5, 6)}
                fill="none"
                stroke={stroke}
                strokeWidth={active ? 2.3 : 1.75}
                strokeLinejoin="round"
              />
              <text
                x={midX}
                y={yLine - 13}
                textAnchor="middle"
                className="fill-slate-900 text-[11px] font-mono font-semibold"
              >
                {r.label} = {fmtNum(r.resistance, 2)} Ω
              </text>
              {showSolvedValues && bInfo ? (
                <text
                  x={midX}
                  y={yLine + 20}
                  textAnchor="middle"
                  className="fill-teal-700 text-[10px] font-mono font-medium"
                >
                  {Math.abs(bInfo.current).toFixed(2)} A ({bInfo.flowDirection})
                </text>
              ) : (
                <text
                  x={midX}
                  y={yLine + 19}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  G = {(1 / r.resistance).toFixed(3)} S
                </text>
              )}
            </g>
          );
        })}

        {Array.from({ length: n }, (_, idx) => {
          const nodeIdx = idx + 1;
          const pos = nodePositions[nodeIdx];
          const items = shuntsByNode[nodeIdx] ?? [];
          const count = items.length;
          const spacing = n >= 4 ? 54 : 68;

          return items.map((item, sIdx) => {
            const dx = count === 1 ? 0 : (sIdx - (count - 1) / 2) * spacing;
            const branchX = pos.x + dx;
            const midY = (nodeY + groundY) / 2;
            const active = selectedNode === nodeIdx;

            if (item.kind === 'resistor') {
              const stroke = active ? '#1D4ED8' : '#334155';
              const bInfo = branchById.get(item.id);
              const labelSide = dx < 0 ? -13 : 13;
              const anchor = dx < 0 ? 'end' : 'start';

              return (
                <g key={item.id}>
                  {dx !== 0 && (
                    <line
                      x1={pos.x}
                      y1={nodeY}
                      x2={branchX}
                      y2={nodeY}
                      stroke={stroke}
                      strokeWidth="1.6"
                    />
                  )}
                  <path
                    d={buildResistorPath(branchX, nodeY, branchX, groundY, 48, 6.5, 6)}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={active ? 2.2 : 1.75}
                    strokeLinejoin="round"
                  />
                  <circle cx={branchX} cy={groundY} r="2.5" fill="#334155" />
                  <text
                    x={branchX + labelSide}
                    y={midY - 4}
                    textAnchor={anchor}
                    className="fill-slate-900 text-[11px] font-mono font-semibold"
                  >
                    {item.label}
                  </text>
                  <text
                    x={branchX + labelSide}
                    y={midY + 9}
                    textAnchor={anchor}
                    className="fill-slate-600 text-[10px] font-mono"
                  >
                    {fmtNum(item.value, 2)} Ω
                  </text>
                  {showSolvedValues && bInfo && (
                    <text
                      x={branchX + labelSide}
                      y={midY + 22}
                      textAnchor={anchor}
                      className="fill-teal-700 text-[10px] font-mono font-medium"
                    >
                      {Math.abs(bInfo.current).toFixed(2)} A {bInfo.current >= 0 ? '↓' : '↑'}
                    </text>
                  )}
                </g>
              );
            }

            if (item.kind === 'source') {
              const pointingUp = item.to === nodeIdx;
              const stroke = active ? '#1D4ED8' : '#B45309';
              const labelSide = dx <= 0 ? -20 : 20;
              const anchor = dx <= 0 ? 'end' : 'start';

              return (
                <g key={item.id}>
                  {dx !== 0 && (
                    <line
                      x1={pos.x}
                      y1={nodeY}
                      x2={branchX}
                      y2={nodeY}
                      stroke={stroke}
                      strokeWidth="1.6"
                    />
                  )}
                  <line x1={branchX} y1={nodeY} x2={branchX} y2={midY - 16} stroke={stroke} strokeWidth="1.75" />
                  <line x1={branchX} y1={midY + 16} x2={branchX} y2={groundY} stroke={stroke} strokeWidth="1.75" />
                  <circle cx={branchX} cy={midY} r="15" fill="#FFFBEB" stroke={stroke} strokeWidth="1.8" />
                  <line
                    x1={branchX}
                    y1={pointingUp ? midY + 8 : midY - 8}
                    x2={branchX}
                    y2={pointingUp ? midY - 8 : midY + 8}
                    stroke={stroke}
                    strokeWidth="1.8"
                    markerEnd={active ? 'url(#arrow-blue)' : 'url(#arrow-amber)'}
                  />
                  <circle cx={branchX} cy={groundY} r="2.5" fill="#334155" />
                  <text
                    x={branchX + labelSide}
                    y={midY - 3}
                    textAnchor={anchor}
                    className="fill-amber-800 text-[11px] font-mono font-semibold"
                  >
                    {item.label}
                  </text>
                  <text
                    x={branchX + labelSide}
                    y={midY + 10}
                    textAnchor={anchor}
                    className="fill-amber-700 text-[10px] font-mono"
                  >
                    {fmtNum(item.value, 2)} A {pointingUp ? '↑' : '↓'}
                  </text>
                </g>
              );
            }

            const pointingUp = item.to === nodeIdx;
            const stroke = active ? '#1D4ED8' : '#0F766E';
            const labelSide = dx <= 0 ? -22 : 22;
            const anchor = dx <= 0 ? 'end' : 'start';

            return (
              <g key={item.id}>
                {dx !== 0 && (
                  <line x1={pos.x} y1={nodeY} x2={branchX} y2={nodeY} stroke={stroke} strokeWidth="1.6" />
                )}
                <line x1={branchX} y1={nodeY} x2={branchX} y2={midY - 18} stroke={stroke} strokeWidth="1.75" />
                <line x1={branchX} y1={midY + 18} x2={branchX} y2={groundY} stroke={stroke} strokeWidth="1.75" />
                <polygon
                  points={`${branchX},${midY - 17} ${branchX + 16},${midY} ${branchX},${midY + 17} ${branchX - 16},${midY}`}
                  fill="#F0FDFA"
                  stroke={stroke}
                  strokeWidth="1.8"
                />
                <line
                  x1={branchX}
                  y1={pointingUp ? midY + 8 : midY - 8}
                  x2={branchX}
                  y2={pointingUp ? midY - 8 : midY + 8}
                  stroke={stroke}
                  strokeWidth="1.8"
                  markerEnd="url(#arrow-teal)"
                />
                <circle cx={branchX} cy={groundY} r="2.5" fill="#334155" />
                <text
                  x={branchX + labelSide}
                  y={midY - 4}
                  textAnchor={anchor}
                  className="fill-teal-800 text-[11px] font-mono font-semibold"
                >
                  {item.label}
                </text>
                <text
                  x={branchX + labelSide}
                  y={midY + 9}
                  textAnchor={anchor}
                  className="fill-teal-700 text-[10px] font-mono"
                >
                  {fmtNum(item.gm, 2)}·(V{item.ctrlPos}-V{item.ctrlNeg})
                </text>
              </g>
            );
          });
        })}

        {Array.from({ length: n }, (_, idx) => {
          const nodeIdx = idx + 1;
          const pos = nodePositions[nodeIdx];
          const isSelected = selectedNode === nodeIdx;
          const solvedV = voltages?.[idx];

          return (
            <g
              key={`node-${nodeIdx}`}
              onClick={() => onSelectNode?.(isSelected ? null : nodeIdx)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Select Node V${nodeIdx}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectNode?.(isSelected ? null : nodeIdx);
                }
              }}
            >
              {isSelected && (
                <circle cx={pos.x} cy={pos.y} r="15" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.5" />
              )}
              <circle
                cx={pos.x}
                cy={pos.y}
                r="8"
                fill={isSelected ? '#1D4ED8' : '#FFFFFF'}
                stroke={isSelected ? '#1D4ED8' : '#0F172A'}
                strokeWidth="2.4"
              />
              <rect
                x={pos.x - 15}
                y={pos.y - 33}
                width="30"
                height="16"
                rx="3"
                fill="#FFFFFF"
                fillOpacity="0.94"
              />
              <text
                x={pos.x}
                y={pos.y - 21}
                textAnchor="middle"
                className={`text-[13px] font-mono font-semibold ${
                  isSelected ? 'fill-blue-700' : 'fill-slate-900'
                }`}
              >
                V{nodeIdx}
              </text>
              {showSolvedValues && solvedV !== undefined && Number.isFinite(solvedV) && (
                <g transform={`translate(${pos.x}, ${pos.y - 48})`}>
                  <rect
                    x="-40"
                    y="-12"
                    width="80"
                    height="20"
                    rx="4"
                    fill="#EFF6FF"
                    stroke="#BFDBFE"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y="2"
                    textAnchor="middle"
                    className="fill-blue-800 text-[11px] font-mono font-semibold"
                  >
                    {solvedV.toFixed(3)} V
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
