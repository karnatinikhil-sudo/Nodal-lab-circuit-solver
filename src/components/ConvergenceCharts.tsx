import React from 'react';
import { GaussSeidelIteration } from '../solver/types';

interface ConvergenceChartsProps {
  iterations: GaussSeidelIteration[];
  nodeCount: number;
  selectedIteration: number;
  onSelectIteration: (iter: number) => void;
  tolerance: number;
  exactVoltages?: number[];
}

const NODE_COLORS = ['#1D4ED8', '#0F766E', '#B45309', '#7C3AED', '#BE123C', '#0369A1'];

export const ConvergenceCharts: React.FC<ConvergenceChartsProps> = ({
  iterations,
  nodeCount,
  selectedIteration,
  onSelectIteration,
  tolerance,
  exactVoltages,
}) => {
  if (iterations.length <= 1) {
    return (
      <div className="border border-slate-200 bg-white rounded-lg p-6 text-sm text-slate-500">
        No iteration history available to chart. Check circuit validity in Module 1.
      </div>
    );
  }

  const maxIter = iterations[iterations.length - 1].iteration;
  const chartW = 460;
  const chartH = 228;
  const pad = { top: 20, right: 20, bottom: 36, left: 52 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  // --- Chart 1: Voltage Trajectories ---
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const row of iterations) {
    for (const v of row.voltages) {
      if (Number.isFinite(v)) {
        if (v < vMin) vMin = v;
        if (v > vMax) vMax = v;
      }
    }
  }
  if (!Number.isFinite(vMin) || !Number.isFinite(vMax)) {
    vMin = 0;
    vMax = 10;
  }
  if (Math.abs(vMax - vMin) < 1e-6) {
    vMin -= 1;
    vMax += 1;
  } else {
    const margin = (vMax - vMin) * 0.1;
    vMin -= margin;
    vMax += margin;
  }

  const xScale = (iter: number) =>
    pad.left + (maxIter === 0 ? 0 : (iter / maxIter) * plotW);
  const yScaleV = (v: number) =>
    pad.top + plotH - ((v - vMin) / (vMax - vMin)) * plotH;

  // --- Chart 2: Log10 Error & KCL Residual Decay ---
  const errorPoints = iterations.slice(1).map((row) => ({
    iter: row.iteration,
    absErrLog: Math.log10(Math.max(row.maxAbsError, 1e-14)),
    kclResLog: Math.log10(Math.max(row.maxKclResidual, 1e-14)),
  }));

  const tolLog = Math.log10(Math.max(tolerance, 1e-14));
  let logMin = Math.min(tolLog - 1, ...errorPoints.map((p) => Math.min(p.absErrLog, p.kclResLog)));
  let logMax = Math.max(tolLog + 1, ...errorPoints.map((p) => Math.max(p.absErrLog, p.kclResLog)));
  logMin = Math.floor(logMin);
  logMax = Math.ceil(logMax);
  if (logMax <= logMin) logMax = logMin + 2;

  const yScaleLog = (lv: number) =>
    pad.top + plotH - ((lv - logMin) / (logMax - logMin)) * plotH;

  const activeRow =
    iterations.find((r) => r.iteration === selectedIteration) ?? iterations[iterations.length - 1];

  const yTicksV = [0, 0.25, 0.5, 0.75, 1].map((t) => vMin + t * (vMax - vMin));
  const logTickStep = Math.max(1, Math.ceil((logMax - logMin) / 5));
  const yTicksLog: number[] = [];
  for (let lv = logMin; lv <= logMax; lv += logTickStep) {
    yTicksLog.push(lv);
  }

  const xTickCount = Math.min(5, maxIter);
  const xTicks: number[] = [];
  for (let i = 0; i <= xTickCount; i++) {
    const val = Math.round((i / Math.max(1, xTickCount)) * maxIter);
    if (!xTicks.includes(val)) xTicks.push(val);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Chart 1: Node Voltages vs Iteration */}
      <div className="border border-slate-200 bg-white rounded-lg p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Node Voltage Convergence
            </h4>
            <p className="text-xs text-slate-500">
              Iterative voltage trajectory V(k) · dashed lines show Gauss-Jordan exact values
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            {Array.from({ length: nodeCount }, (_, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 text-slate-700">
                <span
                  className="inline-block w-3 h-0.5"
                  style={{ backgroundColor: NODE_COLORS[i % NODE_COLORS.length] }}
                />
                V{i + 1}
              </span>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="w-full h-auto"
          role="img"
          aria-label="Node voltage trajectory chart across Gauss-Seidel iterations"
        >
          {/* Horizontal gridlines */}
          {yTicksV.map((tick, idx) => {
            const y = yScaleV(tick);
            return (
              <g key={idx}>
                <line x1={pad.left} y1={y} x2={chartW - pad.right} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={chartH - pad.bottom} stroke="#94A3B8" strokeWidth="1" />
          <line x1={pad.left} y1={chartH - pad.bottom} x2={chartW - pad.right} y2={chartH - pad.bottom} stroke="#94A3B8" strokeWidth="1" />

          {/* Exact reference asymptotes */}
          {exactVoltages?.map((ev, i) => {
            if (!Number.isFinite(ev)) return null;
            const y = yScaleV(ev);
            return (
              <line
                key={`ref-${i}`}
                x1={pad.left}
                y1={y}
                x2={chartW - pad.right}
                y2={y}
                stroke={NODE_COLORS[i % NODE_COLORS.length]}
                strokeOpacity="0.3"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            );
          })}

          {/* Selected iteration vertical cursor */}
          <line
            x1={xScale(activeRow.iteration)}
            y1={pad.top}
            x2={xScale(activeRow.iteration)}
            y2={chartH - pad.bottom}
            stroke="#1D4ED8"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />

          {/* Voltage curves */}
          {Array.from({ length: nodeCount }, (_, nodeIdx) => {
            const color = NODE_COLORS[nodeIdx % NODE_COLORS.length];
            const pathD = iterations
              .map((row, idx) => {
                const x = xScale(row.iteration);
                const y = yScaleV(row.voltages[nodeIdx] ?? 0);
                return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
              })
              .join(' ');
            const activeY = yScaleV(activeRow.voltages[nodeIdx] ?? 0);

            return (
              <g key={nodeIdx}>
                <path d={pathD} fill="none" stroke={color} strokeWidth="2" />
                <circle
                  cx={xScale(activeRow.iteration)}
                  cy={activeY}
                  r="4"
                  fill="#FFFFFF"
                  stroke={color}
                  strokeWidth="2"
                />
              </g>
            );
          })}

          {/* Clickable hit strips per iteration */}
          {iterations.map((row) => (
            <rect
              key={`hit-${row.iteration}`}
              x={xScale(row.iteration) - Math.max(4, plotW / Math.max(1, maxIter * 2))}
              y={pad.top}
              width={Math.max(8, plotW / Math.max(1, maxIter))}
              height={plotH}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelectIteration(row.iteration)}
            />
          ))}

          {/* X-axis labels */}
          {xTicks.map((t) => (
            <text
              key={`xt-${t}`}
              x={xScale(t)}
              y={chartH - pad.bottom + 15}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              k={t}
            </text>
          ))}
          <text
            x={pad.left + plotW / 2}
            y={chartH - 4}
            textAnchor="middle"
            className="fill-slate-500 text-[10px]"
          >
            Iteration Index (k) — Click chart to inspect iteration
          </text>
          <text
            x={14}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
            className="fill-slate-500 text-[10px]"
          >
            Voltage (V)
          </text>
        </svg>
      </div>

      {/* Chart 2: Log10 Convergence Error Curve */}
      <div className="border border-slate-200 bg-white rounded-lg p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Log-Scale Error &amp; KCL Residual Decay
            </h4>
            <p className="text-xs text-slate-500">
              Step error max |ΔV| and KCL residual ||GV − I||∞ vs tolerance ε
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-blue-700" />
              |ΔV|
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 border-t-2 border-dashed border-teal-700" />
              KCL Res
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="w-full h-auto"
          role="img"
          aria-label="Logarithmic convergence error and KCL residual chart"
        >
          {yTicksLog.map((lv) => {
            const y = yScaleLog(lv);
            return (
              <g key={lv}>
                <line x1={pad.left} y1={y} x2={chartW - pad.right} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                <text
                  x={pad.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono tabular-nums"
                >
                  1e{lv}
                </text>
              </g>
            );
          })}

          <line x1={pad.left} y1={pad.top} x2={pad.left} y2={chartH - pad.bottom} stroke="#94A3B8" strokeWidth="1" />
          <line x1={pad.left} y1={chartH - pad.bottom} x2={chartW - pad.right} y2={chartH - pad.bottom} stroke="#94A3B8" strokeWidth="1" />

          {/* Tolerance threshold line */}
          <line
            x1={pad.left}
            y1={yScaleLog(tolLog)}
            x2={chartW - pad.right}
            y2={yScaleLog(tolLog)}
            stroke="#BE123C"
            strokeWidth="1.3"
            strokeDasharray="5 4"
          />
          <text
            x={chartW - pad.right - 4}
            y={yScaleLog(tolLog) - 5}
            textAnchor="end"
            className="fill-rose-700 text-[10px] font-mono font-medium"
          >
            ε = {tolerance.toExponential(0)}
          </text>

          {/* Active cursor */}
          {activeRow.iteration > 0 && (
            <line
              x1={xScale(activeRow.iteration)}
              y1={pad.top}
              x2={xScale(activeRow.iteration)}
              y2={chartH - pad.bottom}
              stroke="#1D4ED8"
              strokeWidth="1.2"
              strokeDasharray="3 3"
            />
          )}

          {/* Step Error Line */}
          {errorPoints.length > 0 && (
            <path
              d={errorPoints
                .map(
                  (pt, idx) =>
                    `${idx === 0 ? 'M' : 'L'} ${xScale(pt.iter).toFixed(1)} ${yScaleLog(pt.absErrLog).toFixed(1)}`
                )
                .join(' ')}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2"
            />
          )}

          {/* KCL Residual Line */}
          {errorPoints.length > 0 && (
            <path
              d={errorPoints
                .map(
                  (pt, idx) =>
                    `${idx === 0 ? 'M' : 'L'} ${xScale(pt.iter).toFixed(1)} ${yScaleLog(pt.kclResLog).toFixed(1)}`
                )
                .join(' ')}
              fill="none"
              stroke="#0F766E"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
          )}

          {/* Active dot */}
          {activeRow.iteration > 0 && Number.isFinite(activeRow.maxAbsError) && (
            <circle
              cx={xScale(activeRow.iteration)}
              cy={yScaleLog(Math.log10(Math.max(activeRow.maxAbsError, 1e-14)))}
              r="4"
              fill="#FFFFFF"
              stroke="#1D4ED8"
              strokeWidth="2"
            />
          )}

          {errorPoints.map((pt) => (
            <rect
              key={`ehit-${pt.iter}`}
              x={xScale(pt.iter) - Math.max(4, plotW / Math.max(1, maxIter * 2))}
              y={pad.top}
              width={Math.max(8, plotW / Math.max(1, maxIter))}
              height={plotH}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelectIteration(pt.iter)}
            />
          ))}

          {xTicks.map((t) => (
            <text
              key={`ext-${t}`}
              x={xScale(t)}
              y={chartH - pad.bottom + 15}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              k={t}
            </text>
          ))}
          <text
            x={pad.left + plotW / 2}
            y={chartH - 4}
            textAnchor="middle"
            className="fill-slate-500 text-[10px]"
          >
            Iteration Index (k)
          </text>
          <text
            x={14}
            y={pad.top + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
            className="fill-slate-500 text-[10px]"
          >
            Log₁₀ Error
          </text>
        </svg>
      </div>
    </div>
  );
};
