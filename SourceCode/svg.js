/**
 * AutoMin SVG Diagram Renderer (svg.js)
 *
 * Renders a DFA M = (Q, Σ, δ, q0, F) as a clean inline SVG state-transition
 * diagram using pure DOM/SVG elements (zero external libraries).
 */
(function (root) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  /**
   * Create an SVG element with given attributes.
   *
   * @param {string} tag - SVG tag name.
   * @param {Object} attrs - Key-value attribute map.
   * @returns {SVGElement}
   */
  function el(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i++) {
        node.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    return node;
  }

  /**
   * Compute 2D coordinates for each state so nodes and transitions remain readable.
   * Places initial state q0 on the left so the START arrow enters cleanly.
   *
   * @param {string[]} states - Ordered list of state names.
   * @param {string} initialState - Start state q0.
   * @param {number} width - SVG viewBox width.
   * @param {number} height - SVG viewBox height.
   * @returns {Object<string, {x: number, y: number}>}
   */
  function computePositions(states, initialState, width, height) {
    const pos = {};
    const n = states.length;
    const cx = width / 2 + 12;
    const cy = height / 2 + 8;

    if (n === 1) {
      pos[states[0]] = { x: cx, y: cy };
      return pos;
    }

    if (n === 2) {
      const ordered = [initialState].concat(
        states.filter(function (s) { return s !== initialState; })
      );
      pos[ordered[0]] = { x: cx - 105, y: cy };
      pos[ordered[1]] = { x: cx + 105, y: cy };
      return pos;
    }

    // Order states with q0 first (at angle π, left side) followed by others clockwise
    const ordered = [initialState].concat(
      states.filter(function (s) { return s !== initialState; })
    );
    const rx = Math.min(width * 0.34, 175);
    const ry = Math.min(height * 0.27, 92);

    for (let i = 0; i < n; i++) {
      const angle = Math.PI + (2 * Math.PI * i) / n;
      pos[ordered[i]] = {
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle)
      };
    }
    return pos;
  }

  /**
   * Render a DFA into a container DOM element as an inline SVG.
   *
   * @param {HTMLElement} container - Target DOM element to populate.
   * @param {Object} dfa - Validated DFA { states, alphabet, initialState, finalStates, transitions }.
   * @param {Object} [options] - Optional settings { unreachableStates: string[] }.
   */
  function renderDFA(container, dfa, options) {
    container.innerHTML = "";
    const width = 520;
    const height = 340;
    const nodeRadius = 24;
    const markerId = "arrow-" + Math.random().toString(36).slice(2, 8);

    const svg = el("svg", {
      viewBox: "0 0 " + width + " " + height,
      class: "dfa-svg",
      role: "img",
      "aria-label": "DFA state transition diagram"
    });

    // Arrowhead marker definition
    const defs = el("defs");
    const marker = el("marker", {
      id: markerId,
      viewBox: "0 0 10 10",
      refX: 9,
      refY: 5,
      markerWidth: 6,
      markerHeight: 6,
      orient: "auto-start-reverse"
    });
    marker.appendChild(el("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "#334155" }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    const positions = computePositions(dfa.states, dfa.initialState, width, height);
    const finalSet = new Set(dfa.finalStates);
    const unreachableSet = new Set((options && options.unreachableStates) || []);

    // Group transitions by (from, to) pair so parallel edges share one labeled arrow
    const edgeMap = new Map();
    for (let i = 0; i < dfa.states.length; i++) {
      const from = dfa.states[i];
      for (let j = 0; j < dfa.alphabet.length; j++) {
        const sym = dfa.alphabet[j];
        const to = dfa.transitions[from][sym];
        const key = from + "->" + to;
        if (!edgeMap.has(key)) {
          edgeMap.set(key, { from: from, to: to, symbols: [] });
        }
        edgeMap.get(key).symbols.push(sym);
      }
    }

    // 1. Draw transition edges
    const edgesGroup = el("g", { class: "svg-edges" });
    edgeMap.forEach(function (edge) {
      const p1 = positions[edge.from];
      const p2 = positions[edge.to];
      const labelText = edge.symbols.join(", ");
      const isDimmed = unreachableSet.has(edge.from);
      const strokeColor = isDimmed ? "#94a3b8" : "#334155";

      if (edge.from === edge.to) {
        // Self-loop pointing outward from diagram center; point upward for initialState
        // so it never overlaps the horizontal START arrow on the left.
        const cx = width / 2 + 12;
        const cy = height / 2 + 8;
        let dx = p1.x - cx;
        let dy = p1.y - cy;
        const dist = Math.hypot(dx, dy);
        let nx = 0;
        let ny = -1;
        if (edge.from !== dfa.initialState && dist > 5 && dfa.states.length > 2) {
          nx = dx / dist;
          ny = dy / dist;
        }
        const perpX = -ny;
        const perpY = nx;

        const startX = p1.x + (nx * 0.85 - perpX * 0.48) * nodeRadius;
        const startY = p1.y + (ny * 0.85 - perpY * 0.48) * nodeRadius;
        const endX = p1.x + (nx * 0.85 + perpX * 0.48) * nodeRadius;
        const endY = p1.y + (ny * 0.85 + perpY * 0.48) * nodeRadius;

        const c1x = p1.x + (nx * 64 - perpX * 34);
        const c1y = p1.y + (ny * 64 - perpY * 34);
        const c2x = p1.x + (nx * 64 + perpX * 34);
        const c2y = p1.y + (ny * 64 + perpY * 34);

        const path = el("path", {
          d: "M " + startX.toFixed(1) + " " + startY.toFixed(1) +
             " C " + c1x.toFixed(1) + " " + c1y.toFixed(1) + ", " +
             c2x.toFixed(1) + " " + c2y.toFixed(1) + ", " +
             endX.toFixed(1) + " " + endY.toFixed(1),
          fill: "none",
          stroke: strokeColor,
          "stroke-width": 1.6,
          "marker-end": "url(#" + markerId + ")"
        });
        if (isDimmed) {
          path.setAttribute("stroke-dasharray", "4 3");
        }
        edgesGroup.appendChild(path);

        const lx = p1.x + nx * 62;
        const ly = p1.y + ny * 62;
        edgesGroup.appendChild(createLabel(lx, ly, labelText));
      } else {
        const hasReverse = edgeMap.has(edge.to + "->" + edge.from);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const perpX = -uy;
        const perpY = ux;

        // Curve offset if reverse edge exists so arrows never collide
        const curveOffset = hasReverse ? 28 : 0;
        const midX = (p1.x + p2.x) / 2 + perpX * curveOffset;
        const midY = (p1.y + p2.y) / 2 + perpY * curveOffset;

        // Tangent directions at start and end for clean circle boundary clipping
        const sDx = midX - p1.x;
        const sDy = midY - p1.y;
        const sLen = Math.hypot(sDx, sDy) || 1;
        const startX = p1.x + (sDx / sLen) * nodeRadius;
        const startY = p1.y + (sDy / sLen) * nodeRadius;

        const eDx = p2.x - midX;
        const eDy = p2.y - midY;
        const eLen = Math.hypot(eDx, eDy) || 1;
        const endX = p2.x - (eDx / eLen) * (nodeRadius + 2);
        const endY = p2.y - (eDy / eLen) * (nodeRadius + 2);

        const d = curveOffset === 0
          ? "M " + startX.toFixed(1) + " " + startY.toFixed(1) +
            " L " + endX.toFixed(1) + " " + endY.toFixed(1)
          : "M " + startX.toFixed(1) + " " + startY.toFixed(1) +
            " Q " + midX.toFixed(1) + " " + midY.toFixed(1) +
            " " + endX.toFixed(1) + " " + endY.toFixed(1);

        const path = el("path", {
          d: d,
          fill: "none",
          stroke: strokeColor,
          "stroke-width": 1.6,
          "marker-end": "url(#" + markerId + ")"
        });
        if (isDimmed) {
          path.setAttribute("stroke-dasharray", "4 3");
        }
        edgesGroup.appendChild(path);

        // Label positioned slightly off-center (t=0.38) so crossing diagonals never collide
        const t = 0.38;
        const oneMinusT = 1 - t;
        const labelX = curveOffset === 0
          ? startX + (endX - startX) * t + perpX * 12
          : oneMinusT * oneMinusT * startX + 2 * oneMinusT * t * midX + t * t * endX + perpX * 10;
        const labelY = curveOffset === 0
          ? startY + (endY - startY) * t + perpY * 12
          : oneMinusT * oneMinusT * startY + 2 * oneMinusT * t * midY + t * t * endY + perpY * 10;

        edgesGroup.appendChild(createLabel(labelX, labelY, labelText));
      }
    });
    svg.appendChild(edgesGroup);

    // 2. Draw START arrow pointing into initial state q0
    const startPos = positions[dfa.initialState];
    const arrowStartX = Math.max(16, startPos.x - nodeRadius - 36);
    const arrowEndX = startPos.x - nodeRadius - 3;
    svg.appendChild(
      el("line", {
        x1: arrowStartX,
        y1: startPos.y,
        x2: arrowEndX,
        y2: startPos.y,
        stroke: "#1d4ed8",
        "stroke-width": 2,
        "marker-end": "url(#" + markerId + ")"
      })
    );
    const startLabel = el("text", {
      x: arrowStartX + 4,
      y: startPos.y - 8,
      "font-size": "10",
      "font-weight": "700",
      fill: "#1d4ed8"
    });
    startLabel.textContent = "START";
    svg.appendChild(startLabel);

    // 3. Draw state circles and labels
    const nodesGroup = el("g", { class: "svg-nodes" });
    for (let i = 0; i < dfa.states.length; i++) {
      const state = dfa.states[i];
      const p = positions[state];
      const isInitial = state === dfa.initialState;
      const isFinal = finalSet.has(state);
      const isUnreachable = unreachableSet.has(state);

      const g = el("g");
      const outerCircle = el("circle", {
        cx: p.x,
        cy: p.y,
        r: nodeRadius,
        fill: isUnreachable ? "#f1f5f9" : isInitial ? "#eff6ff" : "#ffffff",
        stroke: isUnreachable ? "#94a3b8" : isInitial ? "#1d4ed8" : "#1e293b",
        "stroke-width": isInitial ? 2.2 : 1.8
      });
      if (isUnreachable) {
        outerCircle.setAttribute("stroke-dasharray", "4 3");
      }
      g.appendChild(outerCircle);

      if (isFinal) {
        g.appendChild(
          el("circle", {
            cx: p.x,
            cy: p.y,
            r: nodeRadius - 5,
            fill: "none",
            stroke: isUnreachable ? "#94a3b8" : isInitial ? "#1d4ed8" : "#1e293b",
            "stroke-width": 1.5
          })
        );
      }

      const fontSize = state.length > 5 ? "10" : state.length > 3 ? "11" : "13";
      const text = el("text", {
        x: p.x,
        y: p.y + 4,
        "text-anchor": "middle",
        "font-size": fontSize,
        "font-weight": "600",
        fill: isUnreachable ? "#64748b" : "#0f172a"
      });
      text.textContent = state;
      g.appendChild(text);

      nodesGroup.appendChild(g);
    }
    svg.appendChild(nodesGroup);

    container.appendChild(svg);
  }

  /**
   * Create a pill-backed SVG text label so edge labels stay legible over lines.
   */
  function createLabel(x, y, textValue) {
    const g = el("g");
    const boxWidth = Math.max(18, textValue.length * 7 + 8);
    g.appendChild(
      el("rect", {
        x: x - boxWidth / 2,
        y: y - 9,
        width: boxWidth,
        height: 16,
        rx: 4,
        fill: "#ffffff",
        stroke: "#cbd5e1",
        "stroke-width": 0.8
      })
    );
    const txt = el("text", {
      x: x,
      y: y + 3,
      "text-anchor": "middle",
      "font-size": "11",
      "font-weight": "600",
      fill: "#0f172a"
    });
    txt.textContent = textValue;
    g.appendChild(txt);
    return g;
  }

  if (root) {
    root.AutoMinSVG = { renderDFA: renderDFA };
  }
})(typeof window !== "undefined" ? window : globalThis);
