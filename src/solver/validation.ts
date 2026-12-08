import { computeKclResidualVector, infinityNorm, nodeName } from './nodalAnalysis';
import {
  BranchAnalysis,
  CircuitModel,
  GaussJordanResult,
  GaussSeidelResult,
  NodalSystem,
  NodeComparison,
  SourcePowerAnalysis,
  ValidationSummary,
} from './types';

function voltageAt(voltages: number[], nodeIdx: number): number {
  if (nodeIdx === 0) return 0;
  return voltages[nodeIdx - 1] ?? 0;
}

export function buildValidationSummary(
  circuit: CircuitModel,
  system: NodalSystem,
  gs: GaussSeidelResult,
  gj: GaussJordanResult,
  tolerance: number
): ValidationSummary {
  const n = system.nodeCount;
  const refV = gj.success ? gj.voltages : gs.finalVoltages;
  const gsV = gs.finalVoltages;

  const resGsVec = computeKclResidualVector(system.G, system.I, gsV);
  const resGjVec = gj.success
    ? computeKclResidualVector(system.G, system.I, gj.voltages)
    : Array(n).fill(Number.NaN);

  const nodeComparisons: NodeComparison[] = [];
  let maxAbsVoltageDiff = 0;
  let maxRelVoltageDiffPct = 0;

  for (let i = 0; i < n; i++) {
    const vGs = gsV[i] ?? 0;
    const vGj = gj.success ? gj.voltages[i] : Number.NaN;
    const absErr = gj.success ? Math.abs(vGs - vGj) : Number.NaN;
    const relErrPct = gj.success
      ? (absErr / Math.max(Math.abs(vGj), 1e-12)) * 100
      : Number.NaN;

    if (Number.isFinite(absErr) && absErr > maxAbsVoltageDiff) {
      maxAbsVoltageDiff = absErr;
    }
    if (Number.isFinite(relErrPct) && relErrPct > maxRelVoltageDiffPct) {
      maxRelVoltageDiffPct = relErrPct;
    }

    nodeComparisons.push({
      nodeIndex: i + 1,
      gsVoltage: vGs,
      gjVoltage: vGj,
      absError: absErr,
      relErrorPct: relErrPct,
      kclResidualGs: resGsVec[i] ?? 0,
      kclResidualGj: resGjVec[i] ?? 0,
    });
  }

  // Branch currents & resistive power dissipation (computed from exact reference voltages)
  const branches: BranchAnalysis[] = circuit.resistors
    .filter((r) => r.resistance > 0)
    .map((r) => {
      const vFrom = voltageAt(refV, r.from);
      const vTo = voltageAt(refV, r.to);
      const vDrop = vFrom - vTo;
      const current = vDrop / r.resistance;
      const powerDissipated = (vDrop * vDrop) / r.resistance;
      const flowDirection =
        Math.abs(current) < 1e-12
          ? '0 A (Equipotential)'
          : current > 0
          ? `${nodeName(r.from)} → ${nodeName(r.to)}`
          : `${nodeName(r.to)} → ${nodeName(r.from)}`;

      return {
        id: r.id,
        label: r.label,
        from: r.from,
        to: r.to,
        resistance: r.resistance,
        voltageDrop: vDrop,
        current,
        flowDirection,
        powerDissipated,
      };
    });

  // Source power analysis (passive sign convention: current leaving `to` at potential V(to) - V(from))
  const sources: SourcePowerAnalysis[] = [];
  for (const s of circuit.currentSources) {
    const terminalVoltage = voltageAt(refV, s.to) - voltageAt(refV, s.from);
    const powerSupplied = s.current * terminalVoltage;
    sources.push({
      id: s.id,
      label: s.label,
      kind: 'independent',
      from: s.from,
      to: s.to,
      current: s.current,
      terminalVoltage,
      powerSupplied,
    });
  }
  for (const d of circuit.dependentSources) {
    const vCtrl = voltageAt(refV, d.ctrlPos) - voltageAt(refV, d.ctrlNeg);
    const depCurrent = d.gm * vCtrl;
    const terminalVoltage = voltageAt(refV, d.to) - voltageAt(refV, d.from);
    const powerSupplied = depCurrent * terminalVoltage;
    sources.push({
      id: d.id,
      label: d.label,
      kind: 'dependent',
      from: d.from,
      to: d.to,
      current: depCurrent,
      terminalVoltage,
      powerSupplied,
    });
  }

  const totalPowerDissipated = branches.reduce((acc, b) => acc + b.powerDissipated, 0);
  const totalPowerSupplied = sources.reduce((acc, s) => acc + s.powerSupplied, 0);
  const powerBalanceError = Math.abs(totalPowerSupplied - totalPowerDissipated);
  const powerScale = Math.max(Math.abs(totalPowerSupplied), Math.abs(totalPowerDissipated), 1);
  const powerBalancePass = gj.success && powerBalanceError / powerScale < 1e-6;

  const maxKclResidualGs = infinityNorm(resGsVec);
  const maxKclResidualGj = gj.success ? infinityNorm(resGjVec) : Number.NaN;
  const accuracyPass =
    gj.success &&
    gs.status === 'converged' &&
    maxAbsVoltageDiff <= Math.max(tolerance * 20, 1e-4);

  // Build concise, data-driven physical engineering insights
  const insights: string[] = [];

  if (gj.success && n > 0) {
    // 1. Highest and lowest potential node
    let maxIdx = 0;
    let minIdx = 0;
    for (let i = 1; i < n; i++) {
      if (refV[i] > refV[maxIdx]) maxIdx = i;
      if (refV[i] < refV[minIdx]) minIdx = i;
    }
    insights.push(
      `Peak node potential occurs at V${maxIdx + 1} (${refV[maxIdx].toFixed(4)} V), while lowest non-reference potential is V${minIdx + 1} (${refV[minIdx].toFixed(4)} V).`
    );

    // 2. Dominant thermal load (resistor dissipating most power)
    if (branches.length > 0 && totalPowerDissipated > 1e-9) {
      const topBranch = [...branches].sort((a, b) => b.powerDissipated - a.powerDissipated)[0];
      const sharePct = (topBranch.powerDissipated / totalPowerDissipated) * 100;
      insights.push(
        `Resistor ${topBranch.label} (${topBranch.resistance} Ω) dissipates the largest thermal load at ${topBranch.powerDissipated.toFixed(3)} W (${sharePct.toFixed(1)}% of total network dissipation), carrying ${Math.abs(topBranch.current).toFixed(3)} A (${topBranch.flowDirection}).`
      );
    }

    // 3. Numerical conditioning & solver performance
    if (gj.conditionNumberInf !== null) {
      const condLabel =
        gj.conditionNumberInf < 10
          ? 'well-conditioned'
          : gj.conditionNumberInf < 100
          ? 'moderately conditioned'
          : 'ill-conditioned';
      insights.push(
        `Conductance matrix G has infinity-norm condition number κ∞(G) = ${gj.conditionNumberInf.toFixed(2)} (${condLabel}). ${
          system.isStrictlyDiagonallyDominant
            ? 'Strict diagonal dominance guarantees Gauss-Seidel convergence from any initial voltage guess.'
            : system.isWeaklyDiagonallyDominant
            ? 'Matrix is irreducibly weakly diagonally dominant; Gauss-Seidel converges monotonically for passive networks.'
            : 'Matrix is not diagonally dominant; Gauss-Seidel stability depends on spectral radius and relaxation ω.'
        }`
      );
    }

    // 4. Method comparison (iterative vs direct)
    if (gs.status === 'converged') {
      insights.push(
        `Gauss-Seidel converged in ${gs.iterationCount} iterations (~${gs.estimatedFlops} FLOPs) with max absolute deviation ${maxAbsVoltageDiff.toExponential(2)} V from Gauss-Jordan direct elimination (~${gj.estimatedFlops} FLOPs).`
      );
    } else {
      insights.push(
        `Gauss-Seidel did not reach target tolerance (${gs.statusMessage}). Use Gauss-Jordan values as the exact reference or adjust ω / iteration limit in Module 2.`
      );
    }
  }

  return {
    nodeComparisons,
    branches,
    sources,
    maxAbsVoltageDiff,
    maxRelVoltageDiffPct,
    maxKclResidualGs,
    maxKclResidualGj,
    totalPowerSupplied,
    totalPowerDissipated,
    powerBalanceError,
    powerBalancePass,
    accuracyPass,
    insights,
  };
}
