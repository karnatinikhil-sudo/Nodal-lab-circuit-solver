import { computeKclResidualVector, infinityNorm } from './nodalAnalysis';
import {
  GaussSeidelConfig,
  GaussSeidelIteration,
  GaussSeidelResult,
  NodalSystem,
  NodeUpdateDetail,
} from './types';

export function solveGaussSeidel(
  system: NodalSystem,
  config: GaussSeidelConfig
): GaussSeidelResult {
  const n = system.nodeCount;
  const { G, I } = system;

  if (n === 0 || system.hasZeroDiagonal || system.validationErrors.length > 0) {
    return {
      status: 'invalid_system',
      statusMessage:
        system.validationErrors[0] ??
        'System has a zero diagonal entry and cannot be solved with standard Gauss-Seidel.',
      iterations: [],
      finalVoltages: Array(n).fill(0),
      iterationCount: 0,
      estimatedFlops: 0,
    };
  }

  const tol = Math.max(1e-14, config.tolerance);
  const maxIter = Math.max(1, Math.min(2000, Math.floor(config.maxIterations)));
  const omega = Number.isFinite(config.relaxation) ? config.relaxation : 1.0;

  // Initial voltage vector V^(0)
  const initialV = Array.from({ length: n }, (_, i) => {
    const val = config.initialGuess[i];
    return Number.isFinite(val) ? val : 0;
  });

  const initialResidual = infinityNorm(computeKclResidualVector(G, I, initialV));

  const iterations: GaussSeidelIteration[] = [
    {
      iteration: 0,
      voltages: [...initialV],
      maxAbsError: Number.NaN,
      maxRelError: Number.NaN,
      maxKclResidual: initialResidual,
      nodeUpdates: [],
    },
  ];

  let currentV = [...initialV];
  let status: GaussSeidelResult['status'] = 'max_iterations';
  let statusMessage = `Reached maximum ${maxIter} iterations without meeting tolerance (${tol.toExponential(1)}).`;
  let totalFlops = 0;

  for (let iter = 1; iter <= maxIter; iter++) {
    const prevV = [...currentV];
    const nextV = [...currentV];
    const nodeUpdates: NodeUpdateDetail[] = [];

    for (let i = 0; i < n; i++) {
      const diag = G[i][i];
      let sigma = 0;
      const usedNewTerms: NodeUpdateDetail['usedNewTerms'] = [];
      const usedOldTerms: NodeUpdateDetail['usedOldTerms'] = [];

      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const coeff = G[i][j];
        if (Math.abs(coeff) < 1e-15) continue;

        if (j < i) {
          sigma += coeff * nextV[j];
          usedNewTerms.push({ nodeIndex: j + 1, coeff, value: nextV[j] });
        } else {
          sigma += coeff * prevV[j];
          usedOldTerms.push({ nodeIndex: j + 1, coeff, value: prevV[j] });
        }
        totalFlops += 2;
      }

      const unrelaxed = (I[i] - sigma) / diag;
      totalFlops += 2;

      const updated =
        Math.abs(omega - 1.0) < 1e-12
          ? unrelaxed
          : (1 - omega) * prevV[i] + omega * unrelaxed;

      if (Math.abs(omega - 1.0) >= 1e-12) {
        totalFlops += 3;
      }

      nextV[i] = updated;
      nodeUpdates.push({
        nodeIndex: i + 1,
        previousValue: prevV[i],
        unrelaxedValue: unrelaxed,
        newValue: updated,
        rhsCurrent: I[i],
        diagonal: diag,
        usedNewTerms,
        usedOldTerms,
      });
    }

    const hasBlowup = nextV.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e12);
    if (hasBlowup) {
      status = 'diverged';
      statusMessage = `Diverged at iteration ${iter} (voltage magnitude exceeded 10¹² V). Try under-relaxation (ω < 1) or inspect diagonal dominance.`;
      break;
    }

    let maxAbsError = 0;
    let maxRelError = 0;
    for (let i = 0; i < n; i++) {
      const diff = Math.abs(nextV[i] - prevV[i]);
      if (diff > maxAbsError) maxAbsError = diff;
      const denom = Math.max(Math.abs(nextV[i]), 1e-12);
      const relPct = (diff / denom) * 100;
      if (relPct > maxRelError) maxRelError = relPct;
    }

    const maxKclResidual = infinityNorm(computeKclResidualVector(G, I, nextV));

    iterations.push({
      iteration: iter,
      voltages: [...nextV],
      maxAbsError,
      maxRelError,
      maxKclResidual,
      nodeUpdates,
    });

    currentV = nextV;

    const metCriterion =
      config.stoppingCriterion === 'relative'
        ? maxRelError / 100 <= tol
        : maxAbsError <= tol;

    if (metCriterion) {
      status = 'converged';
      statusMessage = `Converged in ${iter} iteration${iter === 1 ? '' : 's'} (max step error ${maxAbsError.toExponential(2)} V).`;
      break;
    }
  }

  return {
    status,
    statusMessage,
    iterations,
    finalVoltages: currentV,
    iterationCount: iterations.length - 1,
    estimatedFlops: totalFlops,
  };
}
