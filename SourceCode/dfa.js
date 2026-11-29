/**
 * AutoMin Core DFA Engine (dfa.js)
 *
 * Implements formal DFA parsing, validation, reachability analysis,
 * partition-refinement minimization with step snapshots, minimized DFA
 * construction, and string simulation / equivalence verification.
 *
 * Assumptions:
 * - Only complete DFAs are accepted; missing transitions are rejected rather
 *   than silently routed to an implicit trap state.
 * - Alphabet symbols are unique single non-whitespace characters (excluding 'ε')
 *   so arbitrary input strings can be tokenized unambiguously character-by-character.
 * - An empty input string "" represents ε (epsilon).
 */
(function (root) {
  "use strict";

  /**
   * Split a comma-separated string into trimmed tokens.
   *
   * @param {string} raw - Comma-separated input text.
   * @param {boolean} allowEmptyList - Whether a completely blank string returns [].
   * @returns {string[]} Array of non-empty trimmed tokens.
   * @throws {Error} If an empty token appears between commas (e.g., "A, , B").
   */
  function parseCommaList(raw, allowEmptyList) {
    if (typeof raw !== "string") {
      throw new Error("Input must be a text string.");
    }
    const trimmed = raw.trim();
    if (trimmed === "") {
      if (allowEmptyList) {
        return [];
      }
      throw new Error("Input list cannot be empty.");
    }
    const parts = trimmed.split(",").map(function (s) {
      return s.trim();
    });
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] === "") {
        throw new Error("Empty item found in comma-separated list.");
      }
    }
    return parts;
  }

  /**
   * Parse and validate a formal DFA definition M = (Q, Σ, δ, q0, F).
   *
   * @param {Object} rawDfa
   * @param {string|string[]} rawDfa.states - State identifiers Q.
   * @param {string|string[]} rawDfa.alphabet - Alphabet symbols Σ.
   * @param {string} rawDfa.initialState - Start state q0.
   * @param {string|string[]} rawDfa.finalStates - Accepting states F (may be empty).
   * @param {Object<string, Object<string, string>>} rawDfa.transitions - δ(q, a) table.
   * @returns {{states: string[], alphabet: string[], initialState: string, finalStates: string[], transitions: Object}}
   * @throws {Error} Descriptive validation error if any component of M is invalid.
   */
  function parseAndValidateDFA(rawDfa) {
    if (!rawDfa || typeof rawDfa !== "object") {
      throw new Error("DFA definition is missing.");
    }

    // 1. Validate states Q (finite, non-empty, unique names)
    const states = Array.isArray(rawDfa.states)
      ? rawDfa.states.map(function (s) { return String(s).trim(); })
      : parseCommaList(String(rawDfa.states || ""), false);

    if (states.length === 0) {
      throw new Error("State set Q cannot be empty.");
    }
    const stateSet = new Set();
    for (let i = 0; i < states.length; i++) {
      if (states[i] === "") {
        throw new Error("State names cannot be blank.");
      }
      if (stateSet.has(states[i])) {
        throw new Error("Duplicate state name '" + states[i] + "' in Q.");
      }
      stateSet.add(states[i]);
    }

    // 2. Validate alphabet Σ (non-empty, unique single characters, not 'ε')
    const alphabet = Array.isArray(rawDfa.alphabet)
      ? rawDfa.alphabet.map(function (a) { return String(a).trim(); })
      : parseCommaList(String(rawDfa.alphabet || ""), false);

    if (alphabet.length === 0) {
      throw new Error("Alphabet Σ cannot be empty.");
    }
    const alphabetSet = new Set();
    for (let i = 0; i < alphabet.length; i++) {
      const sym = alphabet[i];
      if (sym.length !== 1 || /\s/.test(sym)) {
        throw new Error(
          "Alphabet symbol '" + sym + "' must be a single non-whitespace character."
        );
      }
      if (sym === "ε") {
        throw new Error("Symbol 'ε' is reserved for the empty string and cannot be in Σ.");
      }
      if (alphabetSet.has(sym)) {
        throw new Error("Duplicate alphabet symbol '" + sym + "' in Σ.");
      }
      alphabetSet.add(sym);
    }

    // 3. Validate initial state q0 ∈ Q
    const initialState = String(rawDfa.initialState || "").trim();
    if (initialState === "") {
      throw new Error("Initial state q0 is required.");
    }
    if (!stateSet.has(initialState)) {
      throw new Error("Initial state '" + initialState + "' is not in Q.");
    }

    // 4. Validate final states F ⊆ Q (empty F is valid and represents L(M) = ∅)
    const rawFinal = Array.isArray(rawDfa.finalStates)
      ? rawDfa.finalStates.map(function (f) { return String(f).trim(); })
      : parseCommaList(String(rawDfa.finalStates || ""), true);

    const finalStates = [];
    const finalSet = new Set();
    for (let i = 0; i < rawFinal.length; i++) {
      const f = rawFinal[i];
      if (!stateSet.has(f)) {
        throw new Error("Final state '" + f + "' is not in Q.");
      }
      if (!finalSet.has(f)) {
        finalSet.add(f);
        finalStates.push(f);
      }
    }

    // 5. Validate complete transition function δ: Q × Σ → Q
    const rawTransitions = rawDfa.transitions;
    if (!rawTransitions || typeof rawTransitions !== "object") {
      throw new Error("Transition table δ is missing.");
    }
    const transitions = {};
    for (let i = 0; i < states.length; i++) {
      const state = states[i];
      const row = rawTransitions[state];
      if (!row || typeof row !== "object") {
        throw new Error("Missing transition row for state '" + state + "'.");
      }
      transitions[state] = {};
      for (let j = 0; j < alphabet.length; j++) {
        const sym = alphabet[j];
        const target = row[sym] !== undefined && row[sym] !== null
          ? String(row[sym]).trim()
          : "";
        if (target === "") {
          throw new Error(
            "Missing transition δ(" + state + ", " + sym + "). Complete DFAs require all transitions."
          );
        }
        if (!stateSet.has(target)) {
          throw new Error(
            "Invalid transition target '" + target + "' for δ(" + state + ", " + sym + "): state not in Q."
          );
        }
        transitions[state][sym] = target;
      }
    }

    return {
      states: states,
      alphabet: alphabet,
      initialState: initialState,
      finalStates: finalStates,
      transitions: transitions
    };
  }

  /**
   * Perform Breadth-First Search (BFS) from q0 to identify reachable and unreachable states.
   *
   * @param {Object} dfa - Validated DFA object.
   * @returns {{reachable: string[], unreachable: string[]}} Partition of Q preserving declaration order.
   */
  function findReachableStates(dfa) {
    const visited = new Set([dfa.initialState]);
    const queue = [dfa.initialState];

    while (queue.length > 0) {
      const current = queue.shift();
      for (let i = 0; i < dfa.alphabet.length; i++) {
        const sym = dfa.alphabet[i];
        const next = dfa.transitions[current][sym];
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    const reachable = [];
    const unreachable = [];
    for (let i = 0; i < dfa.states.length; i++) {
      const s = dfa.states[i];
      if (visited.has(s)) {
        reachable.push(s);
      } else {
        unreachable.push(s);
      }
    }
    return { reachable: reachable, unreachable: unreachable };
  }

  /**
   * Format a group of equivalent states into a canonical quotient state label.
   * Single-character state names merge compactly as [BC]; multi-character names
   * join with commas as [q1, q2].
   *
   * @param {string[]} group - Non-empty array of state names in an equivalence class.
   * @returns {string} Formatted quotient state name.
   */
  function formatGroupName(group) {
    const allSingleChar = group.every(function (s) {
      return s.length === 1;
    });
    return "[" + group.join(allSingleChar ? "" : ", ") + "]";
  }

  /**
   * Format a partition (array of state groups) as a readable mathematical string.
   *
   * @param {string[][]} partition
   * @returns {string}
   */
  function formatPartition(partition) {
    return (
      "{ " +
      partition
        .map(function (g) {
          return "{" + g.join(", ") + "}";
        })
        .join(", ") +
      " }"
    );
  }

  /**
   * Minimize a validated complete DFA using Hopcroft / Moore-style partition refinement.
   * Records every intermediate partition snapshot and split justification for educational display.
   *
   * @param {Object} rawDfa - Raw or validated DFA object.
   * @returns {Object} Full minimization result including reachability, steps, minimizedDfa, equivalenceClasses, stats.
   */
  function minimizeDFA(rawDfa) {
    const dfa = parseAndValidateDFA(rawDfa);
    const reachability = findReachableStates(dfa);
    const reachable = reachability.reachable;
    const unreachable = reachability.unreachable;
    const finalSet = new Set(dfa.finalStates);

    // Step 0: Initial 0-equivalence partition P0 = {F_reach, Q_reach \ F_reach}
    const reachableFinals = reachable.filter(function (s) {
      return finalSet.has(s);
    });
    const reachableNonFinals = reachable.filter(function (s) {
      return !finalSet.has(s);
    });

    let partition = [];
    if (reachableFinals.length > 0) {
      partition.push(reachableFinals);
    }
    if (reachableNonFinals.length > 0) {
      partition.push(reachableNonFinals);
    }

    const steps = [];
    const unreachableNote =
      unreachable.length > 0
        ? "Removed unreachable state(s): {" + unreachable.join(", ") + "}. "
        : "All " + reachable.length + " state(s) are reachable from " + dfa.initialState + ". ";

    steps.push({
      stepNumber: 0,
      title: "Initial Partition P₀ (0-Equivalence)",
      partition: partition.map(function (g) { return g.slice(); }),
      changed: false,
      isStable: false,
      explanation:
        unreachableNote +
        "Separated reachable states into final (" +
        (reachableFinals.length ? "{" + reachableFinals.join(", ") + "}" : "∅") +
        ") and non-final (" +
        (reachableNonFinals.length ? "{" + reachableNonFinals.join(", ") + "}" : "∅") +
        ") groups.",
      details: []
    });

    // Iterative partition refinement until fixed point (changed === false)
    let iteration = 1;
    while (true) {
      // Map each reachable state to its current group index in P
      const groupIndexOf = {};
      for (let gIdx = 0; gIdx < partition.length; gIdx++) {
        for (let k = 0; k < partition[gIdx].length; k++) {
          groupIndexOf[partition[gIdx][k]] = gIdx;
        }
      }

      const nextPartition = [];
      let changed = false;
      const details = [];

      for (let gIdx = 0; gIdx < partition.length; gIdx++) {
        const group = partition[gIdx];
        if (group.length === 1) {
          nextPartition.push(group.slice());
          details.push(
            "Group {" + group[0] + "} is a singleton and cannot be split."
          );
          continue;
        }

        // Bucket states in this group by their transition-destination group signature
        const buckets = new Map();
        const stateSignatures = [];

        for (let k = 0; k < group.length; k++) {
          const state = group[k];
          const destIndices = [];
          const destLabels = [];
          for (let aIdx = 0; aIdx < dfa.alphabet.length; aIdx++) {
            const sym = dfa.alphabet[aIdx];
            const target = dfa.transitions[state][sym];
            const targetGroupIdx = groupIndexOf[target];
            destIndices.push(targetGroupIdx);
            destLabels.push(
              "δ(" + state + "," + sym + ")=" + target + "∈G" + (targetGroupIdx + 1)
            );
          }
          const sigKey = destIndices.join("|");
          if (!buckets.has(sigKey)) {
            buckets.set(sigKey, []);
          }
          buckets.get(sigKey).push(state);
          stateSignatures.push(state + ": [" + destLabels.join(", ") + "]");
        }

        const subGroups = Array.from(buckets.values());
        for (let sIdx = 0; sIdx < subGroups.length; sIdx++) {
          nextPartition.push(subGroups[sIdx]);
        }

        if (subGroups.length > 1) {
          changed = true;
          details.push(
            "Group {" + group.join(", ") + "} split into " +
              subGroups.map(function (sg) { return "{" + sg.join(", ") + "}"; }).join(" and ") +
              " (" + stateSignatures.join("; ") + ")."
          );
        } else {
          details.push(
            "Group {" + group.join(", ") + "} remained intact (" + stateSignatures.join("; ") + ")."
          );
        }
      }

      steps.push({
        stepNumber: iteration,
        title: changed
          ? "Refinement P" + iteration + " (" + iteration + "-Equivalence)"
          : "Fixed-Point Check P" + iteration + " (Stable)",
        partition: nextPartition.map(function (g) { return g.slice(); }),
        changed: changed,
        isStable: !changed,
        explanation: changed
          ? "Refined partitions based on transition signatures across Σ = {" +
            dfa.alphabet.join(", ") + "}."
          : "No group split during this pass. Partition " +
            formatPartition(nextPartition) + " is stable.",
        details: details
      });

      partition = nextPartition;
      if (!changed) {
        break;
      }
      iteration++;
    }

    // Construct minimized DFA M' = (Q', Σ, δ', q0', F')
    const stateToClassName = {};
    const equivalenceClasses = [];

    for (let gIdx = 0; gIdx < partition.length; gIdx++) {
      const group = partition[gIdx];
      const className = formatGroupName(group);
      for (let k = 0; k < group.length; k++) {
        stateToClassName[group[k]] = className;
      }
      equivalenceClasses.push({
        name: className,
        states: group.slice(),
        isInitial: group.indexOf(dfa.initialState) !== -1,
        isFinal: finalSet.has(group[0])
      });
    }

    const minStates = equivalenceClasses.map(function (c) { return c.name; });
    const minInitial = stateToClassName[dfa.initialState];
    const minFinals = equivalenceClasses
      .filter(function (c) { return c.isFinal; })
      .map(function (c) { return c.name; });

    const minTransitions = {};
    for (let i = 0; i < equivalenceClasses.length; i++) {
      const cls = equivalenceClasses[i];
      const rep = cls.states[0]; // All states in cls share identical target classes
      minTransitions[cls.name] = {};
      for (let j = 0; j < dfa.alphabet.length; j++) {
        const sym = dfa.alphabet[j];
        const origTarget = dfa.transitions[rep][sym];
        minTransitions[cls.name][sym] = stateToClassName[origTarget];
      }
    }

    const minimizedDfa = {
      states: minStates,
      alphabet: dfa.alphabet.slice(),
      initialState: minInitial,
      finalStates: minFinals,
      transitions: minTransitions
    };

    const origCount = dfa.states.length;
    const minCount = minimizedDfa.states.length;
    const reductionPercent = origCount > 0
      ? Math.round(((origCount - minCount) / origCount) * 1000) / 10
      : 0;

    return {
      originalDfa: dfa,
      reachableStates: reachable,
      unreachableStates: unreachable,
      steps: steps,
      finalPartition: partition,
      equivalenceClasses: equivalenceClasses,
      minimizedDfa: minimizedDfa,
      stats: {
        originalCount: origCount,
        reachableCount: reachable.length,
        unreachableCount: unreachable.length,
        minimizedCount: minCount,
        reductionPercent: reductionPercent
      }
    };
  }

  /**
   * Simulate a DFA on an input string w ∈ Σ*.
   *
   * @param {Object} dfa - Validated DFA object.
   * @param {string} inputString - Input string ("" represents empty string ε).
   * @returns {{input: string, isEmpty: boolean, accepted: boolean, finalState: string, visitedStates: string[], steps: Object[]}}
   * @throws {Error} If inputString is not a string or contains a symbol not in Σ.
   */
  function simulateDFA(dfa, inputString) {
    if (typeof inputString !== "string") {
      throw new Error("Input string must be a string.");
    }
    const alphabetSet = new Set(dfa.alphabet);
    const finalSet = new Set(dfa.finalStates);

    for (let i = 0; i < inputString.length; i++) {
      const sym = inputString[i];
      if (!alphabetSet.has(sym)) {
        throw new Error(
          "Unknown symbol '" + sym + "' at position " + i +
          ". Allowed alphabet Σ = {" + dfa.alphabet.join(", ") + "}."
        );
      }
    }

    let current = dfa.initialState;
    const visitedStates = [current];
    const steps = [];

    for (let i = 0; i < inputString.length; i++) {
      const sym = inputString[i];
      const next = dfa.transitions[current] && dfa.transitions[current][sym];
      if (!next) {
        throw new Error("Missing transition δ(" + current + ", " + sym + ").");
      }
      steps.push({ from: current, symbol: sym, to: next });
      current = next;
      visitedStates.push(current);
    }

    return {
      input: inputString,
      isEmpty: inputString.length === 0,
      accepted: finalSet.has(current),
      finalState: current,
      visitedStates: visitedStates,
      steps: steps
    };
  }

  /**
   * Generate all strings over Σ up to maxLength (bounded) to cross-check L(M) = L(M').
   *
   * @param {Object} origDfa - Original validated DFA.
   * @param {Object} minDfa - Minimized DFA.
   * @param {number} maxLength - Maximum string length to test (default 5, capped at 256 tests).
   * @returns {{testedCount: number, allMatched: boolean, mismatches: Object[]}}
   */
  function verifyEquivalence(origDfa, minDfa, maxLength) {
    const limitLen = typeof maxLength === "number" ? maxLength : 5;
    const maxStrings = 256;
    const queue = [""];
    const mismatches = [];
    let testedCount = 0;

    while (queue.length > 0 && testedCount < maxStrings) {
      const w = queue.shift();
      const res1 = simulateDFA(origDfa, w);
      const res2 = simulateDFA(minDfa, w);
      testedCount++;

      if (res1.accepted !== res2.accepted) {
        mismatches.push({
          input: w,
          originalAccepted: res1.accepted,
          minimizedAccepted: res2.accepted
        });
      }

      if (w.length < limitLen && queue.length + testedCount < maxStrings) {
        for (let i = 0; i < origDfa.alphabet.length; i++) {
          queue.push(w + origDfa.alphabet[i]);
        }
      }
    }

    return {
      testedCount: testedCount,
      allMatched: mismatches.length === 0,
      mismatches: mismatches
    };
  }

  const AutoMinDFA = {
    parseCommaList: parseCommaList,
    parseAndValidateDFA: parseAndValidateDFA,
    findReachableStates: findReachableStates,
    formatGroupName: formatGroupName,
    formatPartition: formatPartition,
    minimizeDFA: minimizeDFA,
    simulateDFA: simulateDFA,
    verifyEquivalence: verifyEquivalence
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = AutoMinDFA;
  }
  if (root) {
    root.AutoMinDFA = AutoMinDFA;
  }
})(typeof window !== "undefined" ? window : globalThis);
