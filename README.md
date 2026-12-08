# NodalLab — Circuit Solver

An interactive node-voltage circuit analysis workbench comparing **Gauss-Seidel iterative solving** (with SOR relaxation) against **Gauss-Jordan direct elimination**, complete with Kirchhoff's Current Law (KCL) verification, branch current analysis, and Tellegen's power conservation check.

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

---

## Modules

### Module 1 — Circuit Model & Node Equations
- Interactive SVG schematic and netlist editor for resistors, independent current sources, and voltage-controlled current sources (VCCS).
- Automatic construction of the nodal conductance matrix **G** and current injection vector **I** in **G · V = I**.
- Expanded symbolic and numeric KCL nodal equations, diagonal dominance inspection, and structural validation (floating nodes, invalid resistance values).

### Module 2 — Gauss-Seidel Iterative Solver
- Configurable stopping tolerance, maximum iterations, initial voltage guess vector, and Successive Over-Relaxation (SOR) factor (**ω**).
- Per-iteration substitution trace and full iteration table.
- Interactive convergence charts tracking nodal voltages and log-scale residual/step error across iterations.

### Module 3 — Validation & Interpretation
- Direct reference solver using **Gauss-Jordan elimination** with partial pivoting, complete step-by-step RREF tableau trace, and inverse matrix verification (**G · G⁻¹ = I**).
- Side-by-side comparison of Gauss-Seidel vs. Gauss-Jordan node voltages and absolute/relative errors.
- Branch voltage, branch current, and resistor/source power breakdown with KCL residual and **Tellegen's Theorem** power balance verification.
- Exportable analysis reports (Markdown and JSON).

---

## Built-In Circuit Presets

| Preset | Nodes | Highlights |
| --- | :---: | --- |
| **3-Node Resistive Bridge** | 3 | Classic bridge network with two current sources; strictly diagonally dominant with fast convergence. |
| **2-Node Coupled Divider** | 2 | Compact network with clean rational conductances for hand-checking KCL and row operations. |
| **4-Node Pi-Ladder Network** | 4 | Cascaded resistive ladder demonstrating accelerated convergence under over-relaxation (**ω > 1**). |
| **3-Node Active Transconductance** | 3 | Includes a VCCS (`gm`), producing an asymmetric **G** matrix to explore diagonal dominance and damping. |

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 20 or later

### Installation & Local Development

```bash
git clone https://github.com/karnatinikhil-sudo/Nodal-lab-circuit-solver.git
cd Nodal-lab-circuit-solver
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server on port `3000` |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run the numerical solver unit test suite |

---

## Project Structure

```text
├── .github/workflows/ci.yml        # GitHub Actions CI (lint, test, build)
├── index.html                      # Application entry HTML
├── src/
│   ├── App.tsx                     # Main workbench shell and module navigation
│   ├── components/
│   │   ├── CircuitSchematic.tsx    # Interactive SVG schematic renderer
│   │   ├── ConvergenceCharts.tsx   # Voltage trajectory & error convergence plots
│   │   ├── Module1CircuitModel.tsx # Module 1: Netlist, G·V=I matrix, KCL equations
│   │   ├── Module2GaussSeidel.tsx  # Module 2: Iterative solver, SOR & trace table
│   │   └── Module3Validation.tsx   # Module 3: Gauss-Jordan, KCL & power balance
│   └── solver/
│       ├── types.ts                # Core circuit and solver TypeScript types
│       ├── presets.ts              # Built-in resistive & active circuit models
│       ├── nodalAnalysis.ts        # G-matrix assembly, KCL equations, dominance check
│       ├── gaussSeidel.ts          # Gauss-Seidel / SOR iterative solver
│       ├── gaussJordan.ts          # Gauss-Jordan elimination & matrix inversion
│       ├── validation.ts           # KCL residuals, branch currents & power balance
│       ├── reportExport.ts         # Markdown & JSON report exporter
│       └── circuitSolver.test.ts   # Unit tests for numerical accuracy & invariants
└── vite.config.ts
```

---

## License

This project is licensed under the [MIT License](LICENSE).

Author: [@karnatinikhil-sudo](https://github.com/karnatinikhil-sudo)
