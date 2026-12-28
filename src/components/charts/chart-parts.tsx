import type { ReactNode } from "react";

/** Info-bulle commune à tous les graphiques. */
export function TooltipBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pointer-events-none rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-lg shadow-black/10">
      <p className="mb-0.5 text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}

/** Entrée de légende d'un graphique en barres. */
export const LegendSwatch = ({ color, children }: { color: string; children: string }) => (
  <span className="inline-flex items-center gap-2">
    <span aria-hidden className="size-2.5 rounded-[3px]" style={{ backgroundColor: color }} />
    {children}
  </span>
);

/** Les mêmes données sous forme de tableau, pour les lecteurs d'écran. */
export function ChartTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    // Un <table> ignore la hauteur imposée par `sr-only` et allongerait la page.
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const axisTick = { fill: "var(--muted-foreground)", fontSize: 12 };
