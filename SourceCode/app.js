/**
 * AutoMin UI Controller (app.js)
 *
 * Manages presets, dynamic transition-table editing, DFA minimization workflow,
 * step-by-step partition navigation, SVG diagram rendering, and dual string testing.
 */
(function () {
  "use strict";

  const DFA = window.AutoMinDFA;
  const SVG = window.AutoMinSVG;

  const PRESETS = {
    m1_example: {
      states: "A, B, C, D",
      alphabet: "0, 1",
      initialState: "A",
      finalStates: "D",
      transitions: {
        A: { "0": "B", "1": "C" },
        B: { "0": "D", "1": "A" },
        C: { "0": "D", "1": "A" },
        D: { "0": "D", "1": "A" }
      },
      sampleString: "0100"
    },
    unreachable: {
      states: "A, B, C, U1, U2",
      alphabet: "0, 1",
      initialState: "A",
      finalStates: "C, U2",
      transitions: {
        A: { "0": "B", "1": "A" },
        B: { "0": "C", "1": "A" },
        C: { "0": "C", "1": "C" },
        U1: { "0": "U2", "1": "U1" },
        U2: { "0": "U2", "1": "U2" }
      },
      sampleString: "001"
    },
    multi_step: {
      states: "A, B, C, D, E",
      alphabet: "0, 1",
      initialState: "B",
      finalStates: "E",
      transitions: {
        A: { "0": "A", "1": "A" },
        B: { "0": "D", "1": "A" },
        C: { "0": "E", "1": "D" },
        D: { "0": "E", "1": "C" },
        E: { "0": "E", "1": "E" }
      },
      sampleString: "00"
    },
    already_minimal: {
      states: "q0, q1, q2",
      alphabet: "0, 1",
      initialState: "q0",
      finalStates: "q2",
      transitions: {
        q0: { "0": "q1", "1": "q0" },
        q1: { "0": "q1", "1": "q2" },
        q2: { "0": "q1", "1": "q0" }
      },
      sampleString: "1001"
    },
    all_final: {
      states: "S0, S1, S2",
      alphabet: "a, b",
      initialState: "S0",
      finalStates: "S0, S1, S2",
      transitions: {
        S0: { a: "S1", b: "S2" },
        S1: { a: "S2", b: "S0" },
        S2: { a: "S0", b: "S1" }
      },
      sampleString: "abba"
    },
    empty_final: {
      states: "S0, S1",
      alphabet: "0, 1",
      initialState: "S0",
      finalStates: "",
      transitions: {
        S0: { "0": "S1", "1": "S0" },
        S1: { "0": "S0", "1": "S1" }
      },
      sampleString: "010"
    }
  };

  // DOM references
  const presetSelect = document.getElementById("preset-select");
  const inputStates = document.getElementById("input-states");
  const inputAlphabet = document.getElementById("input-alphabet");
  const inputInitial = document.getElementById("input-initial");
  const inputFinals = document.getElementById("input-finals");
  const inputTable = document.getElementById("input-transition-table");
  const errorBox = document.getElementById("error-box");
  const resultsArea = document.getElementById("results-area");

  const statOrig = document.getElementById("stat-orig");
  const statReach = document.getElementById("stat-reach");
  const statMin = document.getElementById("stat-min");
  const statReduction = document.getElementById("stat-reduction");
  const reachabilityBanner = document.getElementById("reachability-banner");

  const stepsContainer = document.getElementById("steps-container");
  const stepIndicator = document.getElementById("step-indicator");
  const btnPrevStep = document.getElementById("btn-prev-step");
  const btnNextStep = document.getElementById("btn-next-step");
  const btnAllSteps = document.getElementById("btn-all-steps");

  const origTuple = document.getElementById("orig-tuple");
  const minTuple = document.getElementById("min-tuple");
  const origSvg = document.getElementById("orig-svg");
  const minSvg = document.getElementById("min-svg");
  const origTable = document.getElementById("orig-table");
  const minTable = document.getElementById("min-table");
  const equivClassesBox = document.getElementById("equiv-classes-box");

  const inputTestString = document.getElementById("input-test-string");
  const stringError = document.getElementById("string-error");
  const stringResults = document.getElementById("string-results");
  const traceOrigPath = document.getElementById("trace-orig-path");
  const traceOrigStatus = document.getElementById("trace-orig-status");
  const traceMinPath = document.getElementById("trace-min-path");
  const traceMinStatus = document.getElementById("trace-min-status");
  const traceAgreement = document.getElementById("trace-agreement");
  const autoEquivSummary = document.getElementById("auto-equiv-summary");

  let lastResult = null;
  let currentStepIndex = 0;
  let showAllSteps = false;

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.add("hidden");
  }

  /**
   * Read existing transition cell values from the DOM table so rebuilding preserves entries.
   */
  function readTransitionInputs() {
    const tableData = {};
    const inputs = inputTable.querySelectorAll("input.trans-input");
    for (let i = 0; i < inputs.length; i++) {
      const inp = inputs[i];
      const state = inp.getAttribute("data-state");
      const sym = inp.getAttribute("data-sym");
      if (!tableData[state]) {
        tableData[state] = {};
      }
      tableData[state][sym] = inp.value.trim();
    }
    return tableData;
  }

  /**
   * Build the editable δ(q, a) input matrix from current Q and Σ fields.
   */
  function buildInputTransitionTable(seedTransitions) {
    clearError();
    let states;
    let alphabet;
    try {
      states = DFA.parseCommaList(inputStates.value, false);
      alphabet = DFA.parseCommaList(inputAlphabet.value, false);
    } catch (err) {
      showError(err.message);
      return false;
    }

    const existing = seedTransitions || readTransitionInputs();
    const thead = inputTable.querySelector("thead");
    const tbody = inputTable.querySelector("tbody");
    thead.innerHTML = "";
    tbody.innerHTML = "";

    const headRow = document.createElement("tr");
    const stateTh = document.createElement("th");
    stateTh.textContent = "State (q)";
    headRow.appendChild(stateTh);

    for (let j = 0; j < alphabet.length; j++) {
      const th = document.createElement("th");
      th.textContent = "δ(q, " + alphabet[j] + ")";
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);

    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      const tr = document.createElement("tr");
      const labelTd = document.createElement("td");
      labelTd.textContent = s;
      labelTd.style.fontWeight = "600";
      tr.appendChild(labelTd);

      for (let j = 0; j < alphabet.length; j++) {
        const sym = alphabet[j];
        const td = document.createElement("td");
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "trans-input";
        inp.setAttribute("data-state", s);
        inp.setAttribute("data-sym", sym);
        inp.value = (existing[s] && existing[s][sym]) ? existing[s][sym] : "";
        inp.placeholder = states[0];
        td.appendChild(inp);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    return true;
  }

  /**
   * Render a static read-only transition table for Original or Minimized DFA.
   */
  function renderStaticTable(tableEl, dfa) {
    tableEl.innerHTML = "";
    const finalSet = new Set(dfa.finalStates);

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    const headers = ["State"].concat(
      dfa.alphabet.map(function (a) { return "δ(q, " + a + ")"; })
    ).concat(["Final?"]);
    for (let i = 0; i < headers.length; i++) {
      const th = document.createElement("th");
      th.textContent = headers[i];
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    tableEl.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (let i = 0; i < dfa.states.length; i++) {
      const s = dfa.states[i];
      const tr = document.createElement("tr");

      const stateTd = document.createElement("td");
      stateTd.textContent = (s === dfa.initialState ? "→ " : "") + s;
      stateTd.style.fontWeight = "600";
      tr.appendChild(stateTd);

      for (let j = 0; j < dfa.alphabet.length; j++) {
        const sym = dfa.alphabet[j];
        const td = document.createElement("td");
        td.textContent = dfa.transitions[s][sym];
        tr.appendChild(td);
      }

      const finalTd = document.createElement("td");
      finalTd.textContent = finalSet.has(s) ? "Yes" : "No";
      tr.appendChild(finalTd);

      tbody.appendChild(tr);
    }
    tableEl.appendChild(tbody);
  }

  /**
   * Render partition refinement steps according to current navigation state.
   */
  function renderSteps() {
    if (!lastResult) {
      return;
    }
    const steps = lastResult.steps;
    stepsContainer.innerHTML = "";

    const indicesToRender = showAllSteps
      ? steps.map(function (_, idx) { return idx; })
      : [currentStepIndex];

    for (let i = 0; i < indicesToRender.length; i++) {
      const step = steps[indicesToRender[i]];
      const card = document.createElement("div");
      card.className = "step-card" + (step.isStable ? " stable" : "");

      const title = document.createElement("div");
      title.className = "step-title";
      title.textContent = "Step " + step.stepNumber + ": " + step.title;
      card.appendChild(title);

      const exp = document.createElement("p");
      exp.style.margin = "0 0 6px";
      exp.textContent = step.explanation;
      card.appendChild(exp);

      const groupsRow = document.createElement("div");
      groupsRow.className = "partition-groups";
      for (let g = 0; g < step.partition.length; g++) {
        const pill = document.createElement("span");
        pill.className = "group-pill";
        pill.textContent = "G" + (g + 1) + ": {" + step.partition[g].join(", ") + "}";
        groupsRow.appendChild(pill);
      }
      card.appendChild(groupsRow);

      if (step.details.length > 0) {
        const ul = document.createElement("ul");
        ul.className = "detail-list";
        for (let d = 0; d < step.details.length; d++) {
          const li = document.createElement("li");
          li.textContent = step.details[d];
          ul.appendChild(li);
        }
        card.appendChild(ul);
      }
      stepsContainer.appendChild(card);
    }

    stepIndicator.textContent = showAllSteps
      ? "All " + steps.length + " Steps"
      : "Step " + (currentStepIndex + 1) + " / " + steps.length;

    btnPrevStep.disabled = showAllSteps || currentStepIndex === 0;
    btnNextStep.disabled = showAllSteps || currentStepIndex >= steps.length - 1;
    btnAllSteps.textContent = showAllSteps ? "Single Step View" : "Show All Steps";
  }

  /**
   * Run validation + minimization and update all output sections.
   */
  function runMinimization() {
    clearError();
    const rawDfa = {
      states: inputStates.value,
      alphabet: inputAlphabet.value,
      initialState: inputInitial.value,
      finalStates: inputFinals.value,
      transitions: readTransitionInputs()
    };

    try {
      lastResult = DFA.minimizeDFA(rawDfa);
    } catch (err) {
      lastResult = null;
      resultsArea.classList.add("hidden");
      showError(err.message);
      return;
    }

    resultsArea.classList.remove("hidden");
    const stats = lastResult.stats;
    statOrig.textContent = String(stats.originalCount);
    statReach.textContent = String(stats.reachableCount);
    statMin.textContent = String(stats.minimizedCount);
    statReduction.textContent = stats.reductionPercent + "%";

    if (lastResult.unreachableStates.length > 0) {
      reachabilityBanner.textContent =
        "Reachability analysis removed unreachable state(s): {" +
        lastResult.unreachableStates.join(", ") + "}.";
    } else {
      reachabilityBanner.textContent =
        "Reachability analysis: All " + stats.reachableCount +
        " state(s) are reachable from " + lastResult.originalDfa.initialState + ".";
    }

    // Reset step navigation
    currentStepIndex = 0;
    showAllSteps = false;
    renderSteps();

    // Render Original & Minimized DFAs
    const orig = lastResult.originalDfa;
    const min = lastResult.minimizedDfa;

    origTuple.textContent =
      "Q = {" + orig.states.join(", ") + "}, Σ = {" + orig.alphabet.join(", ") +
      "}, q₀ = " + orig.initialState + ", F = {" +
      (orig.finalStates.length ? orig.finalStates.join(", ") : "∅") + "}";

    minTuple.textContent =
      "Q′ = {" + min.states.join(", ") + "}, Σ = {" + min.alphabet.join(", ") +
      "}, q₀′ = " + min.initialState + ", F′ = {" +
      (min.finalStates.length ? min.finalStates.join(", ") : "∅") + "}";

    SVG.renderDFA(origSvg, orig, { unreachableStates: lastResult.unreachableStates });
    SVG.renderDFA(minSvg, min);

    renderStaticTable(origTable, orig);
    renderStaticTable(minTable, min);

    equivClassesBox.innerHTML =
      "<strong>Equivalence Classes:</strong> " +
      lastResult.equivalenceClasses
        .map(function (c) { return c.name + " = {" + c.states.join(", ") + "}"; })
        .join(" | ");

    // Run bounded equivalence verification L(M) = L(M')
    const equiv = DFA.verifyEquivalence(orig, min, 5);
    autoEquivSummary.textContent = equiv.allMatched
      ? "Automated Equivalence Check: Verified L(M) = L(M′) across " +
        equiv.testedCount + " strings (including ε)."
      : "Equivalence Check Mismatch detected on " + equiv.mismatches.length + " string(s)!";

    runStringTest(inputTestString.value);
  }

  /**
   * Format a simulation trace as q0 --(a)--> q1 --(b)--> q2.
   */
  function formatTrace(sim) {
    if (sim.steps.length === 0) {
      return sim.finalState + " (no transitions; ε input)";
    }
    let out = sim.visitedStates[0];
    for (let i = 0; i < sim.steps.length; i++) {
      out += " —(" + sim.steps[i].symbol + ")→ " + sim.steps[i].to;
    }
    return out;
  }

  /**
   * Simulate a string on both M and M′ and display results or validation errors.
   */
  function runStringTest(rawInput) {
    if (!lastResult) {
      return;
    }
    stringError.classList.add("hidden");
    stringError.textContent = "";

    try {
      const simOrig = DFA.simulateDFA(lastResult.originalDfa, rawInput);
      const simMin = DFA.simulateDFA(lastResult.minimizedDfa, rawInput);

      stringResults.classList.remove("hidden");
      const displayStr = simOrig.isEmpty ? "ε (empty string)" : '"' + rawInput + '"';

      traceOrigPath.textContent = "Input " + displayStr + ": " + formatTrace(simOrig);
      traceOrigStatus.textContent =
        (simOrig.accepted ? "ACCEPTED" : "REJECTED") + " (Final state: " + simOrig.finalState + ")";
      traceOrigStatus.className = "trace-status " + (simOrig.accepted ? "status-accept" : "status-reject");

      traceMinPath.textContent = "Input " + displayStr + ": " + formatTrace(simMin);
      traceMinStatus.textContent =
        (simMin.accepted ? "ACCEPTED" : "REJECTED") + " (Final state: " + simMin.finalState + ")";
      traceMinStatus.className = "trace-status " + (simMin.accepted ? "status-accept" : "status-reject");

      if (simOrig.accepted === simMin.accepted) {
        traceAgreement.className = "alert alert-success";
        traceAgreement.textContent =
          "Consistent result: Both M and M′ " +
          (simOrig.accepted ? "ACCEPT " : "REJECT ") + displayStr + ".";
      } else {
        traceAgreement.className = "alert alert-error";
        traceAgreement.textContent = "Inconsistency detected between M and M′!";
      }
    } catch (err) {
      stringResults.classList.add("hidden");
      stringError.textContent = err.message;
      stringError.classList.remove("hidden");
    }
  }

  /**
   * Load a preset DFA definition into the form and run minimization.
   */
  function loadPreset(key) {
    const preset = PRESETS[key];
    if (!preset) {
      return;
    }
    inputStates.value = preset.states;
    inputAlphabet.value = preset.alphabet;
    inputInitial.value = preset.initialState;
    inputFinals.value = preset.finalStates;
    inputTestString.value = preset.sampleString;
    buildInputTransitionTable(preset.transitions);
    runMinimization();
  }

  // Event listeners
  document.getElementById("btn-build-table").addEventListener("click", function () {
    buildInputTransitionTable();
  });

  document.getElementById("btn-minimize").addEventListener("click", runMinimization);

  document.getElementById("btn-reset").addEventListener("click", function () {
    presetSelect.value = "m1_example";
    loadPreset("m1_example");
  });

  presetSelect.addEventListener("change", function () {
    loadPreset(presetSelect.value);
  });

  btnPrevStep.addEventListener("click", function () {
    if (currentStepIndex > 0) {
      currentStepIndex--;
      renderSteps();
    }
  });

  btnNextStep.addEventListener("click", function () {
    if (lastResult && currentStepIndex < lastResult.steps.length - 1) {
      currentStepIndex++;
      renderSteps();
    }
  });

  btnAllSteps.addEventListener("click", function () {
    showAllSteps = !showAllSteps;
    renderSteps();
  });

  document.getElementById("btn-test-string").addEventListener("click", function () {
    runStringTest(inputTestString.value);
  });

  document.getElementById("btn-test-epsilon").addEventListener("click", function () {
    inputTestString.value = "";
    runStringTest("");
  });

  // Initialize with Milestone 1 example (or optional URL query parameters)
  const params = new URLSearchParams(window.location.search);
  const initialPreset = params.get("preset") || "m1_example";
  if (PRESETS[initialPreset]) {
    presetSelect.value = initialPreset;
  }
  loadPreset(PRESETS[initialPreset] ? initialPreset : "m1_example");
  if (params.get("allSteps") === "1") {
    showAllSteps = true;
    renderSteps();
  }
  if (params.has("test")) {
    inputTestString.value = params.get("test");
    runStringTest(params.get("test"));
  }
})();
