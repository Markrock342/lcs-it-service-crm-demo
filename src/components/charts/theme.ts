// Restrained chart palette: one accent (teal) for primary series, navy and greys for
// comparison series, muted red only where a value is overdue/at risk. Fixed order.
export const SERIES = ["#0b7d74", "#1f2e52", "#9aa4b5", "#5c9f98", "#4b5567", "#cfd5df", "#2b6f8f", "#b42318"];
export const AXIS = { stroke: "#8a94a6", fontSize: 11, tickLine: false, axisLine: false } as const;
export const GRID = "#ebe8e0";
export const TOOLTIP_STYLE = { borderRadius: 4, border: "1px solid #e4e1d8", fontSize: 12, boxShadow: "0 2px 6px rgba(11,21,48,0.08)", fontFamily: "var(--font-sans)" };
