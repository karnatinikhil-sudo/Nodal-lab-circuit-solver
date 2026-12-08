import { GaussJordanResult, GaussJordanStep, NodalSystem } from './types';

function cloneMatrix(m: number[][]): number[][] {
  return m.map((row) => [...row]);
}

function fmt(val: number): string {
  const clean = Math.abs(val) < 1e-12 ? 0 : val;
  return Number(clean.toFixed(4)).toString();
}

function matrixInfinityNorm(M: number[][]): number {
  let maxRowSum = 0;
  for (const row of M) {
    let rowSum = 0;
    for (const v of row) {
      rowSum += Math.abs(v);
    }
    if (rowSum > maxRowSum) maxRowSum = rowSum;
  }
  return maxRowSum;
}

export function solveGaussJordan(system: NodalSystem): GaussJordanResult {
  const n = system.nodeCount;
  if (n === 0 || system.validationErrors.length > 0) {
    return {
      success: false,
      errorMessage: system.validationErrors[0] ?? 'Invalid nodal system.',
      voltages: Array(n).fill(0),
      steps: [],
      inverseG: null,
      conditionNumberInf: null,
      determinant: 0,
      estimatedFlops: 0,
    };
  }

  const aug: number[][] = Array.from({ length: n }, (_, i) => [
    ...system.G[i],
    system.I[i],
  ]);

  const invTrack: number[][] = Array.from({ length: n }, (_, i) => [
    ...system.G[i],
    ...Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)),
  ]);

  const steps: GaussJordanStep[] = [
    {
      stepIndex: 0,
      operationType: 'initial',
      description: 'Initial augmented matrix [ G | I ] constructed from nodal KCL equations.',
      pivotRow: null,
      targetRow: null,
      pivotCol: null,
      matrix: cloneMatrix(aug),
    },
  ];

  let determinant = 1;
  let totalFlops = 0;
  const EPS = 1e-12;

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(aug[col][col]);
    for (let r = col + 1; r < n; r++) {
      const candidate = Math.abs(aug[r][col]);
      if (candidate > maxVal) {
        maxVal = candidate;
        pivotRow = r;
      }
    }

    if (maxVal < EPS) {
      return {
        success: false,
        errorMessage: `Matrix G is singular (zero pivot encountered at column ${col + 1}). Check that every node connects to reference ground.`,
        voltages: Array(n).fill(0),
        steps,
        inverseG: null,
        conditionNumberInf: null,
        determinant: 0,
        estimatedFlops: totalFlops,
      };
    }

    if (pivotRow !== col) {
      const tmp = aug[col];
      aug[col] = aug[pivotRow];
      aug[pivotRow] = tmp;

      const tmpInv = invTrack[col];
      invTrack[col] = invTrack[pivotRow];
      invTrack[pivotRow] = tmpInv;

      determinant = -determinant;

      steps.push({
        stepIndex: steps.length,
        operationType: 'swap',
        description: `Partial pivot: Swap R${col + 1} ↔ R${pivotRow + 1} for largest pivot magnitude.`,
        pivotRow: col,
        targetRow: pivotRow,
        pivotCol: col,
        matrix: cloneMatrix(aug),
      });
    }

    const pivotVal = aug[col][col];
    determinant *= pivotVal;

    if (Math.abs(pivotVal - 1) > 1e-12) {
      for (let c = col; c <= n; c++) {
        aug[col][c] /= pivotVal;
        totalFlops += 1;
      }
      aug[col][col] = 1;

      for (let c = 0; c < 2 * n; c++) {
        invTrack[col][c] /= pivotVal;
      }

      steps.push({
        stepIndex: steps.length,
        operationType: 'normalize',
        description: `Normalize pivot: R${col + 1} ← R${col + 1} / ${fmt(pivotVal)} so G[${col + 1},${col + 1}] = 1.`,
        pivotRow: col,
        targetRow: col,
        pivotCol: col,
        matrix: cloneMatrix(aug),
      });
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      if (Math.abs(factor) < 1e-14) continue;

      for (let c = col; c <= n; c++) {
        aug[r][c] -= factor * aug[col][c];
        if (Math.abs(aug[r][c]) < 1e-13) aug[r][c] = 0;
        totalFlops += 2;
      }
      aug[r][col] = 0;

      for (let c = 0; c < 2 * n; c++) {
        invTrack[r][c] -= factor * invTrack[col][c];
      }

      const signOp = factor >= 0 ? '-' : '+';
      steps.push({
        stepIndex: steps.length,
        operationType: 'eliminate',
        description: `Eliminate column ${col + 1} in R${r + 1}: R${r + 1} ← R${r + 1} ${signOp} ${fmt(Math.abs(factor))} · R${col + 1}`,
        pivotRow: col,
        targetRow: r,
        pivotCol: col,
        matrix: cloneMatrix(aug),
      });
    }
  }

  const voltages = aug.map((row) => (Math.abs(row[n]) < 1e-13 ? 0 : row[n]));
  const inverseG = invTrack.map((row) => row.slice(n));

  const normG = matrixInfinityNorm(system.G);
  const normInvG = matrixInfinityNorm(inverseG);
  const conditionNumberInf = normG * normInvG;

  steps.push({
    stepIndex: steps.length,
    operationType: 'complete',
    description: 'Reduced Row Echelon Form [ I | V ] reached. Right-hand column gives exact node voltages.',
    pivotRow: null,
    targetRow: null,
    pivotCol: null,
    matrix: cloneMatrix(aug),
  });

  return {
    success: true,
    voltages,
    steps,
    inverseG,
    conditionNumberInf,
    determinant,
    estimatedFlops: totalFlops,
  };
}
