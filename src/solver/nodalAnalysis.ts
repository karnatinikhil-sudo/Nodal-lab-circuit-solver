import { CircuitModel, NodalSystem, NodeEquation, NodeEquationTerm } from './types';

function formatNumber(val: number, decimals = 4): string {
  const rounded = Math.abs(val) < 1e-12 ? 0 : val;
  return Number(rounded.toFixed(decimals)).toString();
}

export function nodeName(idx: number): string {
  return idx === 0 ? 'GND' : `V${idx}`;
}

export function buildNodalSystem(circuit: CircuitModel): NodalSystem {
  const n = circuit.nodeCount;
  const validationErrors: string[] = [];

  if (!Number.isInteger(n) || n < 1 || n > 6) {
    validationErrors.push('Node count must be an integer between 1 and 6.');
  }

  const G: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  const I: number[] = Array(n).fill(0);

  // Validate resistors and stamp conductances into G
  for (const r of circuit.resistors) {
    if (!Number.isFinite(r.resistance) || r.resistance <= 0) {
      validationErrors.push(`${r.label}: Resistance must be a positive number (> 0 Ω).`);
      continue;
    }
    if (r.from === r.to) {
      validationErrors.push(`${r.label}: Cannot connect a resistor from a node to itself.`);
      continue;
    }
    if (r.from < 0 || r.from > n || r.to < 0 || r.to > n) {
      validationErrors.push(`${r.label}: Terminal nodes must be between GND (0) and Node ${n}.`);
      continue;
    }

    const g = 1 / r.resistance;
    if (r.from > 0) {
      G[r.from - 1][r.from - 1] += g;
    }
    if (r.to > 0) {
      G[r.to - 1][r.to - 1] += g;
    }
    if (r.from > 0 && r.to > 0) {
      G[r.from - 1][r.to - 1] -= g;
      G[r.to - 1][r.from - 1] -= g;
    }
  }

  // Validate independent current sources and stamp into I
  for (const s of circuit.currentSources) {
    if (!Number.isFinite(s.current)) {
      validationErrors.push(`${s.label}: Current must be a finite number.`);
      continue;
    }
    if (s.from === s.to) {
      validationErrors.push(`${s.label}: Source terminals must be distinct nodes.`);
      continue;
    }
    if (s.from < 0 || s.from > n || s.to < 0 || s.to > n) {
      validationErrors.push(`${s.label}: Terminal nodes must be between GND (0) and Node ${n}.`);
      continue;
    }

    if (s.to > 0) {
      I[s.to - 1] += s.current;
    }
    if (s.from > 0) {
      I[s.from - 1] -= s.current;
    }
  }

  // Validate VCCS (Voltage-Controlled Current Sources)
  for (const d of circuit.dependentSources) {
    if (!Number.isFinite(d.gm)) {
      validationErrors.push(`${d.label}: Transconductance gm must be finite.`);
      continue;
    }
    if (d.from === d.to) {
      validationErrors.push(`${d.label}: Output terminals must be distinct.`);
      continue;
    }
    if (d.from > 0) {
      if (d.ctrlPos > 0) G[d.from - 1][d.ctrlPos - 1] += d.gm;
      if (d.ctrlNeg > 0) G[d.from - 1][d.ctrlNeg - 1] -= d.gm;
    }
    if (d.to > 0) {
      if (d.ctrlPos > 0) G[d.to - 1][d.ctrlPos - 1] -= d.gm;
      if (d.ctrlNeg > 0) G[d.to - 1][d.ctrlNeg - 1] += d.gm;
    }
  }

  // Check connectivity to ground (BFS from node 0 along resistive branches)
  if (n > 0) {
    const visited = new Set<number>([0]);
    const queue: number[] = [0];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      for (const r of circuit.resistors) {
        if (r.resistance <= 0) continue;
        if (r.from === curr && !visited.has(r.to)) {
          visited.add(r.to);
          queue.push(r.to);
        } else if (r.to === curr && !visited.has(r.from)) {
          visited.add(r.from);
          queue.push(r.from);
        }
      }
    }
    for (let i = 1; i <= n; i++) {
      if (!visited.has(i)) {
        validationErrors.push(
          `Node V${i} has no resistive path to Ground (GND). Add a resistor path to GND to prevent a singular matrix.`
        );
      }
    }
  }

  // Check symmetry
  let isSymmetric = true;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(G[i][j] - G[j][i]) > 1e-10) {
        isSymmetric = false;
        break;
      }
    }
  }

  // Build readable KCL, conductance, and Gauss-Seidel update equations for each node
  const equations: NodeEquation[] = [];
  let allStrict = true;
  let allWeak = true;
  let hasZeroDiagonal = false;

  for (let i = 0; i < n; i++) {
    const nodeIdx = i + 1;
    const diag = G[i][i];
    if (Math.abs(diag) < 1e-12) {
      hasZeroDiagonal = true;
    }

    let offDiagSum = 0;
    const terms: NodeEquationTerm[] = [];
    for (let j = 0; j < n; j++) {
      const coeff = G[i][j];
      if (j !== i) {
        offDiagSum += Math.abs(coeff);
      }
      if (Math.abs(coeff) > 1e-12) {
        terms.push({ nodeIndex: j + 1, coefficient: coeff });
      }
    }

    const isStrict = Math.abs(diag) > offDiagSum + 1e-12;
    const isWeak = Math.abs(diag) >= offDiagSum - 1e-12 && Math.abs(diag) > 1e-12;
    if (!isStrict) allStrict = false;
    if (!isWeak) allWeak = false;

    const kclLhsParts: string[] = [];
    for (const r of circuit.resistors) {
      if (r.resistance <= 0) continue;
      if (r.from === nodeIdx) {
        kclLhsParts.push(
          r.to === 0
            ? `(V${nodeIdx} / ${formatNumber(r.resistance, 2)})`
            : `((V${nodeIdx} - V${r.to}) / ${formatNumber(r.resistance, 2)})`
        );
      } else if (r.to === nodeIdx) {
        kclLhsParts.push(
          r.from === 0
            ? `(V${nodeIdx} / ${formatNumber(r.resistance, 2)})`
            : `((V${nodeIdx} - V${r.from}) / ${formatNumber(r.resistance, 2)})`
        );
      }
    }
    for (const d of circuit.dependentSources) {
      const ctrlExpr =
        d.ctrlNeg === 0
          ? `V${d.ctrlPos}`
          : d.ctrlPos === 0
          ? `-V${d.ctrlNeg}`
          : `(V${d.ctrlPos} - V${d.ctrlNeg})`;
      if (d.from === nodeIdx) {
        kclLhsParts.push(`+ ${formatNumber(d.gm, 3)}·${ctrlExpr}`);
      } else if (d.to === nodeIdx) {
        kclLhsParts.push(`- ${formatNumber(d.gm, 3)}·${ctrlExpr}`);
      }
    }

    const kclRhsParts: string[] = [];
    for (const s of circuit.currentSources) {
      if (s.to === nodeIdx) {
        kclRhsParts.push(`${kclRhsParts.length ? '+ ' : ''}${formatNumber(s.current, 3)}`);
      } else if (s.from === nodeIdx) {
        kclRhsParts.push(`- ${formatNumber(s.current, 3)}`);
      }
    }

    const kclSymbolic = `${kclLhsParts.length ? kclLhsParts.join(' + ').replace(/\+ -/g, '- ') : '0'} = ${
      kclRhsParts.length ? kclRhsParts.join(' ') : '0'
    }`;

    const condParts: string[] = [];
    for (let j = 0; j < n; j++) {
      const c = G[i][j];
      if (Math.abs(c) < 1e-12) continue;
      const absC = formatNumber(Math.abs(c), 4);
      if (condParts.length === 0) {
        condParts.push(`${c < 0 ? '-' : ''}${absC}·V${j + 1}`);
      } else {
        condParts.push(`${c < 0 ? ' - ' : ' + '}${absC}·V${j + 1}`);
      }
    }
    const conductanceEquation = `${condParts.length ? condParts.join('') : '0'} = ${formatNumber(I[i], 4)}`;

    const gsInnerParts: string[] = [formatNumber(I[i], 4)];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const movedCoeff = -G[i][j];
      if (Math.abs(movedCoeff) < 1e-12) continue;
      const iterTag = j < i ? '(k+1)' : '(k)';
      const sign = movedCoeff >= 0 ? ' + ' : ' - ';
      gsInnerParts.push(`${sign}${formatNumber(Math.abs(movedCoeff), 4)}·V${j + 1}^${iterTag}`);
    }
    const gaussSeidelFormula =
      Math.abs(diag) > 1e-12
        ? `V${nodeIdx}^(k+1) = [ ${gsInnerParts.join('')} ] / ${formatNumber(diag, 4)}`
        : `V${nodeIdx}^(k+1) undefined (G${nodeIdx}${nodeIdx} = 0)`;

    equations.push({
      nodeIndex: nodeIdx,
      kclSymbolic,
      conductanceEquation,
      gaussSeidelFormula,
      diagonalConductance: diag,
      offDiagonalSum: offDiagSum,
      isStrictlyDominant: isStrict,
      isWeaklyDominant: isWeak,
      rhsCurrent: I[i],
      terms,
    });
  }

  return {
    nodeCount: n,
    G,
    I,
    equations,
    isSymmetric,
    isStrictlyDiagonallyDominant: n > 0 && allStrict,
    isWeaklyDiagonallyDominant: n > 0 && allWeak,
    hasZeroDiagonal,
    validationErrors,
  };
}

/** Compute infinity norm of KCL residual vector r = G*V - I */
export function computeKclResidualVector(G: number[][], I: number[], V: number[]): number[] {
  const n = I.length;
  const res = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = 0; j < n; j++) {
      sum += G[i][j] * (V[j] ?? 0);
    }
    res[i] = sum - I[i];
  }
  return res;
}

export function infinityNorm(vec: number[]): number {
  let maxVal = 0;
  for (const v of vec) {
    const a = Math.abs(v);
    if (a > maxVal) maxVal = a;
  }
  return maxVal;
}
