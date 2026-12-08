import {
  CircuitModel,
  GaussJordanResult,
  GaussSeidelConfig,
  GaussSeidelResult,
  NodalSystem,
  ValidationSummary,
} from './types';
import { nodeName } from './nodalAnalysis';

export function generateIterationsCsv(
  nodeCount: number,
  gs: GaussSeidelResult
): string {
  const headers = [
    'Iteration',
    ...Array.from({ length: nodeCount }, (_, i) => `V${i + 1} (V)`),
    'Max Abs Step Error (V)',
    'Max Rel Step Error (%)',
    'Max KCL Residual (A)',
  ];
  const rows = gs.iterations.map((row) => [
    row.iteration.toString(),
    ...row.voltages.map((v) => v.toFixed(8)),
    Number.isFinite(row.maxAbsError) ? row.maxAbsError.toExponential(6) : '',
    Number.isFinite(row.maxRelError) ? row.maxRelError.toFixed(6) : '',
    row.maxKclResidual.toExponential(6),
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function generateFullReportText(
  circuit: CircuitModel,
  system: NodalSystem,
  gsConfig: GaussSeidelConfig,
  gs: GaussSeidelResult,
  gj: GaussJordanResult,
  validation: ValidationSummary
): string {
  const lines: string[] = [];
  lines.push('====================================================================');
  lines.push('CIRCUIT SOLVER: NODE-VOLTAGE ANALYSIS REPORT');
  lines.push('Methods: Gauss-Seidel Iterative Solver & Gauss-Jordan Elimination');
  lines.push('====================================================================');
  lines.push(`Circuit: ${circuit.name}`);
  lines.push(`Unknown Nodes: ${circuit.nodeCount} (Reference Ground: GND = 0 V)`);
  lines.push('');

  lines.push('--- MODULE 1: CIRCUIT MODEL AND NODE EQUATIONS ---');
  lines.push('Resistors:');
  for (const r of circuit.resistors) {
    lines.push(
      `  ${r.label}: ${nodeName(r.from)} -- ${nodeName(r.to)} | R = ${r.resistance} Ω (G = ${(1 / r.resistance).toFixed(4)} S)`
    );
  }
  lines.push('Independent Current Sources:');
  for (const s of circuit.currentSources) {
    lines.push(`  ${s.label}: ${nodeName(s.from)} -> ${nodeName(s.to)} | I = ${s.current} A`);
  }
  if (circuit.dependentSources.length > 0) {
    lines.push('Dependent Current Sources (VCCS):');
    for (const d of circuit.dependentSources) {
      lines.push(
        `  ${d.label}: ${nodeName(d.from)} -> ${nodeName(d.to)} | I = ${d.gm} * (${nodeName(d.ctrlPos)} - ${nodeName(d.ctrlNeg)})`
      );
    }
  }
  lines.push('');
  lines.push('Nodal Conductance Equations (G * V = I):');
  for (const eq of system.equations) {
    lines.push(`  Node ${eq.nodeIndex}: ${eq.conductanceEquation}`);
    lines.push(`    GS Update: ${eq.gaussSeidelFormula}`);
  }
  lines.push('');

  lines.push('--- MODULE 2: GAUSS-SEIDEL ITERATIVE SOLVER ---');
  lines.push(
    `Config: tolerance = ${gsConfig.tolerance.toExponential(1)}, maxIter = ${gsConfig.maxIterations}, omega = ${gsConfig.relaxation.toFixed(2)}, criterion = ${gsConfig.stoppingCriterion}`
  );
  lines.push(`Status: ${gs.statusMessage}`);
  lines.push(`Iterations: ${gs.iterationCount} | Estimated FLOPs: ${gs.estimatedFlops}`);
  lines.push('');

  lines.push('--- MODULE 3: VALIDATION AND INTERPRETATION ---');
  lines.push('Node Voltage Comparison (Gauss-Seidel vs Gauss-Jordan):');
  for (const c of validation.nodeComparisons) {
    lines.push(
      `  V${c.nodeIndex}: GS = ${c.gsVoltage.toFixed(6)} V | GJ = ${c.gjVoltage.toFixed(6)} V | |ΔV| = ${c.absError.toExponential(3)} V | KCL Residual (GS) = ${c.kclResidualGs.toExponential(3)} A`
    );
  }
  lines.push('');
  lines.push('Branch Currents & Power Dissipation:');
  for (const b of validation.branches) {
    lines.push(
      `  ${b.label} (${b.resistance} Ω): ΔV = ${b.voltageDrop.toFixed(4)} V | I = ${Math.abs(b.current).toFixed(4)} A (${b.flowDirection}) | P = ${b.powerDissipated.toFixed(4)} W`
    );
  }
  lines.push('');
  lines.push('Energy Conservation Check (Tellegen Theorem):');
  lines.push(`  Total Power Supplied:   ${validation.totalPowerSupplied.toFixed(6)} W`);
  lines.push(`  Total Power Dissipated: ${validation.totalPowerDissipated.toFixed(6)} W`);
  lines.push(`  Balance Error:          ${validation.powerBalanceError.toExponential(3)} W`);
  lines.push('');
  lines.push('Engineering Interpretation:');
  for (const insight of validation.insights) {
    lines.push(`  - ${insight}`);
  }

  return lines.join('\n');
}
