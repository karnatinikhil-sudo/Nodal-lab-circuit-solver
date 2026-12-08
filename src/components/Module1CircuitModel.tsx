import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { CIRCUIT_PRESETS } from '../solver/presets';
import { nodeName } from '../solver/nodalAnalysis';
import { CircuitModel, NodalSystem } from '../solver/types';
import { CircuitSchematic } from './CircuitSchematic';

interface Module1CircuitModelProps {
  circuit: CircuitModel;
  activePresetId: string;
  system: NodalSystem;
  onSelectPreset: (presetId: string) => void;
  onResetPreset: () => void;
  onChangeNodeCount: (count: number) => void;
  onUpdateResistor: (id: string, patch: { from?: number; to?: number; resistance?: number }) => void;
  onAddResistor: (from: number, to: number, resistance: number) => void;
  onDeleteResistor: (id: string) => void;
  onUpdateSource: (id: string, patch: { from?: number; to?: number; current?: number }) => void;
  onAddSource: (from: number, to: number, current: number) => void;
  onDeleteSource: (id: string) => void;
  onUpdateVccs: (id: string, gm: number) => void;
  onProceedToModule2: () => void;
}

type EquationDisplayMode = 'all' | 'kcl' | 'conductance' | 'gauss-seidel';

export const Module1CircuitModel: React.FC<Module1CircuitModelProps> = ({
  circuit,
  activePresetId,
  system,
  onSelectPreset,
  onResetPreset,
  onChangeNodeCount,
  onUpdateResistor,
  onAddResistor,
  onDeleteResistor,
  onUpdateSource,
  onAddSource,
  onDeleteSource,
  onUpdateVccs,
  onProceedToModule2,
}) => {
  const [selectedNode, setSelectedNode] = useState<number | null>(null);
  const [eqMode, setEqMode] = useState<EquationDisplayMode>('all');

  const [newRFrom, setNewRFrom] = useState(1);
  const [newRTo, setNewRTo] = useState(0);
  const [newRVal, setNewRVal] = useState('5');
  const [addRError, setAddRError] = useState<string | null>(null);

  const [newSFrom, setNewSFrom] = useState(0);
  const [newSTo, setNewSTo] = useState(1);
  const [newSVal, setNewSVal] = useState('1.5');
  const [addSError, setAddSError] = useState<string | null>(null);

  const nodeOptions = Array.from({ length: circuit.nodeCount + 1 }, (_, i) => i);

  const handleAddResistorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(newRVal);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setAddRError('Resistance must be a positive number (> 0 Ω).');
      return;
    }
    if (newRFrom === newRTo) {
      setAddRError('Select two distinct nodes for the resistor terminals.');
      return;
    }
    setAddRError(null);
    onAddResistor(newRFrom, newRTo, parsed);
  };

  const handleAddSourceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(newSVal);
    if (!Number.isFinite(parsed)) {
      setAddSError('Current must be a finite number in Amperes.');
      return;
    }
    if (newSFrom === newSTo) {
      setAddSError('Select two distinct nodes for the current source.');
      return;
    }
    setAddSError(null);
    onAddSource(newSFrom, newSTo, parsed);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-blue-700 tracking-wide mb-1">
            Module 1 · Circuit Formulation
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Circuit Model and Node Equations
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Configure a linear resistive network, apply Kirchhoff&apos;s Current Law (KCL) at every non-reference node, and inspect the resulting conductance matrix [G][V] = [I] and Gauss-Seidel update equations.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onResetPreset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Preset
          </button>
          <button
            type="button"
            onClick={onProceedToModule2}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Solve with Gauss-Seidel
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[370px_1fr] gap-6 items-start">
        <aside className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          <div className="p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-slate-900">Benchmark Circuits</h2>
              <div className="flex items-center gap-2">
                <label htmlFor="node-count-select" className="text-xs text-slate-500">
                  Nodes
                </label>
                <select
                  id="node-count-select"
                  value={circuit.nodeCount}
                  onChange={(e) => {
                    const nextCount = Number(e.target.value);
                    setSelectedNode(null);
                    setNewRFrom(1);
                    setNewRTo(0);
                    setNewSTo(1);
                    onChangeNodeCount(nextCount);
                  }}
                  className="text-xs font-mono bg-slate-50 border border-slate-300 rounded px-2 py-1 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {[2, 3, 4, 5].map((cnt) => (
                    <option key={cnt} value={cnt}>
                      {cnt} Nodes
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5" role="group" aria-label="Circuit presets">
              {CIRCUIT_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedNode(null);
                      onSelectPreset(preset.id);
                    }}
                    className={`text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{preset.name}</span>
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        {preset.nodeCount}N · {preset.resistors.length}R
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-500 mt-3 leading-relaxed">{circuit.description}</p>
          </div>

          <div className="p-5">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900">Resistors</h2>
              <span className="text-xs font-mono text-slate-500">
                {circuit.resistors.length} branches · Ohms (Ω)
              </span>
            </div>

            <div className="space-y-2.5">
              {circuit.resistors.map((r) => (
                <div
                  key={r.id}
                  className="grid grid-cols-[44px_1fr_76px_28px] items-center gap-2 text-xs"
                >
                  <span className="font-mono font-semibold text-slate-800">{r.label}</span>
                  <div className="flex items-center gap-1 min-w-0">
                    <select
                      aria-label={`Start node for ${r.label}`}
                      value={r.from}
                      onChange={(e) => onUpdateResistor(r.id, { from: Number(e.target.value) })}
                      className="w-full font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1 text-slate-800"
                    >
                      {nodeOptions.map((nIdx) => (
                        <option key={nIdx} value={nIdx}>
                          {nodeName(nIdx)}
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-400">–</span>
                    <select
                      aria-label={`End node for ${r.label}`}
                      value={r.to}
                      onChange={(e) => onUpdateResistor(r.id, { to: Number(e.target.value) })}
                      className="w-full font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1 text-slate-800"
                    >
                      {nodeOptions.map((nIdx) => (
                        <option key={nIdx} value={nIdx}>
                          {nodeName(nIdx)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      aria-label={`Resistance for ${r.label} in ohms`}
                      value={r.resistance}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateResistor(r.id, { resistance: val });
                      }}
                      className={`w-full font-mono tabular-nums text-right text-xs border rounded px-2 py-1 pr-5 focus:outline-none focus:ring-2 focus:ring-blue-600 ${
                        r.resistance <= 0 || !Number.isFinite(r.resistance)
                          ? 'border-rose-500 bg-rose-50 text-rose-900'
                          : 'border-slate-300 bg-white text-slate-900'
                      }`}
                    />
                    <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 pointer-events-none">
                      Ω
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteResistor(r.id)}
                    aria-label={`Delete resistor ${r.label}`}
                    className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddResistorSubmit} className="mt-4 pt-3 border-t border-slate-100">
              <div className="grid grid-cols-[1fr_1fr_72px_auto] gap-1.5 items-center">
                <select
                  aria-label="New resistor start node"
                  value={newRFrom}
                  onChange={(e) => setNewRFrom(Number(e.target.value))}
                  className="font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1.5 text-slate-800"
                >
                  {nodeOptions.map((nIdx) => (
                    <option key={nIdx} value={nIdx}>
                      {nodeName(nIdx)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="New resistor end node"
                  value={newRTo}
                  onChange={(e) => setNewRTo(Number(e.target.value))}
                  className="font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1.5 text-slate-800"
                >
                  {nodeOptions.map((nIdx) => (
                    <option key={nIdx} value={nIdx}>
                      {nodeName(nIdx)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.5"
                  aria-label="New resistor resistance in ohms"
                  value={newRVal}
                  onChange={(e) => setNewRVal(e.target.value)}
                  placeholder="Ω"
                  className="font-mono tabular-nums text-xs border border-slate-300 rounded px-2 py-1.5 text-slate-900"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add R
                </button>
              </div>
              {addRError && (
                <p role="alert" className="text-xs text-rose-700 mt-1.5">
                  {addRError}
                </p>
              )}
            </form>
          </div>

          <div className="p-5">
            <div className="flex items-baseline justify-between mb-3">
              <h2 className="text-sm font-semibold text-slate-900">Current Sources</h2>
              <span className="text-xs font-mono text-slate-500">
                {circuit.currentSources.length} sources · Amperes (A)
              </span>
            </div>

            <div className="space-y-2.5">
              {circuit.currentSources.map((s) => (
                <div
                  key={s.id}
                  className="grid grid-cols-[44px_1fr_76px_28px] items-center gap-2 text-xs"
                >
                  <span className="font-mono font-semibold text-amber-800">{s.label}</span>
                  <div className="flex items-center gap-1 min-w-0">
                    <select
                      aria-label={`From node for ${s.label}`}
                      value={s.from}
                      onChange={(e) => onUpdateSource(s.id, { from: Number(e.target.value) })}
                      className="w-full font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1 text-slate-800"
                    >
                      {nodeOptions.map((nIdx) => (
                        <option key={nIdx} value={nIdx}>
                          {nodeName(nIdx)}
                        </option>
                      ))}
                    </select>
                    <span className="text-slate-400">→</span>
                    <select
                      aria-label={`To node for ${s.label}`}
                      value={s.to}
                      onChange={(e) => onUpdateSource(s.id, { to: Number(e.target.value) })}
                      className="w-full font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1 text-slate-800"
                    >
                      {nodeOptions.map((nIdx) => (
                        <option key={nIdx} value={nIdx}>
                          {nodeName(nIdx)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.5"
                      aria-label={`Current for ${s.label} in amperes`}
                      value={s.current}
                      onChange={(e) => onUpdateSource(s.id, { current: Number(e.target.value) })}
                      className="w-full font-mono tabular-nums text-right text-xs border border-slate-300 bg-white rounded px-2 py-1 pr-5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400 pointer-events-none">
                      A
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSource(s.id)}
                    aria-label={`Delete current source ${s.label}`}
                    className="p-1 text-slate-400 hover:text-rose-700 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSourceSubmit} className="mt-4 pt-3 border-t border-slate-100">
              <div className="grid grid-cols-[1fr_1fr_72px_auto] gap-1.5 items-center">
                <select
                  aria-label="New current source from node"
                  value={newSFrom}
                  onChange={(e) => setNewSFrom(Number(e.target.value))}
                  className="font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1.5 text-slate-800"
                >
                  {nodeOptions.map((nIdx) => (
                    <option key={nIdx} value={nIdx}>
                      {nodeName(nIdx)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="New current source to node"
                  value={newSTo}
                  onChange={(e) => setNewSTo(Number(e.target.value))}
                  className="font-mono text-[11px] bg-slate-50 border border-slate-300 rounded px-1.5 py-1.5 text-slate-800"
                >
                  {nodeOptions.map((nIdx) => (
                    <option key={nIdx} value={nIdx}>
                      {nodeName(nIdx)}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.5"
                  aria-label="New source current in amperes"
                  value={newSVal}
                  onChange={(e) => setNewSVal(e.target.value)}
                  placeholder="A"
                  className="font-mono tabular-nums text-xs border border-slate-300 rounded px-2 py-1.5 text-slate-900"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add I
                </button>
              </div>
              {addSError && (
                <p role="alert" className="text-xs text-rose-700 mt-1.5">
                  {addSError}
                </p>
              )}
            </form>
          </div>

          {circuit.dependentSources.length > 0 && (
            <div className="p-5">
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Dependent Sources (VCCS)
                </h2>
                <span className="text-xs font-mono text-slate-500">Transconductance (S)</span>
              </div>
              <div className="space-y-3">
                {circuit.dependentSources.map((d) => (
                  <div key={d.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold text-teal-800">
                        {d.label}: {nodeName(d.from)} → {nodeName(d.to)}
                      </span>
                      <span className="font-mono text-slate-600">
                        I = {d.gm.toFixed(2)}·(V{d.ctrlPos} − V{d.ctrlNeg})
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min="-1.5"
                        max="2.5"
                        step="0.05"
                        aria-label={`Transconductance gain for ${d.label} in siemens`}
                        value={d.gm}
                        onChange={(e) => onUpdateVccs(d.id, Number(e.target.value))}
                        className="flex-1"
                      />
                      <span className="font-mono tabular-nums text-xs text-slate-900 w-16 text-right">
                        {d.gm.toFixed(2)} S
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        <div className="space-y-6 min-w-0">
          {system.validationErrors.length > 0 && (
            <div
              role="alert"
              className="border border-rose-300 bg-rose-50 rounded-lg p-4 flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-xs text-rose-900">
                <p className="font-semibold">Circuit Configuration Error</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {system.validationErrors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Network Topology Schematic
                </h2>
                <p className="text-xs text-slate-500">
                  {circuit.name} · {circuit.nodeCount} unknown nodes · Click any node to highlight its KCL row
                </p>
              </div>
              {selectedNode !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Clear Node V{selectedNode} Highlight
                </button>
              )}
            </div>

            <CircuitSchematic
              circuit={circuit}
              selectedNode={selectedNode}
              onSelectNode={setSelectedNode}
              showSolvedValues={false}
            />
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Nodal Conductance Matrix System: [G][V] = [I]
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Diagonal entries Gii sum connected conductances (S); off-diagonals Gij represent mutual branch coupling
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span>
                  Matrix:{' '}
                  <strong className="font-mono text-slate-900">
                    {system.nodeCount}×{system.nodeCount}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Symmetry:{' '}
                  <strong className="text-slate-900">
                    {system.isSymmetric ? 'Symmetric' : 'Asymmetric (Active)'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  {system.isStrictlyDiagonallyDominant ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                      <strong className="text-teal-800">Strictly Diagonally Dominant</strong>
                    </>
                  ) : system.isWeaklyDiagonallyDominant ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                      <strong className="text-blue-800">Weakly Diagonally Dominant</strong>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                      <strong className="text-amber-800">Not Diagonally Dominant</strong>
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto py-5">
              <div className="inline-flex items-center gap-4 min-w-max font-mono tabular-nums text-xs sm:text-sm">
                <div>
                  <div className="text-[11px] text-slate-500 text-center mb-1.5 font-sans">
                    Conductance Matrix [G] (S)
                  </div>
                  <div className="border-x-2 border-slate-800 rounded-sm px-2.5 py-2 bg-slate-50/60">
                    <table className="border-collapse" aria-label="Conductance matrix G">
                      <tbody>
                        {system.G.map((row, rIdx) => {
                          const rowHighlighted = selectedNode === rIdx + 1;
                          return (
                            <tr
                              key={rIdx}
                              className={rowHighlighted ? 'bg-blue-50/90' : ''}
                            >
                              {row.map((val, cIdx) => {
                                const isDiag = rIdx === cIdx;
                                return (
                                  <td
                                    key={cIdx}
                                    className={`px-2.5 py-1.5 text-right ${
                                      isDiag
                                        ? 'font-semibold text-blue-800'
                                        : Math.abs(val) < 1e-12
                                        ? 'text-slate-400'
                                        : 'text-slate-800'
                                    }`}
                                  >
                                    {(Math.abs(val) < 1e-12 ? 0 : val).toFixed(4)}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <span className="text-slate-400 font-sans text-base mt-5">×</span>

                <div>
                  <div className="text-[11px] text-slate-500 text-center mb-1.5 font-sans">
                    [V] (V)
                  </div>
                  <div className="border-x-2 border-slate-800 rounded-sm px-3 py-2 bg-slate-50/60">
                    {Array.from({ length: system.nodeCount }, (_, idx) => (
                      <div
                        key={idx}
                        className={`py-1.5 text-center font-semibold ${
                          selectedNode === idx + 1 ? 'text-blue-700' : 'text-slate-900'
                        }`}
                      >
                        V{idx + 1}
                      </div>
                    ))}
                  </div>
                </div>

                <span className="text-slate-400 font-sans text-base mt-5">=</span>

                <div>
                  <div className="text-[11px] text-slate-500 text-center mb-1.5 font-sans">
                    [I] (A)
                  </div>
                  <div className="border-x-2 border-slate-800 rounded-sm px-3 py-2 bg-amber-50/40">
                    {system.I.map((val, idx) => (
                      <div
                        key={idx}
                        className={`py-1.5 text-right font-semibold ${
                          selectedNode === idx + 1 ? 'text-blue-700' : 'text-amber-900'
                        }`}
                      >
                        {(Math.abs(val) < 1e-12 ? 0 : val).toFixed(4)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
                Diagonal Dominance Criterion per Row (|Gii| vs Σ|Gij|, j ≠ i)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {system.equations.map((eq) => {
                  const ratio =
                    eq.offDiagonalSum > 1e-12
                      ? eq.diagonalConductance / eq.offDiagonalSum
                      : Infinity;
                  const isRowActive = selectedNode === eq.nodeIndex;
                  return (
                    <button
                      key={eq.nodeIndex}
                      type="button"
                      aria-pressed={isRowActive}
                      onClick={() =>
                        setSelectedNode(isRowActive ? null : eq.nodeIndex)
                      }
                      className={`text-left p-3 rounded-md text-xs cursor-pointer transition-colors ${
                        isRowActive
                          ? 'bg-blue-50 ring-1 ring-blue-600'
                          : 'bg-slate-50 hover:bg-slate-100/80'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono mb-1">
                        <span className="font-semibold text-slate-900">Row V{eq.nodeIndex}</span>
                        <span
                          className={
                            eq.isStrictlyDominant
                              ? 'text-teal-700 font-medium'
                              : eq.isWeaklyDominant
                              ? 'text-blue-700 font-medium'
                              : 'text-amber-800 font-medium'
                          }
                        >
                          {eq.isStrictlyDominant
                            ? 'Strict'
                            : eq.isWeaklyDominant
                            ? 'Weak'
                            : 'Non-Dominant'}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-slate-600">
                        |{eq.diagonalConductance.toFixed(4)}|{' '}
                        {eq.isStrictlyDominant ? '>' : eq.isWeaklyDominant ? '≥' : '<'}{' '}
                        {eq.offDiagonalSum.toFixed(4)} S
                        {Number.isFinite(ratio) ? ` (${ratio.toFixed(2)}×)` : ' (Isolated)'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Derived Node Equations
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kirchhoff&apos;s Current Law translated into linear conductance rows and Gauss-Seidel recurrence formulas
                </p>
              </div>
              <div
                className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md"
                role="tablist"
                aria-label="Equation display format"
              >
                {(
                  [
                    { id: 'all', label: 'All Forms' },
                    { id: 'kcl', label: 'KCL Form' },
                    { id: 'conductance', label: 'Matrix Row' },
                    { id: 'gauss-seidel', label: 'GS Formula' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={eqMode === tab.id}
                    onClick={() => setEqMode(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      eqMode === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100 mt-2">
              {system.equations.map((eq) => {
                const isHighlighted = selectedNode === eq.nodeIndex;
                return (
                  <div
                    key={eq.nodeIndex}
                    className={`py-4 px-3 -mx-3 rounded-md transition-colors ${
                      isHighlighted ? 'bg-blue-50/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedNode(isHighlighted ? null : eq.nodeIndex)
                        }
                        className="text-xs font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
                      >
                        Node V{eq.nodeIndex}
                      </button>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        G{eq.nodeIndex}{eq.nodeIndex} = {eq.diagonalConductance.toFixed(4)} S · I{eq.nodeIndex} = {eq.rhsCurrent.toFixed(3)} A
                      </span>
                    </div>

                    <div className="space-y-2 font-mono text-xs overflow-x-auto">
                      {(eqMode === 'all' || eqMode === 'kcl') && (
                        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
                          <span className="text-[11px] font-sans font-medium text-slate-500 sm:w-28 shrink-0">
                            KCL Balance
                          </span>
                          <code className="text-slate-800 whitespace-nowrap">{eq.kclSymbolic}</code>
                        </div>
                      )}
                      {(eqMode === 'all' || eqMode === 'conductance') && (
                        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
                          <span className="text-[11px] font-sans font-medium text-slate-500 sm:w-28 shrink-0">
                            Linear Form
                          </span>
                          <code className="text-slate-900 font-medium whitespace-nowrap">
                            {eq.conductanceEquation}
                          </code>
                        </div>
                      )}
                      {(eqMode === 'all' || eqMode === 'gauss-seidel') && (
                        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
                          <span className="text-[11px] font-sans font-medium text-blue-700 sm:w-28 shrink-0">
                            Gauss-Seidel
                          </span>
                          <code className="text-blue-900 font-medium whitespace-nowrap">
                            {eq.gaussSeidelFormula}
                          </code>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
