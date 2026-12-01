/**
 * Scientific keypad presets (CalcES style), grouped by category.
 *
 * Data only — no JSX. `insert` is TeX-ready (for the answer) and the label is
 * what the student sees on the key.
 */

export interface KeypadKey {
  label: string;
  insert: string;
  /** Optional caret offset from the end (e.g. inside `\frac{}{}`). */
  cursorBack?: number;
}

export interface KeypadCategory {
  id: string;
  title: string;
  keys: KeypadKey[];
}

export const KEYPAD_CATEGORIES: KeypadCategory[] = [
  {
    id: "algebra",
    title: "Aljabar & Pangkat",
    keys: [
      { label: "a/b", insert: "\\frac{a}{b}", cursorBack: 5 },
      { label: "√x", insert: "\\sqrt{x}", cursorBack: 2 },
      { label: "x²", insert: "^{2}" },
      { label: "xⁿ", insert: "^{n}" },
      { label: "a₁", insert: "_{1}" },
      { label: "×10ⁿ", insert: "\\times 10^{n}", cursorBack: 2 },
      { label: "×", insert: "\\times " },
      { label: "÷", insert: "\\div " },
      { label: "≠", insert: "\\neq " },
      { label: "≤", insert: "\\leq " },
      { label: "≥", insert: "\\geq " },
      { label: "|x|", insert: "\\left| x \\right|", cursorBack: 11 },
    ],
  },
  {
    id: "trig-log",
    title: "Trig & Log",
    keys: [
      { label: "sin", insert: "\\sin " },
      { label: "cos", insert: "\\cos " },
      { label: "tan", insert: "\\tan " },
      { label: "sin⁻¹", insert: "\\arcsin " },
      { label: "cos⁻¹", insert: "\\arccos " },
      { label: "tan⁻¹", insert: "\\arctan " },
      { label: "log", insert: "\\log_{10} " },
      { label: "ln", insert: "\\ln " },
      { label: "eˣ", insert: "e^{x}" },
      { label: "π", insert: "\\pi " },
      { label: "°", insert: "^{\\circ}" },
    ],
  },
  {
    id: "calculus-greek",
    title: "Kalkulus & Yunani",
    keys: [
      { label: "∫", insert: "\\int_{a}^{b} ", cursorBack: 6 },
      { label: "d/dx", insert: "\\frac{d}{dx} " },
      { label: "Σ", insert: "\\sum_{i=1}^{n} ", cursorBack: 6 },
      { label: "lim", insert: "\\lim_{x \\to 0} " },
      { label: "Δ", insert: "\\Delta " },
      { label: "λ", insert: "\\lambda " },
      { label: "θ", insert: "\\theta " },
      { label: "Ω", insert: "\\Omega " },
      { label: "ω", insert: "\\omega " },
      { label: "μ", insert: "\\mu " },
      { label: "ε", insert: "\\varepsilon " },
      { label: "ρ", insert: "\\rho " },
    ],
  },
  {
    id: "chemistry-units",
    title: "Kimia & Satuan",
    keys: [
      { label: "→", insert: "\\rightarrow " },
      { label: "⇌", insert: "\\rightleftharpoons " },
      { label: "↑", insert: "\\uparrow " },
      { label: "°C", insert: "\\,{}^{\\circ}\\mathrm{C}" },
      { label: "m/s²", insert: "\\;\\mathrm{m/s^2}" },
      { label: "N", insert: "\\;\\mathrm{N}" },
      { label: "J", insert: "\\;\\mathrm{J}" },
      { label: "mol", insert: "\\;\\mathrm{mol}" },
      { label: "M", insert: "\\;\\mathrm{M}" },
      { label: "Pa", insert: "\\;\\mathrm{Pa}" },
      { label: "Ω", insert: "\\;\\Omega" },
      { label: "C", insert: "\\;\\mathrm{C}" },
      { label: "ε₀", insert: "\\varepsilon_0 " },
      { label: "μ₀", insert: "\\mu_0 " },
    ],
  },
];
