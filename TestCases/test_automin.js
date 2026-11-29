/**
 * Automated Test Suite for AutoMin DFA Minimization Simulator
 *
 * Zero external dependencies: uses built-in Node.js `assert` and imports
 * `../SourceCode/dfa.js` directly.
 *
 * Run with: node TestCases/test_automin.js
 */
"use strict";

const assert = require("assert");
const DFA = require("../SourceCode/dfa.js");

const results = [];

function runTest(id, category, description, fn) {
  try {
    const actualSummary = fn();
    results.push({ id: id, category: category, description: description, status: "PASS", actual: actualSummary });
    console.log("[PASS] " + id + " (" + category + "): " + description + " -> " + actualSummary);
  } catch (err) {
    results.push({ id: id, category: category, description: description, status: "FAIL", actual: err.message });
    console.error("[FAIL] " + id + " (" + category + "): " + description + " -> " + err.message);
    process.exitCode = 1;
  }
}

// T01: Milestone 1 Solved Example (Redundant equivalent states B ≡ C)
runTest("T01", "Normal", "Milestone 1 solved example merges B and C (4 -> 3 states)", function () {
  const res = DFA.minimizeDFA({
    states: "A, B, C, D",
    alphabet: "0, 1",
    initialState: "A",
    finalStates: "D",
    transitions: {
      A: { "0": "B", "1": "C" },
      B: { "0": "D", "1": "A" },
      C: { "0": "D", "1": "A" },
      D: { "0": "D", "1": "A" }
    }
  });
  assert.strictEqual(res.stats.originalCount, 4);
  assert.strictEqual(res.stats.minimizedCount, 3);
  assert.strictEqual(res.stats.reductionPercent, 25);
  assert.deepStrictEqual(res.minimizedDfa.states, ["[D]", "[A]", "[BC]"]);
  assert.strictEqual(res.minimizedDfa.initialState, "[A]");
  assert.deepStrictEqual(res.minimizedDfa.finalStates, ["[D]"]);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 5);
  assert.strictEqual(eq.allMatched, true);
  return "3 states ([D], [A], [BC]), 25% reduction, " + eq.testedCount + " strings matched";
});

// T02: Multi-iteration partition refinement (genuine 2-round cascading split)
runTest("T02", "Normal", "Multi-iteration refinement splits groups across 2 distinct rounds", function () {
  const res = DFA.minimizeDFA({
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
    }
  });
  assert.strictEqual(res.reachableStates.length, 5);
  assert.strictEqual(res.stats.minimizedCount, 4); // {E}, {A}, {B}, {C,D}
  assert.strictEqual(res.steps.length, 4); // P0, P1(split), P2(split), P3(stable)
  assert.strictEqual(res.steps[1].changed, true);
  assert.strictEqual(res.steps[2].changed, true);
  assert.strictEqual(res.steps[3].isStable, true);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 5);
  assert.strictEqual(eq.allMatched, true);
  return "5 -> 4 states in 2 split rounds + fixed-point check; " + eq.testedCount + " strings matched";
});

// T03: Unreachable states (including an unreachable final state)
runTest("T03", "Normal / Structural", "Unreachable states removed before partitioning", function () {
  const res = DFA.minimizeDFA({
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
    }
  });
  assert.deepStrictEqual(res.unreachableStates, ["U1", "U2"]);
  assert.deepStrictEqual(res.reachableStates, ["A", "B", "C"]);
  assert.strictEqual(res.stats.minimizedCount, 3);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 5);
  assert.strictEqual(eq.allMatched, true);
  return "Removed {U1, U2}; minimized to 3 states; " + eq.testedCount + " strings matched";
});

// T04: Already minimal DFA (0% reduction)
runTest("T04", "Normal", "Already minimal DFA remains unchanged (0% reduction)", function () {
  const res = DFA.minimizeDFA({
    states: "q0, q1, q2",
    alphabet: "0, 1",
    initialState: "q0",
    finalStates: "q2",
    transitions: {
      q0: { "0": "q1", "1": "q0" },
      q1: { "0": "q1", "1": "q2" },
      q2: { "0": "q1", "1": "q0" }
    }
  });
  assert.strictEqual(res.stats.minimizedCount, 3);
  assert.strictEqual(res.stats.reductionPercent, 0);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 5);
  assert.strictEqual(eq.allMatched, true);
  return "3 -> 3 states (0% reduction), " + eq.testedCount + " strings matched";
});

// T05: String simulation accepted vs rejected on M and M'
runTest("T05", "Simulation", "Accepted string '0100' and rejected string '110' on M and M'", function () {
  const res = DFA.minimizeDFA({
    states: "A, B, C, D",
    alphabet: "0, 1",
    initialState: "A",
    finalStates: "D",
    transitions: {
      A: { "0": "B", "1": "C" },
      B: { "0": "D", "1": "A" },
      C: { "0": "D", "1": "A" },
      D: { "0": "D", "1": "A" }
    }
  });
  const accOrig = DFA.simulateDFA(res.originalDfa, "0100");
  const accMin = DFA.simulateDFA(res.minimizedDfa, "0100");
  assert.strictEqual(accOrig.accepted, true);
  assert.strictEqual(accMin.accepted, true);
  assert.deepStrictEqual(accOrig.visitedStates, ["A", "B", "A", "B", "D"]);

  const rejOrig = DFA.simulateDFA(res.originalDfa, "110");
  const rejMin = DFA.simulateDFA(res.minimizedDfa, "110");
  assert.strictEqual(rejOrig.accepted, false);
  assert.strictEqual(rejMin.accepted, false);
  return "'0100' Accepted on both; '110' Rejected on both";
});

// T06: Empty string ε acceptance and rejection
runTest("T06", "Boundary", "Empty string ε accepted when q0 ∈ F and rejected when q0 ∉ F", function () {
  const dfaRejectEps = DFA.parseAndValidateDFA({
    states: "A, B",
    alphabet: "0, 1",
    initialState: "A",
    finalStates: "B",
    transitions: { A: { "0": "B", "1": "A" }, B: { "0": "B", "1": "A" } }
  });
  const s1 = DFA.simulateDFA(dfaRejectEps, "");
  assert.strictEqual(s1.isEmpty, true);
  assert.strictEqual(s1.accepted, false);
  assert.strictEqual(s1.finalState, "A");

  const dfaAcceptEps = DFA.parseAndValidateDFA({
    states: "A, B",
    alphabet: "0, 1",
    initialState: "A",
    finalStates: "A",
    transitions: { A: { "0": "B", "1": "A" }, B: { "0": "B", "1": "A" } }
  });
  const s2 = DFA.simulateDFA(dfaAcceptEps, "");
  assert.strictEqual(s2.isEmpty, true);
  assert.strictEqual(s2.accepted, true);
  assert.strictEqual(s2.finalState, "A");
  return "ε rejected when q0∉F, accepted when q0∈F";
});

// T07: Single-state DFA (|Q| = 1)
runTest("T07", "Boundary", "Single-state DFA minimizes cleanly to 1 state", function () {
  const res = DFA.minimizeDFA({
    states: "S0",
    alphabet: "0, 1",
    initialState: "S0",
    finalStates: "S0",
    transitions: { S0: { "0": "S0", "1": "S0" } }
  });
  assert.strictEqual(res.stats.minimizedCount, 1);
  assert.deepStrictEqual(res.minimizedDfa.finalStates, ["[S0]"]);
  return "1 -> 1 state ([S0])";
});

// T08: Empty final states F = ∅
runTest("T08", "Boundary", "Empty final state set (F = ∅) collapses all states to 1 non-final state", function () {
  const res = DFA.minimizeDFA({
    states: "S0, S1, S2",
    alphabet: "0, 1",
    initialState: "S0",
    finalStates: "",
    transitions: {
      S0: { "0": "S1", "1": "S0" },
      S1: { "0": "S2", "1": "S1" },
      S2: { "0": "S0", "1": "S2" }
    }
  });
  assert.strictEqual(res.stats.minimizedCount, 1);
  assert.strictEqual(res.minimizedDfa.finalStates.length, 0);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 4);
  assert.strictEqual(eq.allMatched, true);
  return "3 -> 1 non-final state, L(M) = ∅ verified";
});

// T09: All states final F = Q
runTest("T09", "Boundary", "All states final (F = Q) collapses all states to 1 final state", function () {
  const res = DFA.minimizeDFA({
    states: "S0, S1, S2",
    alphabet: "a, b",
    initialState: "S0",
    finalStates: "S0, S1, S2",
    transitions: {
      S0: { a: "S1", b: "S2" },
      S1: { a: "S2", b: "S0" },
      S2: { a: "S0", b: "S1" }
    }
  });
  assert.strictEqual(res.stats.minimizedCount, 1);
  assert.strictEqual(res.minimizedDfa.finalStates.length, 1);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 4);
  assert.strictEqual(eq.allMatched, true);
  return "3 -> 1 final state, L(M) = Σ* verified";
});

// T10: Unreachable final states only (reachable states have no final state)
runTest("T10", "Boundary", "All final states unreachable collapses reachable states to 1 non-final state", function () {
  const res = DFA.minimizeDFA({
    states: "A, B, F_unreach",
    alphabet: "0, 1",
    initialState: "A",
    finalStates: "F_unreach",
    transitions: {
      A: { "0": "B", "1": "A" },
      B: { "0": "A", "1": "B" },
      F_unreach: { "0": "F_unreach", "1": "F_unreach" }
    }
  });
  assert.deepStrictEqual(res.unreachableStates, ["F_unreach"]);
  assert.strictEqual(res.stats.minimizedCount, 1);
  assert.strictEqual(res.minimizedDfa.finalStates.length, 0);
  return "Removed F_unreach; collapsed {A,B} to 1 non-final state";
});

// T11: Single-symbol unary alphabet (|Σ| = 1)
runTest("T11", "Boundary", "Single-symbol alphabet mod-4 counter reduces to mod-2 counter", function () {
  const res = DFA.minimizeDFA({
    states: "0, 1, 2, 3",
    alphabet: "a",
    initialState: "0",
    finalStates: "0, 2",
    transitions: {
      "0": { a: "1" },
      "1": { a: "2" },
      "2": { a: "3" },
      "3": { a: "0" }
    }
  });
  assert.strictEqual(res.stats.minimizedCount, 2);
  const eq = DFA.verifyEquivalence(res.originalDfa, res.minimizedDfa, 6);
  assert.strictEqual(eq.allMatched, true);
  return "4 -> 2 states ([02], [13]), " + eq.testedCount + " strings matched";
});

// T12: Unknown symbol in test string -> validation error
runTest("T12", "Invalid Input", "Unknown symbol in test string throws validation error", function () {
  const dfa = DFA.parseAndValidateDFA({
    states: "A, B",
    alphabet: "0, 1",
    initialState: "A",
    finalStates: "B",
    transitions: { A: { "0": "B", "1": "A" }, B: { "0": "B", "1": "A" } }
  });
  assert.throws(function () {
    DFA.simulateDFA(dfa, "0120");
  }, /Unknown symbol '2'/);
  return "Threw Unknown symbol '2' validation error";
});

// T13: Missing transition -> rejected explicitly (no silent trap state)
runTest("T13", "Invalid Input", "Incomplete transition table rejected with explicit error", function () {
  assert.throws(function () {
    DFA.minimizeDFA({
      states: "A, B",
      alphabet: "0, 1",
      initialState: "A",
      finalStates: "B",
      transitions: {
        A: { "0": "B" }, // Missing δ(A, 1)
        B: { "0": "B", "1": "A" }
      }
    });
  }, /Missing transition δ\(A, 1\)/);
  return "Rejected incomplete transition δ(A, 1)";
});

// T14: Invalid transition target state not in Q
runTest("T14", "Invalid Input", "Transition target outside Q throws validation error", function () {
  assert.throws(function () {
    DFA.parseAndValidateDFA({
      states: "A, B",
      alphabet: "0, 1",
      initialState: "A",
      finalStates: "B",
      transitions: {
        A: { "0": "Z", "1": "A" },
        B: { "0": "B", "1": "A" }
      }
    });
  }, /Invalid transition target 'Z'/);
  return "Rejected target state 'Z' not in Q";
});

// T15: Initial state not in Q
runTest("T15", "Invalid Input", "Initial state not in Q throws validation error", function () {
  assert.throws(function () {
    DFA.parseAndValidateDFA({
      states: "A, B",
      alphabet: "0, 1",
      initialState: "X",
      finalStates: "B",
      transitions: { A: { "0": "B", "1": "A" }, B: { "0": "B", "1": "A" } }
    });
  }, /Initial state 'X' is not in Q/);
  return "Rejected initial state 'X' not in Q";
});

// T16: Final state not in Q
runTest("T16", "Invalid Input", "Final state not in Q throws validation error", function () {
  assert.throws(function () {
    DFA.parseAndValidateDFA({
      states: "A, B",
      alphabet: "0, 1",
      initialState: "A",
      finalStates: "B, Y",
      transitions: { A: { "0": "B", "1": "A" }, B: { "0": "B", "1": "A" } }
    });
  }, /Final state 'Y' is not in Q/);
  return "Rejected final state 'Y' not in Q";
});

// T17: Duplicate state names
runTest("T17", "Invalid Input", "Duplicate state names in Q rejected", function () {
  assert.throws(function () {
    DFA.parseAndValidateDFA({
      states: "A, B, A",
      alphabet: "0, 1",
      initialState: "A",
      finalStates: "B",
      transitions: {}
    });
  }, /Duplicate state name 'A'/);
  return "Rejected duplicate state 'A'";
});

// T18: Invalid alphabet symbols (duplicate, multi-char, reserved ε)
runTest("T18", "Invalid Input", "Duplicate, multi-char, and ε alphabet symbols rejected", function () {
  assert.throws(function () {
    DFA.parseAndValidateDFA({ states: "A", alphabet: "0, 0", initialState: "A", finalStates: "", transitions: {} });
  }, /Duplicate alphabet symbol '0'/);
  assert.throws(function () {
    DFA.parseAndValidateDFA({ states: "A", alphabet: "ab", initialState: "A", finalStates: "", transitions: {} });
  }, /single non-whitespace character/);
  assert.throws(function () {
    DFA.parseAndValidateDFA({ states: "A", alphabet: "ε, 0", initialState: "A", finalStates: "", transitions: {} });
  }, /reserved for the empty string/);
  return "Rejected duplicate, multi-character, and 'ε' symbols";
});

// Summary
const passed = results.filter(function (r) { return r.status === "PASS"; }).length;
console.log("\nSummary: " + passed + "/" + results.length + " test cases passed.");
