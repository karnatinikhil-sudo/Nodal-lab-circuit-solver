import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { nodeName } from '../solver/nodalAnalysis';
import {
  CircuitModel,
  GaussJordanResult,
  GaussSeidelConfig,
  GaussSeidelResult,
  NodalSystem,
  ValidationSummary,
} from '../solver/types';
import { CircuitSchematic } from './CircuitSchematic';

interface Module3ValidationProps {
  circuit: CircuitModel;
  system: NodalSystem;
  gsConfig: GaussSeidelConfig;
  gsResult: GaussSeidelResult;
  gjResult: GaussJordanResult;
  validation: ValidationSummary;
}

export const Module3Validation: React.FC<Module3ValidationProps> = ({
  circuit,
  system,
  gsConfig,
  gsResult,
  gjResult,
  validation,
}) => {
  const maxStepIdx = Math.max(0, gjResult.steps.length - 1);
  const [stepIdx, setStepIdx] = useState<number>(maxStepIdx);
  const [selectedNode, setSelectedNode] = useState<number | null>(null);

  useEffect(() => {
    setStepIdx(maxStepIdx);
    setSelectedNode(null);
  }, [maxStepIdx, circuit.id, circuit.nodeCount]);

  const activeStep = gjResult.steps[Math.min(stepIdx, maxStepIdx)];

  if (!gjResult.success) {
    return (
      <div className="space-y-6">
        <div className="border-b border-slate-200 pb-5">
          <p className="text-xs font-medium text-blue-700 tracking-wide mb-1">
            Module 3 · Verification &amp; Physical Analysis
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Validation and Interpretation
          </h1>
        </div>
        <div
          role="alert"
          className="border border-rose-300 bg-rose-50 rounded-lg p-5 flex items-start gap-3 text-sm text-rose-900"
        >
          <AlertTriangle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Gauss-Jordan Direct Solver Failed</p>
            <p className="mt-1">{gjResult.errorMessage}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <p className="text-xs font-medium text-blue-700 tracking-wide mb-1">
          Module 3 · Verification &amp; Physical Analysis
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Validation and Interpretation
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Cross-verify the Gauss-Seidel iterative solution against exact Gauss-Jordan Reduced Row Echelon Form (RREF) elimination, audit KCL residuals and Tellegen&apos;s power conservation, and interpret physical branch currents.
        </p>
      </div>

      <section aria-label="Validation summary metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 mb-1">GS vs GJ Max Deviation</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {validation.maxAbsVoltageDiff.toExponential(2)}
            <span className="text-xs font-normal text-slate-400 ml-1">V</span>
          </div>
          <div className="flex items-center gap-1.5 mt-1.5 text-xs">
            {validation.accuracyPass ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="text-teal-800 font-medium">Verified within tolerance</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                <span className="text-amber-800 font-medium">Iterative error exceeds ε</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 mb-1">Max KCL Residual (GS)</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {validation.maxKclResidualGs.toExponential(2)}
            <span className="text-xs font-normal text-slate-400 ml-1">A</span>
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-mono">
            GJ exact: {validation.maxKclResidualGj.toExponential(1)} A
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 mb-1">Energy Conservation (Tellegen)</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {validation.totalPowerDissipated.toFixed(3)}
            <span className="text-xs font-normal text-slate-400 ml-1">W</span>
          </div>
          <div className="flex items-center gap-1.5 mt-1.5 text-xs">
            {validation.powerBalancePass ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="text-teal-800 font-medium">
                  P_sup = P_diss (Δ {validation.powerBalanceError.toExponential(1)} W)
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                <span className="text-rose-800 font-medium">Power imbalance detected</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500 mb-1">Condition Number κ∞(G)</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {gjResult.conditionNumberInf !== null
              ? gjResult.conditionNumberInf.toFixed(2)
              : '—'}
          </div>
          <p className="text-xs text-slate-500 mt-1.5 font-mono">
            det(G) = {gjResult.determinant.toFixed(4)}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1.45fr_1fr] gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Gauss-Jordan Direct Elimination ([G | I] → [I | V])
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Step {stepIdx} of {maxStepIdx} · Exact direct reference via partial pivoting and full column reduction
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="First Gauss-Jordan step"
                onClick={() => setStepIdx(0)}
                disabled={stepIdx === 0}
                className="p-1.5 text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Previous Gauss-Jordan step"
                onClick={() => setStepIdx((p) => Math.max(0, p - 1))}
                disabled={stepIdx === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                aria-label="Next Gauss-Jordan step"
                onClick={() => setStepIdx((p) => Math.min(maxStepIdx, p + 1))}
                disabled={stepIdx >= maxStepIdx}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded hover:bg-blue-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Final RREF step"
                onClick={() => setStepIdx(maxStepIdx)}
                disabled={stepIdx >= maxStepIdx}
                className="p-1.5 text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {activeStep && (
            <>
              <div className="bg-slate-50 rounded-md px-3.5 py-2.5 text-xs font-mono text-slate-800">
                <span className="font-sans font-semibold text-blue-800 mr-2">
                  Step {activeStep.stepIndex}:
                </span>
                {activeStep.description}
              </div>

              <div className="overflow-x-auto py-2">
                <table
                  className="w-full text-xs sm:text-sm font-mono tabular-nums border-collapse"
                  aria-label="Gauss-Jordan augmented matrix"
                >
                  <thead>
                    <tr className="text-[11px] text-slate-500 border-b border-slate-200">
                      <th className="py-1.5 px-2 text-left font-sans font-medium">Row</th>
                      {Array.from({ length: system.nodeCount }, (_, c) => (
                        <th key={c} className="py-1.5 px-2.5 text-right font-semibold">
                          V{c + 1}
                        </th>
                      ))}
                      <th className="py-1.5 px-3 text-right font-semibold border-l-2 border-slate-300 text-teal-800">
                        RHS (I → V)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeStep.matrix.map((row, rIdx) => {
                      const isTarget = activeStep.targetRow === rIdx;
                      const isPivotRow = activeStep.pivotRow === rIdx;
                      return (
                        <tr
                          key={rIdx}
                          className={
                            isTarget
                              ? 'bg-blue-50/70'
                              : isPivotRow
                              ? 'bg-teal-50/50'
                              : ''
                          }
                        >
                          <td className="py-2 px-2 text-slate-500 font-semibold">R{rIdx + 1}</td>
                          {row.slice(0, system.nodeCount).map((val, cIdx) => {
                            const isPivotCell =
                              activeStep.pivotRow === rIdx && activeStep.pivotCol === cIdx;
                            return (
                              <td
                                key={cIdx}
                                className={`py-2 px-2.5 text-right ${
                                  isPivotCell
                                    ? 'font-bold text-teal-800 bg-teal-100/70'
                                    : Math.abs(val) < 1e-12
                                    ? 'text-slate-400'
                                    : 'text-slate-900'
                                }`}
                              >
                                {(Math.abs(val) < 1e-12 ? 0 : val).toFixed(4)}
                              </td>
                            );
                          })}
                          <td className="py-2 px-3 text-right font-semibold border-l-2 border-slate-300 text-teal-900">
                            {(Math.abs(row[system.nodeCount]) < 1e-12
                              ? 0
                              : row[system.nodeCount]
                            ).toFixed(6)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Nodal Resistance Matrix [Z] = [G]⁻¹ (Ω)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Entry Zᵢⱼ = ∂Vᵢ/∂Iⱼ gives the driving-point (i = j) or transfer (i ≠ j) resistance in Ohms
            </p>
          </div>

          {gjResult.inverseG && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="text-[11px] text-slate-500 border-b border-slate-200">
                    <th className="py-1.5 px-2 text-left font-sans font-medium">Node</th>
                    {Array.from({ length: system.nodeCount }, (_, c) => (
                      <th key={c} className="py-1.5 px-2 text-right font-semibold">
                        I{c + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gjResult.inverseG.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="py-2 px-2 font-semibold text-slate-600">V{rIdx + 1}</td>
                      {row.map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`py-2 px-2 text-right ${
                            rIdx === cIdx ? 'font-semibold text-blue-800' : 'text-slate-700'
                          }`}
                        >
                          {val.toFixed(4)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
            <h3 className="font-semibold text-slate-900">Method Comparison Summary</h3>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-md bg-slate-50">
                <div className="font-semibold text-blue-800">Gauss-Seidel (Iterative)</div>
                <div className="font-mono tabular-nums text-slate-800 mt-1">
                  {gsResult.iterationCount} iterations · ~{gsResult.estimatedFlops} FLOPs
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Scales well on large sparse circuits; accuracy controlled by ε = {gsConfig.tolerance.toExponential(0)}.
                </p>
              </div>
              <div className="p-3 rounded-md bg-slate-50">
                <div className="font-semibold text-teal-800">Gauss-Jordan (Direct)</div>
                <div className="font-mono tabular-nums text-slate-800 mt-1">
                  {Math.max(0, gjResult.steps.length - 2)} row ops · ~{gjResult.estimatedFlops} FLOPs
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Machine-precision direct answer in O(N³); immune to slow iterative convergence.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Node-by-Node Numerical Accuracy Verification
            </h2>
            <p className="text-xs text-slate-500">
              Direct comparison of Gauss-Seidel iterative voltages against Gauss-Jordan exact reference values and KCL residuals
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            Max Relative Diff: {validation.maxRelVoltageDiffPct.toExponential(2)}%
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono tabular-nums border-collapse">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-semibold">Node</th>
                <th className="text-right py-2.5 px-3 font-semibold">Gauss-Seidel (V)</th>
                <th className="text-right py-2.5 px-3 font-semibold">Gauss-Jordan (V)</th>
                <th className="text-right py-2.5 px-3 font-semibold">|V_GS − V_GJ| (V)</th>
                <th className="text-right py-2.5 px-3 font-semibold">Rel Error (%)</th>
                <th className="text-right py-2.5 px-3 font-semibold">KCL Res GS (A)</th>
                <th className="text-right py-2.5 px-4 font-semibold">KCL Res GJ (A)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {validation.nodeComparisons.map((c) => (
                <tr key={c.nodeIndex} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">V{c.nodeIndex}</td>
                  <td className="py-2.5 px-3 text-right text-blue-800 font-medium">
                    {c.gsVoltage.toFixed(6)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-teal-800 font-medium">
                    {c.gjVoltage.toFixed(6)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-800">
                    {c.absError.toExponential(3)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-700">
                    {c.relErrorPct.toExponential(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-700">
                    {c.kclResidualGs.toExponential(2)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-slate-500">
                    {c.kclResidualGj.toExponential(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[1.2fr_1fr] gap-6 items-start">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Solved Circuit Potential &amp; Current Flow Map
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Node voltages (blue) and branch current magnitudes with physical flow direction (teal)
            </p>
          </div>
          <CircuitSchematic
            circuit={circuit}
            voltages={gjResult.voltages}
            branches={validation.branches}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
            showSolvedValues={true}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">
              Engineering Interpretation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Physical behavior, thermal dissipation hotspots, and numerical stability diagnosis
            </p>
          </div>

          <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
            {validation.insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 shrink-0">
                  0{idx + 1}.
                </span>
                <span>{insight}</span>
              </li>
            ))}
          </ol>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 mb-2">
              Power Supplied by Sources
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono tabular-nums border-collapse">
                <thead className="text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="text-left py-1.5 pr-2 font-medium">Source</th>
                    <th className="text-right py-1.5 px-2 font-medium">I (A)</th>
                    <th className="text-right py-1.5 px-2 font-medium">V_term (V)</th>
                    <th className="text-right py-1.5 pl-2 font-medium">Power (W)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validation.sources.map((s) => (
                    <tr key={s.id}>
                      <td className="py-1.5 pr-2 font-semibold text-slate-800">
                        {s.label} ({nodeName(s.from)}→{nodeName(s.to)})
                      </td>
                      <td className="py-1.5 px-2 text-right">{s.current.toFixed(3)}</td>
                      <td className="py-1.5 px-2 text-right">{s.terminalVoltage.toFixed(3)}</td>
                      <td
                        className={`py-1.5 pl-2 text-right font-semibold ${
                          s.powerSupplied >= 0 ? 'text-teal-800' : 'text-amber-800'
                        }`}
                      >
                        {s.powerSupplied >= 0 ? '+' : ''}
                        {s.powerSupplied.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-slate-300 font-semibold text-slate-900">
                    <td className="py-2 pr-2" colSpan={3}>
                      Total Net Power Supplied
                    </td>
                    <td className="py-2 pl-2 text-right">
                      {validation.totalPowerSupplied.toFixed(4)} W
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Branch Currents &amp; Resistive Power Dissipation
            </h2>
            <p className="text-xs text-slate-500">
              Ohm&apos;s Law branch current I = ΔV / R and Joule heating P = I²R across every resistive element
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            Total Dissipated: {validation.totalPowerDissipated.toFixed(4)} W
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono tabular-nums border-collapse">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="text-left py-2.5 px-4 font-semibold">Branch</th>
                <th className="text-left py-2.5 px-3 font-semibold">Terminals</th>
                <th className="text-right py-2.5 px-3 font-semibold">R (Ω)</th>
                <th className="text-right py-2.5 px-3 font-semibold">ΔV (V)</th>
                <th className="text-right py-2.5 px-3 font-semibold">|I| (A)</th>
                <th className="text-left py-2.5 px-3 font-semibold">Current Flow</th>
                <th className="text-right py-2.5 px-3 font-semibold">Power (W)</th>
                <th className="text-left py-2.5 px-4 font-semibold w-36">Load Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {validation.branches.map((b) => {
                const sharePct =
                  validation.totalPowerDissipated > 1e-12
                    ? (b.powerDissipated / validation.totalPowerDissipated) * 100
                    : 0;
                return (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{b.label}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {nodeName(b.from)} – {nodeName(b.to)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-800">
                      {b.resistance.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-800">
                      {b.voltageDrop.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-blue-800">
                      {Math.abs(b.current).toFixed(4)}
                    </td>
                    <td className="py-2.5 px-3 text-teal-800">{b.flowDirection}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                      {b.powerDissipated.toFixed(4)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-700 rounded-full"
                            style={{ width: `${Math.min(100, sharePct)}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-slate-600 w-10 text-right">
                          {sharePct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
