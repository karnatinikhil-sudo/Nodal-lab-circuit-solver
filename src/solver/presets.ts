import { CircuitModel } from './types';

export const CIRCUIT_PRESETS: CircuitModel[] = [
  {
    id: 'bridge-3node',
    name: '3-Node Resistive Bridge',
    description:
      'Classic three-node resistive bridge network with two independent current sources. Strictly diagonally dominant with fast Gauss-Seidel convergence.',
    nodeCount: 3,
    resistors: [
      { id: 'r1', label: 'R1', from: 1, to: 0, resistance: 4 },
      { id: 'r2', label: 'R2', from: 1, to: 2, resistance: 2 },
      { id: 'r3', label: 'R3', from: 2, to: 0, resistance: 5 },
      { id: 'r4', label: 'R4', from: 2, to: 3, resistance: 4 },
      { id: 'r5', label: 'R5', from: 3, to: 0, resistance: 2 },
      { id: 'r6', label: 'R6', from: 1, to: 3, resistance: 10 },
    ],
    currentSources: [
      { id: 'is1', label: 'Is1', from: 0, to: 1, current: 5 },
      { id: 'is2', label: 'Is2', from: 0, to: 3, current: 2 },
    ],
    dependentSources: [],
  },
  {
    id: 'divider-2node',
    name: '2-Node Coupled Divider',
    description:
      'Compact two-node network with clean rational conductances—ideal for hand-checking KCL equations, Gauss-Seidel iterations, and Gauss-Jordan row operations.',
    nodeCount: 2,
    resistors: [
      { id: 'r1', label: 'R1', from: 1, to: 0, resistance: 2 },
      { id: 'r2', label: 'R2', from: 1, to: 2, resistance: 4 },
      { id: 'r3', label: 'R3', from: 2, to: 0, resistance: 4 },
    ],
    currentSources: [
      { id: 'is1', label: 'Is1', from: 0, to: 1, current: 6 },
      { id: 'is2', label: 'Is2', from: 0, to: 2, current: 2 },
    ],
    dependentSources: [],
  },
  {
    id: 'ladder-4node',
    name: '4-Node Pi-Ladder Network',
    description:
      'Four-node cascaded resistive ladder. Demonstrates strong inter-node coupling where over-relaxation (ω > 1) noticeably accelerates Gauss-Seidel convergence.',
    nodeCount: 4,
    resistors: [
      { id: 'r1', label: 'R1', from: 1, to: 0, resistance: 10 },
      { id: 'r2', label: 'R2', from: 1, to: 2, resistance: 2 },
      { id: 'r3', label: 'R3', from: 2, to: 0, resistance: 8 },
      { id: 'r4', label: 'R4', from: 2, to: 3, resistance: 2 },
      { id: 'r5', label: 'R5', from: 3, to: 0, resistance: 8 },
      { id: 'r6', label: 'R6', from: 3, to: 4, resistance: 2 },
      { id: 'r7', label: 'R7', from: 4, to: 0, resistance: 5 },
    ],
    currentSources: [
      { id: 'is1', label: 'Is1', from: 0, to: 1, current: 4 },
      { id: 'is2', label: 'Is2', from: 0, to: 4, current: 1.5 },
    ],
    dependentSources: [],
  },
  {
    id: 'active-3node',
    name: '3-Node Active Transconductance',
    description:
      'Three-node network containing a voltage-controlled current source (VCCS). Produces an asymmetric conductance matrix G to examine diagonal dominance and damping.',
    nodeCount: 3,
    resistors: [
      { id: 'r1', label: 'R1', from: 1, to: 0, resistance: 2 },
      { id: 'r2', label: 'R2', from: 1, to: 2, resistance: 4 },
      { id: 'r3', label: 'R3', from: 2, to: 0, resistance: 4 },
      { id: 'r4', label: 'R4', from: 2, to: 3, resistance: 2 },
      { id: 'r5', label: 'R5', from: 3, to: 0, resistance: 5 },
    ],
    currentSources: [
      { id: 'is1', label: 'Is1', from: 0, to: 1, current: 3 },
    ],
    dependentSources: [
      {
        id: 'gm1',
        label: 'gm1',
        from: 0,
        to: 3,
        ctrlPos: 1,
        ctrlNeg: 2,
        gm: 0.4,
      },
    ],
  },
];

export function cloneCircuit(circuit: CircuitModel): CircuitModel {
  return {
    ...circuit,
    resistors: circuit.resistors.map((r) => ({ ...r })),
    currentSources: circuit.currentSources.map((s) => ({ ...s })),
    dependentSources: circuit.dependentSources.map((d) => ({ ...d })),
  };
}
