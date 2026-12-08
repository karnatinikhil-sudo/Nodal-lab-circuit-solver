export interface Resistor {
  id: string;
  label: string;
  /** Node index: 0 = Reference Ground (0 V), 1..nodeCount = unknown nodes */
  from: number;
  to: number;
  /** Resistance in Ohms (> 0) */
  resistance: number;
}

export interface CurrentSource {
  id: string;
  label: string;
  /** Current flows from `from` node into `to` node */
  from: number;
  to: number;
  /** Current in Amperes */
  current: number;
}

export interface DependentCurrentSource {
  id: string;
  label: string;
  /** Current flows from `from` node into `to` node */
  from: number;
  to: number;
  /** Controlling voltage V_ctrl = V(ctrlPos) - V(ctrlNeg) */
  ctrlPos: number;
  ctrlNeg: number;
  /** Transconductance g_m in Siemens (A/V) */
  gm: number;
}

export interface CircuitModel {
  id: string;
  name: string;
  description: string;
  nodeCount: number;
  resistors: Resistor[];
  currentSources: CurrentSource[];
  dependentSources: DependentCurrentSource[];
}

export interface NodeEquationTerm {
  nodeIndex: number; // 1..N
  coefficient: number; // in Siemens (S)
}

export interface NodeEquation {
  nodeIndex: number; // 1..N
  kclSymbolic: string;
  conductanceEquation: string;
  gaussSeidelFormula: string;
  diagonalConductance: number;
  offDiagonalSum: number;
  isStrictlyDominant: boolean;
  isWeaklyDominant: boolean;
  rhsCurrent: number;
  terms: NodeEquationTerm[];
}

export interface NodalSystem {
  nodeCount: number;
  /** N x N conductance matrix G (in Siemens) */
  G: number[][];
  /** Length-N current injection vector I (in Amperes) */
  I: number[];
  equations: NodeEquation[];
  isSymmetric: boolean;
  isStrictlyDiagonallyDominant: boolean;
  isWeaklyDiagonallyDominant: boolean;
  hasZeroDiagonal: boolean;
  validationErrors: string[];
}

export type StoppingCriterion = 'absolute' | 'relative';

export interface GaussSeidelConfig {
  tolerance: number;
  maxIterations: number;
  relaxation: number; // omega: 1.0 = standard Gauss-Seidel
  initialGuess: number[];
  stoppingCriterion: StoppingCriterion;
}

export interface NodeUpdateDetail {
  nodeIndex: number; // 1..N
  previousValue: number;
  unrelaxedValue: number;
  newValue: number;
  rhsCurrent: number;
  diagonal: number;
  usedNewTerms: { nodeIndex: number; coeff: number; value: number }[];
  usedOldTerms: { nodeIndex: number; coeff: number; value: number }[];
}

export interface GaussSeidelIteration {
  iteration: number;
  voltages: number[];
  maxAbsError: number;
  maxRelError: number; // percentage 0..100
  maxKclResidual: number; // infinity norm ||G*V - I||_inf in A
  nodeUpdates: NodeUpdateDetail[];
}

export type SolverStatus =
  | 'converged'
  | 'max_iterations'
  | 'diverged'
  | 'invalid_system';

export interface GaussSeidelResult {
  status: SolverStatus;
  statusMessage: string;
  iterations: GaussSeidelIteration[];
  finalVoltages: number[];
  iterationCount: number;
  estimatedFlops: number;
}

export interface GaussJordanStep {
  stepIndex: number;
  operationType: 'initial' | 'swap' | 'normalize' | 'eliminate' | 'complete';
  description: string;
  pivotRow: number | null;
  targetRow: number | null;
  pivotCol: number | null;
  /** Augmented matrix [G | I] snapshot after this operation */
  matrix: number[][];
}

export interface GaussJordanResult {
  success: boolean;
  errorMessage?: string;
  voltages: number[];
  steps: GaussJordanStep[];
  inverseG: number[][] | null;
  conditionNumberInf: number | null;
  determinant: number;
  estimatedFlops: number;
}

export interface NodeComparison {
  nodeIndex: number;
  gsVoltage: number;
  gjVoltage: number;
  absError: number;
  relErrorPct: number;
  kclResidualGs: number;
  kclResidualGj: number;
}

export interface BranchAnalysis {
  id: string;
  label: string;
  from: number;
  to: number;
  resistance: number;
  voltageDrop: number; // V(from) - V(to)
  current: number; // (V(from) - V(to)) / R
  flowDirection: string;
  powerDissipated: number; // I^2 * R >= 0
}

export interface SourcePowerAnalysis {
  id: string;
  label: string;
  kind: 'independent' | 'dependent';
  from: number;
  to: number;
  current: number;
  terminalVoltage: number; // V(to) - V(from)
  powerSupplied: number; // positive = supplies power, negative = absorbs power
}

export interface ValidationSummary {
  nodeComparisons: NodeComparison[];
  branches: BranchAnalysis[];
  sources: SourcePowerAnalysis[];
  maxAbsVoltageDiff: number;
  maxRelVoltageDiffPct: number;
  maxKclResidualGs: number;
  maxKclResidualGj: number;
  totalPowerSupplied: number;
  totalPowerDissipated: number;
  powerBalanceError: number;
  powerBalancePass: boolean;
  accuracyPass: boolean;
  insights: string[];
}
