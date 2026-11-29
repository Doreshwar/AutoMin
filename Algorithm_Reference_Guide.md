# AutoMin — Complete Algorithm & Theory Reference Guide

This document explains every algorithm used in **AutoMin** conceptually and mathematically—focusing on *how* each algorithm works, *why* each step is necessary, time/space complexity, step-by-step dry runs, edge cases, and viva/evaluation questions—without code snippets.

---

## 1. End-to-End Algorithmic Pipeline

When you click **Minimize DFA** and test strings in AutoMin, the system executes six sequential stages:

1. **Formal Parsing & Validation** — Verifies that the input forms a valid, complete 5-tuple $M = (Q, \Sigma, \delta, q_0, F)$.
2. **Reachability Analysis (BFS)** — Finds all states reachable from $q_0$ and discards unreachable states.
3. **Initial Partition ($P_0$)** — Splits reachable states into accepting ($F_{reach}$) and non-accepting ($Q_{reach} \setminus F_{reach}$) groups.
4. **Iterative Partition Refinement ($P_1, P_2, \dots$)** — Repeatedly splits groups whose states transition into different destination groups for some symbol, stopping at a fixed point.
5. **Quotient DFA Construction ($M'$)** — Collapses each stable group into one state and rebuilds $q_0'$, $F'$, and $\delta'$.
6. **Dual String Simulation & Bounded Equivalence Check** — Walks input strings (including $\varepsilon$) through both $M$ and $M'$ and verifies identical acceptance across generated strings.

A separate **SVG Graph Layout & Edge Routing** algorithm draws both $M$ and $M'$ cleanly without overlapping arrows or labels.

---

## 2. Algorithm 1: Formal Parsing & Validation

### Purpose
Before running any graph or minimization algorithm, the input must satisfy the mathematical definition of a **complete Deterministic Finite Automaton**:
$$M = (Q, \Sigma, \delta, q_0, F)$$

### Rules Enforced
1. **Non-empty, unique states ($Q$)**: At least one state must exist; no duplicate or blank names are allowed.
2. **Valid, unambiguous alphabet ($\Sigma$)**:
   - Must be non-empty with no duplicates.
   - Every symbol must be a **single non-whitespace character**, and `ε` is forbidden as an alphabet symbol.
   - *Why?* An input string like `"0100"` has no spaces or delimiters between symbols. Restricting $\Sigma$ to single characters guarantees that any test string $w$ splits into symbols uniquely character by character.
3. **Valid initial state ($q_0 \in Q$)**: Exactly one start state, and it must belong to $Q$.
4. **Valid final states ($F \subseteq Q$)**: Every listed final state must belong to $Q$. Note that **$F = \emptyset$ is valid** (it represents a DFA accepting the empty language $\emptyset$).
5. **Total transition function ($\delta: Q \times \Sigma \to Q$)**:
   - Every $(q, a)$ pair must have a defined target state belonging to $Q$.
   - **No silent trap state**: If any cell is blank or points outside $Q$, the simulator rejects the input with a descriptive error rather than inventing a hidden dead state.

### Complexity
- **Time**: $O(|Q| \cdot |\Sigma|)$ to check every state-symbol cell.
- **Space**: $O(|Q| \cdot |\Sigma|)$ to store the validated transition table.

---

## 3. Algorithm 2: Reachability Analysis (Breadth-First Search)

### Why Reachability Must Happen First
A state $u \in Q$ is **unreachable** if no input string $w \in \Sigma^*$ can ever take the machine from $q_0$ to $u$.
- Unreachable states can never affect $L(M)$, because every run begins at $q_0$.
- If you do *not* remove unreachable states before partitioning, an unreachable accepting state or an unreachable cycle would survive into $M'$ as extra states that contribute nothing to the language.

### How the Algorithm Works
1. Initialize a `visited` set containing only $\{q_0\}$ and a FIFO `queue` containing `[q0]`.
2. While the queue is not empty:
   - Dequeue the front state $u$.
   - For each symbol $a \in \Sigma$, look up $v = \delta(u, a)$.
   - If $v \notin \text{visited}$, add $v$ to `visited` and enqueue $v$.
3. Scan $Q$ in its original order:
   - States in `visited` form $Q_{reach}$.
   - Remaining states form $Q_{unreach} = Q \setminus Q_{reach}$.

### Complexity
- **Time**: $O(|Q| \cdot |\Sigma|)$ — each state is enqueued at most once, and each outgoing edge $(u, a)$ is inspected once.
- **Space**: $O(|Q|)$ for the `visited` set and `queue`.

---

## 4. Algorithm 3: Iterative Partition Refinement (Moore's Algorithm)

### Theoretical Foundation (Myhill–Nerode & $k$-Equivalence)
Two states $p, q \in Q_{reach}$ are **equivalent** ($p \equiv q$) if, starting from $p$ or $q$, every possible future string $w \in \Sigma^*$ ends at the same accept/reject decision:
$$p \equiv q \iff \forall w \in \Sigma^*,\; \big(\delta^*(p, w) \in F \iff \delta^*(q, w) \in F\big)$$

Instead of testing infinitely many strings $w \in \Sigma^*$, we refine equivalence by string length $k = 0, 1, 2, \dots$:
- **$0$-equivalent ($p \equiv_0 q$)**: $p$ and $q$ agree on the empty string $\varepsilon$ (length $0$), meaning either both are in $F$ or both are not in $F$.
- **$k$-equivalent ($p \equiv_k q$)**: $p$ and $q$ are $(k-1)$-equivalent **and**, after reading any single symbol $a \in \Sigma$, their destinations $\delta(p, a)$ and $\delta(q, a)$ are $(k-1)$-equivalent.

### Why AutoMin Uses Moore's Refinement Over Hopcroft's Worklist
- **Hopcroft's algorithm** runs in $O(|\Sigma| \cdot |Q| \log |Q|)$ using a "smaller-half" splitter worklist, which processes individual blocks in non-sequential order.
- **Moore's partition refinement** refines *all* blocks together in synchronous rounds ($P_0 \to P_1 \to P_2 \dots$), which directly matches textbook hand-worked solutions and produces clean, step-by-step educational snapshots (`0-Equivalence`, `1-Equivalence`, `2-Equivalence`, ..., `Stable`).

### Step-by-Step Procedure
1. **Base Case ($P_0$)**:
   - Split $Q_{reach}$ into $G_1 = Q_{reach} \cap F$ and $G_2 = Q_{reach} \setminus F$.
   - Omit whichever set is empty (for instance, when $F = \emptyset$ or $F = Q_{reach}$, $P_0$ has just one group).
   - Save snapshot $P_0$.
2. **Refinement Round ($P_k$ from $P_{k-1}$)**:
   - Build a lookup table mapping every reachable state $q$ to its current group index $g(q) \in \{0, 1, \dots, |P_{k-1}| - 1\}$.
   - Initialize `changed = false` and an empty partition `nextP`.
   - For each group $G \in P_{k-1}$:
     - **Singleton shortcut**: If $|G| = 1$, it cannot split; copy $G$ directly into `nextP`.
     - **Signature computation**: For each state $q \in G$, compute its **destination-group signature**:
       $$\text{sig}(q) = \big(g(\delta(q, a_1)),\; g(\delta(q, a_2)),\; \dots,\; g(\delta(q, a_m))\big)$$
     - **Bucketing**: Group the states of $G$ that share the exact same signature tuple $\text{sig}(q)$.
     - If more than one bucket is produced, set `changed = true` (meaning $G$ split into finer equivalence classes).
     - Append all resulting buckets to `nextP`.
   - Save snapshot $P_k$ along with human-readable split explanations.
   - Replace $P \leftarrow \text{nextP}$.
3. **Stopping Criterion (Fixed Point)**:
   - Repeat Step 2 until an entire pass finishes with `changed = false` ($P_k = P_{k-1}$).
   - **Why termination is guaranteed**: Each pass with `changed = true` strictly increases the number of blocks in $P$. Since $P$ can have at most $|Q_{reach}|$ blocks (all singletons), the loop runs at most $|Q_{reach}|$ times.

### Complexity
- **Iterations**: At most $|Q_{reach}|$ passes (usually very few, bounded by the diameter of distinguishability).
- **Per pass**: $O(|Q_{reach}| \cdot |\Sigma|)$ to compute signatures and bucket states.
- **Total Time**: $O(|Q|^2 \cdot |\Sigma|)$ worst-case.
- **Space**: $O(k \cdot |Q|)$ to store all $k$ step snapshots for interactive navigation.

---

### Dry Run A: Milestone 1 Reference Example (`B ≡ C`)
**Input:** $Q = \{A, B, C, D\}$, $\Sigma = \{0, 1\}$, $q_0 = A$, $F = \{D\}$.
Transitions: $A \xrightarrow{0} B, A \xrightarrow{1} C$; $B, C, D \xrightarrow{0} D, \xrightarrow{1} A$.

1. **Reachability**: From $A$, $0 \to B$, $1 \to C$; from $B$, $0 \to D$. All 4 states are reachable.
2. **$P_0$ (0-Equivalence)**: $G_1 = \{D\}$ (final), $G_2 = \{A, B, C\}$ (non-final).
3. **Pass 1 ($P_1$)**:
   - $G_1 = \{D\}$ is singleton $\to$ stays $\{D\}$.
   - $G_2 = \{A, B, C\}$ signatures (against $G_1=\{D\}, G_2=\{A,B,C\}$):
     - $\text{sig}(A) = (g(B), g(C)) = (G_2, G_2)$
     - $\text{sig}(B) = (g(D), g(A)) = (G_1, G_2)$
     - $\text{sig}(C) = (g(D), g(A)) = (G_1, G_2)$
   - $A$ differs from $B, C$ $\implies$ splits into $\{A\}$ and $\{B, C\}$. (`changed = true`)
   - $P_1 = \{\{D\}, \{A\}, \{B, C\}\}$.
4. **Pass 2 ($P_2$)**:
   - $\{D\}$ and $\{A\}$ are singletons.
   - In $\{B, C\}$: both map $0 \to D \in G_1$ and $1 \to A \in G_2$ $\implies$ same signature $(G_1, G_2)$.
   - No group splits (`changed = false`). **Stable!**

---

### Dry Run B: Multi-Round Cascading Split (`5 -> 4` states)
Why is a loop needed instead of a single pass? Consider:
$Q = \{A, B, C, D, E\}$, $\Sigma = \{0, 1\}$, $q_0 = B$, $F = \{E\}$:
- $A \xrightarrow{0,1} A$ (trap)
- $B \xrightarrow{0} D, \xrightarrow{1} A$
- $C \xrightarrow{0} E, \xrightarrow{1} D$
- $D \xrightarrow{0} E, \xrightarrow{1} C$
- $E \xrightarrow{0,1} E$ (final)

1. **Reachability**: From $B$, we reach $D, A$; from $D$, we reach $E, C$. All 5 states are reachable.
2. **$P_0$**: $G_1 = \{E\}$, $G_2 = \{A, B, C, D\}$.
3. **Pass 1 ($P_1$)**:
   - Look at $G_2 = \{A, B, C, D\}$:
     - $A$: $(G_2, G_2)$
     - $B$: $0 \to D \in G_2, 1 \to A \in G_2 \implies (G_2, G_2)$ *(Notice $A$ and $B$ look identical in Round 1!)*
     - $C$: $0 \to E \in G_1, 1 \to D \in G_2 \implies (G_1, G_2)$
     - $D$: $0 \to E \in G_1, 1 \to C \in G_2 \implies (G_1, G_2)$
   - $P_1 = \{\{E\}, \{A, B\}, \{C, D\}\}$. Now $G_1=\{E\}, G_2=\{A,B\}, G_3=\{C,D\}$.
4. **Pass 2 ($P_2$)**:
   - Re-check $\{A, B\}$ using the *new* groups:
     - $A$: $0 \to A \in G_2, 1 \to A \in G_2 \implies (G_2, G_2)$
     - $B$: $0 \to D \in G_3, 1 \to A \in G_2 \implies (G_3, G_2)$ *(Now $B$ separates from $A$, because $D$ moved into $G_3$!)*
   - $\{C, D\}$: both go $(G_1, G_3) \implies$ stays merged!
   - $P_2 = \{\{E\}, \{A\}, \{B\}, \{C, D\}\}$. (`changed = true`)
5. **Pass 3 ($P_3$)**: No split $\implies$ **Stable!** Final classes: $[E], [A], [B], [CD]$.

*Key takeaway:* $A$ and $B$ were 1-equivalent (no 1-letter string distinguishes them: neither reaches $E$ in 1 step), yet they are **not** 2-equivalent (string `"00"` accepts from $B$ via $B \to D \to E$, while `"00"` rejects from $A$). That is why refinement must iterate until stability.

---

## 5. Algorithm 4: Quotient DFA Construction ($M'$)

Once the final stable partition $P = \{G_1, G_2, \dots, G_r\}$ is reached:
1. **States ($Q'$)**: Create one quotient state label $[G_i]$ per group $G_i \in P$ (compact `[BC]` for single-letter names, `[q1, q2]` for multi-character names).
2. **Initial State ($q_0'$)**: The unique class $[G_i]$ such that $q_0 \in G_i$.
3. **Final States ($F'$)**: Every class $[G_i]$ whose states are accepting.
   - *Why is checking one representative enough?* Because $P_0$ separated $F$ from $Q_{reach} \setminus F$ and subsequent passes only *split* groups, no group can ever contain a mix of final and non-final states.
4. **Transitions ($\delta'$)**: For each class $[G_i]$ and symbol $a \in \Sigma$, pick the first state $r \in G_i$ as representative, look up $t = \delta(r, a)$, and set $\delta'([G_i], a) = \text{classOf}(t)$.
   - *Why is this well-defined?* At stability, every state in $G_i$ maps under $a$ into the exact same group in $P$, so picking *any* representative $r \in G_i$ produces the same $\delta'([G_i], a)$.
5. **State Reduction Metric**:
   $$\text{Reduction \%} = \frac{|Q| - |Q'|}{|Q|} \times 100$$

---

## 6. Algorithm 5: String Simulation & Bounded Equivalence Verification

### String Simulation (`simulateDFA`)
1. Validate every character $c$ of the input string $w$: if $c \notin \Sigma$, immediately throw a validation error naming $c$ and its index.
2. Start at $q = q_0$, recording the visited path $[q_0]$.
3. If $w$ is empty ($\varepsilon$), take $0$ steps; final state is $q_0$.
4. Otherwise, for each character $c$ in $w$:
   - Transition $q \leftarrow \delta(q, c)$ and append $q$ to the trace.
5. Return **ACCEPTED** if $q \in F$, else **REJECTED**.
- **Complexity**: $O(|w|)$ time, $O(|w|)$ trace space.

### Bounded Equivalence Verification (`verifyEquivalence`)
To give immediate empirical evidence that $L(M) = L(M')$:
1. Use BFS over $\Sigma^*$ starting with `""` ($\varepsilon$) to generate strings in increasing length order ($|w| = 0, 1, 2, \dots, 5$, capped at 256 strings).
2. Simulate every generated string on both $M$ and $M'$ and verify that both return the exact same boolean acceptance.
- *Important Viva Distinction*: This bounded check (up to 256 strings) is a **sanity/verification check**, *not* the proof of equivalence. Mathematical equivalence for *all* infinitely many strings $w \in \Sigma^*$ is guaranteed by the **Myhill–Nerode theorem** and the invariant of partition refinement.

---

## 7. Algorithm 6: SVG Diagram Layout & Edge Routing

To draw any DFA cleanly without overlaps using pure SVG:
1. **Node Placement**:
   - $N = 1$: Placed at canvas center.
   - $N = 2$: Placed side-by-side horizontally ($q_0$ on the left).
   - $N \ge 3$: Placed on an ellipse centered at $(c_x, c_y)$ with $q_0$ anchored at angle $\pi$ (leftmost point) and remaining states ordered clockwise. Anchoring $q_0$ on the left guarantees room for the incoming `START` arrow.
2. **Parallel Edge Merging**: Group all transitions sharing the same `(from, to)` pair into a single arrow labeled with comma-separated symbols (e.g., `0, 1`).
3. **Edge Geometry**:
   - **Self-loops (`from === to`)**: Drawn as a cubic Bezier loop pointing radially outward from the ellipse center—*except* for $q_0$, whose self-loop always points **upward** so it never collides with the horizontal `START` arrow on the left.
   - **Bidirectional edges (`u → v` and `v → u`)**: Both edges are drawn as quadratic Bezier curves offset to opposite perpendicular sides (`±28 px`), preventing two arrows from overlapping on the same line.
   - **Unidirectional edges**: Straight segments clipped to the node boundary circle ($R = 24\text{ px}$).
4. **Label Collision Avoidance**: Edge labels sit at parameter $t = 0.38$ (slightly closer to the source node rather than the midpoint $t = 0.5$) so crossing diagonal edges in 4-state diamond graphs do not collide at the center.

---

## 8. Edge Cases & How Each Algorithm Handles Them

| Edge Case | Expected Behavior | How AutoMin Handles It |
|---|---|---|
| **Empty string $\varepsilon$** | Accepted iff $q_0 \in F$ | Loop takes 0 transitions; checks `finalSet.has(q0)` |
| **Empty final set ($F = \emptyset$)** | Language is $\emptyset$; minimal DFA has 1 non-final state | $P_0 = \{Q_{reach}\}$ (empty $F$ omitted); stabilizes immediately into 1 state |
| **All states final ($F = Q$)** | Language is $\Sigma^*$; minimal DFA has 1 final state | $P_0 = \{Q_{reach}\}$ (empty $Q \setminus F$ omitted); stabilizes into 1 final state |
| **All final states unreachable** | Language is $\emptyset$; 1 non-final state | BFS removes all final states; $F_{reach} = \emptyset$, collapsing reachable states to 1 non-final state |
| **Single-state DFA ($\|Q\| = 1$)** | Already minimal (1 state) | $P_0$ has 1 singleton; Pass 1 confirms stability (`changed = false`) |
| **Incomplete transition table** | Rejected (no silent trap state) | `parseAndValidateDFA` throws an explicit missing-transition error |
| **Unknown symbol in input $w$** | Validation error | `simulateDFA` checks every character against $\Sigma$ before tracing |
| **Already minimal DFA** | 0% state reduction | Every reachable state separates into a singleton class; $M'$ is isomorphic to $M$ |

---

## 9. Common Viva Questions & Model Answers

1. **Q: Why do you remove unreachable states *before* partition refinement?**
   - **A:** Unreachable states can never be entered starting from $q_0$, so they do not affect $L(M)$. If left in, they could form extra equivalence classes (for example, an unreachable accepting state) that would inflate $|Q'|$, violating minimality.

2. **Q: Why is the initial partition $P_0 = \{F, Q_{reach} \setminus F\}$?**
   - **A:** The empty string $\varepsilon$ immediately distinguishes every accepting state from every non-accepting state: $\delta^*(q, \varepsilon) = q \in F$ iff $q \in F$. Hence no accepting state can ever be equivalent to a non-accepting state.

3. **Q: Why can't you stop after just one refinement pass?**
   - **A:** One pass only detects 1-step distinguishability (strings of length 1). Two states may transition to the *same* broad group on 1 symbol, yet be distinguishable by a longer string once that destination group itself splits in a later round (as seen in Dry Run B with states $A$ and $B$).

4. **Q: What happens if a DFA is incomplete (missing a transition)?**
   - **A:** AutoMin strictly rejects it with a validation error naming the missing $(q, a)$ pair, rather than silently assuming a dead/trap state. This matches formal DFA totality ($\delta: Q \times \Sigma \to Q$) and Milestone-I's specification.

5. **Q: What is the difference between Moore's partition refinement (used here) and Hopcroft's algorithm?**
   - **A:** Both produce the exact same unique minimal DFA. Hopcroft's algorithm uses a worklist and "smaller half" rule to achieve $O(|\Sigma| \cdot |Q| \log |Q|)$ worst-case time, whereas Moore's synchronous refinement runs in $O(|Q|^2 \cdot |\Sigma|)$ worst-case time and produces clear round-by-round $k$-equivalence snapshots ideal for step-by-step visualization.

6. **Q: Why does picking any representative state `group[0]` work when building $\delta'$?**
   - **A:** Because refinement only stops when no group can split. At that fixed point, every state $q$ in a stable group $G$ has the exact same destination-group signature for every symbol $a \in \Sigma$, so $\delta(q, a)$ always lands in the same target class regardless of which $q \in G$ is chosen.
