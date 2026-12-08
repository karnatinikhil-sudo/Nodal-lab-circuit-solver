/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { CIRCUIT_PRESETS, cloneCircuit } from './solver/presets';
import { buildNodalSystem } from './solver/nodalAnalysis';
import { solveGaussSeidel } from './solver/gaussSeidel';
import { solveGaussJordan } from './solver/gaussJordan';
import { buildValidationSummary } from './solver/validation';
import { generateFullReportText } from './solver/reportExport';
import { CircuitModel, GaussSeidelConfig } from './solver/types';
import { Module1CircuitModel } from './components/Module1CircuitModel';
import { Module2GaussSeidel } from './components/Module2GaussSeidel';
import { Module3Validation } from './components/Module3Validation';

type ActiveModule = 'module1' | 'module2' | 'module3';

const MODULES: { id: ActiveModule; label: string; shortLabel: string }[] = [
  { id: 'module1', label: 'Module 1: Circuit Model', shortLabel: '1. Circuit Model' },
  { id: 'module2', label: 'Module 2: Gauss-Seidel', shortLabel: '2. Gauss-Seidel' },
  { id: 'module3', label: 'Module 3: Validation', shortLabel: '3. Validation' },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('module1');
  const [activePresetId, setActivePresetId] = useState<string>(CIRCUIT_PRESETS[0].id);
  const [circuit, setCircuit] = useState<CircuitModel>(() => cloneCircuit(CIRCUIT_PRESETS[0]));

  const [gsConfig, setGsConfig] = useState<GaussSeidelConfig>({
    tolerance: 1e-6,
    maxIterations: 100,
    relaxation: 1.0,
    initialGuess: Array(CIRCUIT_PRESETS[0].nodeCount).fill(0),
    stoppingCriterion: 'absolute',
  });

  const nodalSystem = useMemo(() => buildNodalSystem(circuit), [circuit]);

  const gsResult = useMemo(
    () => solveGaussSeidel(nodalSystem, gsConfig),
    [nodalSystem, gsConfig]
  );

  const gjResult = useMemo(() => solveGaussJordan(nodalSystem), [nodalSystem]);

  const validationSummary = useMemo(
    () =>
      buildValidationSummary(
        circuit,
        nodalSystem,
        gsResult,
        gjResult,
        gsConfig.tolerance
      ),
    [circuit, nodalSystem, gsResult, gjResult, gsConfig.tolerance]
  );

  const handleSelectPreset = (presetId: string) => {
    const found = CIRCUIT_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(presetId);
    setCircuit(cloneCircuit(found));
    setGsConfig((prev) => ({
      ...prev,
      initialGuess: Array(found.nodeCount).fill(0),
    }));
  };

  const handleResetPreset = () => {
    handleSelectPreset(activePresetId);
  };

  const handleChangeNodeCount = (newCount: number) => {
    setCircuit((prev) => {
      const clampedResistors = prev.resistors.filter(
        (r) => r.from <= newCount && r.to <= newCount
      );
      const clampedSources = prev.currentSources.filter(
        (s) => s.from <= newCount && s.to <= newCount
      );
      const clampedDependent = prev.dependentSources.filter(
        (d) =>
          d.from <= newCount &&
          d.to <= newCount &&
          d.ctrlPos <= newCount &&
          d.ctrlNeg <= newCount
      );

      const nextResistors = [...clampedResistors];
      if (newCount > prev.nodeCount) {
        let rCounter = nextResistors.length + 1;
        for (let n = prev.nodeCount + 1; n <= newCount; n++) {
          nextResistors.push({
            id: `r-auto-gnd-${n}-${Date.now()}`,
            label: `R${rCounter++}`,
            from: n,
            to: 0,
            resistance: 5,
          });
          nextResistors.push({
            id: `r-auto-link-${n}-${Date.now()}`,
            label: `R${rCounter++}`,
            from: n - 1,
            to: n,
            resistance: 4,
          });
        }
      }

      return {
        ...prev,
        name: `Custom ${newCount}-Node Circuit`,
        nodeCount: newCount,
        resistors: nextResistors,
        currentSources: clampedSources,
        dependentSources: clampedDependent,
      };
    });

    setGsConfig((prev) => ({
      ...prev,
      initialGuess: Array.from({ length: newCount }, (_, i) => prev.initialGuess[i] ?? 0),
    }));
  };

  const handleUpdateResistor = (
    id: string,
    patch: { from?: number; to?: number; resistance?: number }
  ) => {
    setCircuit((prev) => ({
      ...prev,
      resistors: prev.resistors.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleAddResistor = (from: number, to: number, resistance: number) => {
    setCircuit((prev) => {
      const nextIdx = prev.resistors.length + 1;
      return {
        ...prev,
        resistors: [
          ...prev.resistors,
          {
            id: `r-${Date.now()}-${nextIdx}`,
            label: `R${nextIdx}`,
            from,
            to,
            resistance,
          },
        ],
      };
    });
  };

  const handleDeleteResistor = (id: string) => {
    setCircuit((prev) => ({
      ...prev,
      resistors: prev.resistors.filter((r) => r.id !== id),
    }));
  };

  const handleUpdateSource = (
    id: string,
    patch: { from?: number; to?: number; current?: number }
  ) => {
    setCircuit((prev) => ({
      ...prev,
      currentSources: prev.currentSources.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
  };

  const handleAddSource = (from: number, to: number, current: number) => {
    setCircuit((prev) => {
      const nextIdx = prev.currentSources.length + 1;
      return {
        ...prev,
        currentSources: [
          ...prev.currentSources,
          {
            id: `is-${Date.now()}-${nextIdx}`,
            label: `Is${nextIdx}`,
            from,
            to,
            current,
          },
        ],
      };
    });
  };

  const handleDeleteSource = (id: string) => {
    setCircuit((prev) => ({
      ...prev,
      currentSources: prev.currentSources.filter((s) => s.id !== id),
    }));
  };

  const handleUpdateVccs = (id: string, gm: number) => {
    setCircuit((prev) => ({
      ...prev,
      dependentSources: prev.dependentSources.map((d) =>
        d.id === id ? { ...d, gm } : d
      ),
    }));
  };

  const handleUpdateGsConfig = (patch: Partial<GaussSeidelConfig>) => {
    setGsConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleExportReport = () => {
    const content = generateFullReportText(
      circuit,
      nodalSystem,
      gsConfig,
      gsResult,
      gjResult,
      validationSummary
    );
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `circuit-solver-report-${circuit.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveModule('module1')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            NodalLab
          </button>

          <nav
            aria-label="Circuit Solver Modules"
            className="hidden md:flex items-center gap-7 h-full"
          >
            {MODULES.map((mod) => {
              const isActive = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setActiveModule(mod.id)}
                  className={`h-full inline-flex items-center text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-blue-700 text-blue-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {mod.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Report
            </button>
          </div>
        </div>
      </header>

      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2">
        <nav
          aria-label="Mobile Module Navigation"
          className="flex items-center gap-1.5 overflow-x-auto"
        >
          {MODULES.map((mod) => {
            const isActive = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setActiveModule(mod.id)}
                className={`px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {mod.shortLabel}
              </button>
            );
          })}
        </nav>
      </div>

      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeModule === 'module1' && (
          <Module1CircuitModel
            circuit={circuit}
            activePresetId={activePresetId}
            system={nodalSystem}
            onSelectPreset={handleSelectPreset}
            onResetPreset={handleResetPreset}
            onChangeNodeCount={handleChangeNodeCount}
            onUpdateResistor={handleUpdateResistor}
            onAddResistor={handleAddResistor}
            onDeleteResistor={handleDeleteResistor}
            onUpdateSource={handleUpdateSource}
            onAddSource={handleAddSource}
            onDeleteSource={handleDeleteSource}
            onUpdateVccs={handleUpdateVccs}
            onProceedToModule2={() => setActiveModule('module2')}
          />
        )}

        {activeModule === 'module2' && (
          <Module2GaussSeidel
            circuitName={circuit.name}
            system={nodalSystem}
            config={gsConfig}
            gsResult={gsResult}
            gjResult={gjResult}
            onUpdateConfig={handleUpdateGsConfig}
            onProceedToModule3={() => setActiveModule('module3')}
          />
        )}

        {activeModule === 'module3' && (
          <Module3Validation
            circuit={circuit}
            system={nodalSystem}
            gsConfig={gsConfig}
            gsResult={gsResult}
            gjResult={gjResult}
            validation={validationSummary}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            NodalLab · Node-Voltage Circuit Analysis by Gauss-Seidel &amp; Gauss-Jordan
          </span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveModule('module1')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Circuit Model
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('module2')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Gauss-Seidel
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('module3')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Validation
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
