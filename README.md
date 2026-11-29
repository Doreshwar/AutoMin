# AutoMin — Interactive DFA Minimization Simulator (Group ID: [Fill Group ID])

## Overview
AutoMin is a lightweight, browser-based educational simulator for **Deterministic Finite Automaton (DFA) minimization** using **partition refinement**. It validates a user-defined complete DFA $M = (Q, \Sigma, \delta, q_0, F)$, removes unreachable states, performs step-by-step partition refinement with recorded snapshots and split justifications, constructs the minimal quotient DFA $M' = (Q', \Sigma, \delta', q_0', F')$, renders state-transition diagrams in SVG, and verifies language equivalence $L(M) = L(M')$ through dual string simulation.

## Supported Features
- **DFA Definition & Dynamic Transition Table**: Enter unique states $Q$, single-character alphabet symbols $\Sigma$, initial state $q_0$, final states $F$ (including $F = \emptyset$), and editable $\delta(q, a)$ matrix, or load built-in presets.
- **Strict Input Validation**: Rejects empty/duplicate states, invalid/duplicate/`ε`/multi-character alphabet symbols, $q_0 \notin Q$, $F \not\subseteq Q$, incomplete transition tables (no silent trap state), and unknown symbols in test strings.
- **Reachability Analysis**: Breadth-First Search (BFS) from $q_0$ identifies and removes unreachable states before partitioning, highlighting unreachable nodes in the original diagram.
- **Step-by-Step Partition Refinement**: Records every snapshot ($P_0, P_1, \dots$) until fixed-point stability, with `Previous Step`, `Next Step`, and `Show All Steps` controls.
- **SVG State Diagrams & Comparison**: Renders both $M$ and $M'$ with start arrows, double-circled accepting states, self-loops, curved bidirectional arcs, merged edge labels, equivalence classes, and state-count reduction percentage.
- **String Acceptance & Equivalence Testing**: Traces any string $w \in \Sigma^*$ (including empty string $\varepsilon$) on both $M$ and $M'$ and performs an automated bounded equivalence check across generated strings.

## Technology Stack and Dependencies
- **HTML5**: Input forms, transition tables, and structured output layout.
- **CSS3**: Clean responsive layout, step cards, status alerts, and tables.
- **JavaScript (ES6+, Vanilla)**: Validation, BFS reachability, partition refinement, step history, simulation, and DOM control (zero external frameworks or libraries).
- **SVG**: Programmatic rendering of state circles, accepting double circles, arrows, self-loops, and labels.
- **Node.js (v26.13.1 tested, built-in `assert` only)**: Optional CLI execution of automated unit tests (`TestCases/test_automin.js`); not required to run the simulator in a browser.

## Installation
No package installation or build step is required.
1. Clone or extract the `AutoMin` project folder (`SourceCode/`, `TestCases/`, `Screenshots/`, `Report/`, `README.md`).
2. Ensure a modern web browser (Chrome, Edge, or Firefox) is installed.
3. *(Optional, for automated CLI test execution)* Ensure Node.js is installed.

## How to Run
1. Open [SourceCode/index.html](SourceCode/index.html) directly in any modern web browser (double-click or `File -> Open`).
2. Select a preset from the **Preset** dropdown or enter custom $Q$, $\Sigma$, $q_0$, $F$, click **Update Transition Table**, fill in $\delta(q, a)$, and click **Minimize DFA**.
3. Use **Previous Step**, **Next Step**, or **Show All Steps** to inspect partition splits.
4. Enter any input string (or leave blank / click **Test ε (Empty)**) and click **Simulate String** to compare traces on $M$ and $M'$.

## Example
**Input DFA (Milestone 1 Example):**
- $Q = \{A, B, C, D\}$, $\Sigma = \{0, 1\}$, $q_0 = A$, $F = \{D\}$
- $\delta(A,0)=B, \delta(A,1)=C$; $\delta(B,0)=D, \delta(B,1)=A$; $\delta(C,0)=D, \delta(C,1)=A$; $\delta(D,0)=D, \delta(D,1)=A$.

**Output:**
- Reachable states: $\{A, B, C, D\}$ (0 unreachable)
- $P_0 = \{\{D\}, \{A, B, C\}\}$
- $P_1 = \{\{D\}, \{A\}, \{B, C\}\}$ (stable at $P_2$)
- Minimized states: $[D], [A], [BC]$ (4 states $\to$ 3 states, **25% reduction**)
- String `"0100"`: $M$ traces $A \to B \to A \to B \to D$ (**ACCEPTED**); $M'$ traces $[A] \to [BC] \to [A] \to [BC] \to [D]$ (**ACCEPTED**).

## Project Structure
```text
Project 2/
├── README.md                              # Project documentation & setup guide
├── SourceCode/
│   ├── index.html                         # Simulator entry point & UI layout
│   ├── styles.css                         # Minimal responsive styling
│   ├── dfa.js                             # Core DFA validation, BFS, minimization, simulation
│   ├── svg.js                             # Pure SVG state-transition diagram renderer
│   └── app.js                             # UI event wiring, presets, step navigation
├── TestCases/
│   ├── test_automin.js                    # Automated 18-case test suite (zero dependencies)
│   └── sample_inputs.json                 # Sample DFA JSON definitions & expected counts
├── Screenshots/
│   ├── 01_m1_all_steps.png                # Milestone 1 example with all refinement steps
│   ├── 02_full_simulator_m1.png           # Full simulator view & string trace
│   ├── 03_unreachable_validation_error.png# Unreachable state pruning & invalid symbol error
│   └── 04_multi_round_epsilon.png         # 2-round cascading split & ε simulation
└── Report/
    ├── AutoMin_Milestone2_Report.pdf      # Formatted A4 Technical Project Report
    └── report.html                        # HTML/CSS source used to render the PDF report
```

## Testing
Run the automated 18-case test suite (normal cases, boundary/edge cases, mathematical equivalence, and invalid input rejection):
```powershell
node TestCases/test_automin.js
```
**Expected Output:** All 18 test cases (`T01`–`T18`) print `[PASS]` and end with `Summary: 18/18 test cases passed.` (exit code `0`).

## Known Limitations and Troubleshooting
- **Scope**: Supports complete DFAs only; NFA, $\varepsilon$-NFA, regular expressions, PDA, and TM are outside scope. Incomplete DFAs are rejected with an error rather than assuming an implicit trap state.
- **Alphabet Symbols**: Restricted to unique single non-whitespace characters (excluding `ε`) so input strings parse unambiguously character-by-character.
- **Diagram Layout**: Uses a circular/elliptical layout; DFAs with more than 10 states may experience tight label spacing.

## Team Contributions and Acknowledgements
- **Aditya Raghav Soni (S24CSEU2139)**: Core partition refinement algorithm, step snapshots, and quotient DFA construction (`minimizeDFA`, `formatGroupName` in `SourceCode/dfa.js`).
- **Gaurish Singh Rana (S24CSEU2166)**: Formal 5-tuple input parsing, strict validation rules, and BFS reachability analysis (`parseAndValidateDFA`, `findReachableStates` in `SourceCode/dfa.js`).
- **Anushka Agnihotri (S24CSEU2090)**: Pure SVG state-transition diagram renderer, curved bidirectional edges, self-loop routing, and unreachable-state styling (`SourceCode/svg.js`).
- **Kommalapati Venkata Sai Gowtham (S24CSEU2175)**: Simulator UI structure, responsive layout styling, and editable transition-table interface (`SourceCode/index.html`, `SourceCode/styles.css`).
- **Samyak Jain (S24CSEU2626)**: UI controller, preset management, step navigation (`Previous Step` / `Next Step` / `Show All Steps`), and dual string simulation / equivalence verification (`SourceCode/app.js`, `simulateDFA`, `verifyEquivalence`).
- **Moulik Gaur (S24CSEU2132)**: Automated 18-case test suite, boundary & invalid-input edge cases, JFLAP cross-verification, screenshots, and technical documentation (`TestCases/`, `Screenshots/`, `Report/`, `README.md`).
- **References**: JFLAP Tutorials (`https://jflap.org/tutorial/frameindex.html`), Hopcroft & Ullman *Introduction to Automata Theory, Languages, and Computation*, MDN Web Docs (JavaScript & SVG).
