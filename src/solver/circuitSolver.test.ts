import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUIT_PRESETS, cloneCircuit } from './presets';
import { buildNodalSystem, computeKclResidualVector, infinityNorm } from './nodalAnalysis';
import { solveGaussSeidel } from './gaussSeidel';
import { solveGaussJordan } from './gaussJordan';
import { buildValidationSummary } from './validation';

test('2-Node Coupled Divider produces exact hand-calculated conductance matrix and solution', () => {
  const divider = CIRCUIT_PRESETS.find((p) => p.id === 'divider-2node')!;
  const system = buildNodalSystem(divider);

  assert.equal(system.validationErrors.length, 0);
  assert.equal(system.isSymmetric, true);
  assert.equal(system.isStrictlyDiagonallyDominant, true);
  assert.ok(Math.abs(system.G[0][0] - 0.75) < 1e-12);
  assert.ok(Math.abs(system.G[0][1] - -0.25) < 1e-12);
  assert.ok(Math.abs(system.G[1][0] - -0.25) < 1e-12);
  assert.ok(Math.abs(system.G[1][1] - 0.5) < 1e-12);
  assert.deepEqual(system.I, [6, 2]);

  const gj = solveGaussJordan(system);
  assert.equal(gj.success, true);
  assert.ok(Math.abs(gj.voltages[0] - 11.2) < 1e-10);
  assert.ok(Math.abs(gj.voltages[1] - 9.6) < 1e-10);

  const gs = solveGaussSeidel(system, {
    tolerance: 1e-8,
    maxIterations: 100,
    relaxation: 1.0,
    initialGuess: [0, 0],
    stoppingCriterion: 'absolute',
  });
  assert.equal(gs.status, 'converged');
  assert.ok(Math.abs(gs.finalVoltages[0] - 11.2) < 1e-7);
  assert.ok(Math.abs(gs.finalVoltages[1] - 9.6) < 1e-7);
});

test('All circuit presets satisfy KCL residuals and Tellegen energy conservation', () => {
  for (const preset of CIRCUIT_PRESETS) {
    const system = buildNodalSystem(preset);
    assert.equal(system.validationErrors.length, 0, `Preset ${preset.id} should be valid`);

    const gj = solveGaussJordan(system);
    assert.equal(gj.success, true, `Gauss-Jordan should succeed for ${preset.id}`);
    const gjRes = infinityNorm(computeKclResidualVector(system.G, system.I, gj.voltages));
    assert.ok(gjRes < 1e-11, `GJ KCL residual too large for ${preset.id}: ${gjRes}`);

    const gs = solveGaussSeidel(system, {
      tolerance: 1e-7,
      maxIterations: 200,
      relaxation: 1.0,
      initialGuess: Array(preset.nodeCount).fill(0),
      stoppingCriterion: 'absolute',
    });
    assert.equal(gs.status, 'converged', `GS should converge for ${preset.id}`);

    const summary = buildValidationSummary(preset, system, gs, gj, 1e-7);
    assert.equal(summary.powerBalancePass, true, `Power balance failed for ${preset.id}`);
    assert.ok(
      summary.powerBalanceError < 1e-9,
      `Power balance error too high for ${preset.id}: ${summary.powerBalanceError}`
    );
    assert.ok(
      summary.maxAbsVoltageDiff < 1e-5,
      `GS vs GJ mismatch for ${preset.id}: ${summary.maxAbsVoltageDiff}`
    );
  }
});

test('SOR over-relaxation converges faster than pure Gauss-Seidel on 4-node Pi-Ladder', () => {
  const ladder = CIRCUIT_PRESETS.find((p) => p.id === 'ladder-4node')!;
  const system = buildNodalSystem(ladder);

  const gsStandard = solveGaussSeidel(system, {
    tolerance: 1e-7,
    maxIterations: 200,
    relaxation: 1.0,
    initialGuess: [0, 0, 0, 0],
    stoppingCriterion: 'absolute',
  });

  const gsSor = solveGaussSeidel(system, {
    tolerance: 1e-7,
    maxIterations: 200,
    relaxation: 1.35,
    initialGuess: [0, 0, 0, 0],
    stoppingCriterion: 'absolute',
  });

  assert.equal(gsStandard.status, 'converged');
  assert.equal(gsSor.status, 'converged');
  assert.ok(
    gsSor.iterationCount < gsStandard.iterationCount,
    `Expected SOR (${gsSor.iterationCount}) to beat standard GS (${gsStandard.iterationCount})`
  );
});

test('Gauss-Seidel converges to identical solution from perturbed initial guess', () => {
  const bridge = CIRCUIT_PRESETS.find((p) => p.id === 'bridge-3node')!;
  const system = buildNodalSystem(bridge);

  const fromZero = solveGaussSeidel(system, {
    tolerance: 1e-7,
    maxIterations: 200,
    relaxation: 1.0,
    initialGuess: [0, 0, 0],
    stoppingCriterion: 'absolute',
  });

  const fromPerturbed = solveGaussSeidel(system, {
    tolerance: 1e-7,
    maxIterations: 200,
    relaxation: 1.0,
    initialGuess: [100, -50, 25],
    stoppingCriterion: 'absolute',
  });

  assert.equal(fromZero.status, 'converged');
  assert.equal(fromPerturbed.status, 'converged');
  for (let i = 0; i < bridge.nodeCount; i++) {
    assert.ok(Math.abs(fromZero.finalVoltages[i] - fromPerturbed.finalVoltages[i]) < 1e-6);
  }
});

test('Validation catches invalid resistor value and floating ungrounded node', () => {
  const broken = cloneCircuit(CIRCUIT_PRESETS[1]);
  broken.resistors[0].resistance = 0;
  const sysZeroR = buildNodalSystem(broken);
  assert.ok(sysZeroR.validationErrors.length > 0);

  const floating = cloneCircuit(CIRCUIT_PRESETS[1]);
  floating.resistors = floating.resistors.filter((r) => r.from !== 0 && r.to !== 0);
  const sysFloating = buildNodalSystem(floating);
  assert.ok(sysFloating.validationErrors.some((e) => e.includes('no resistive path to Ground')));
});

test('Active VCCS preset produces asymmetric G matrix and Gauss-Jordan inverse satisfies G * G^-1 = I', () => {
  const active = CIRCUIT_PRESETS.find((p) => p.id === 'active-3node')!;
  const system = buildNodalSystem(active);
  assert.equal(system.isSymmetric, false);

  const gj = solveGaussJordan(system);
  assert.equal(gj.success, true);
  assert.ok(gj.inverseG !== null);
  assert.ok(gj.conditionNumberInf !== null && gj.conditionNumberInf > 1);

  const n = system.nodeCount;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let k = 0; k < n; k++) {
        sum += system.G[i][k] * gj.inverseG![k][j];
      }
      const expected = i === j ? 1 : 0;
      assert.ok(Math.abs(sum - expected) < 1e-10);
    }
  }
});
