import { memo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { colorOf, labelOf } from "../algorithms.js";

const axis = { stroke: "#6f8aa3", fontSize: 12, tickLine: false };
const tooltipStyle = { background: "#102840", border: "1px solid #22456a", color: "#e6edf3", fontSize: 13 };

const steps = (points) => points.filter((p, i) => i === 0 || i === points.length - 1 || p.y !== points[i - 1].y);

export const ConvergenceChart = memo(function ConvergenceChart({ history, height = 300, greedy = 23, unit = "evaluations" }) {
  const algorithms = [...new Set(history.map((h) => h.algorithm))];
  const series = algorithms.map((a) => ({ name: a, data: steps(history.filter((h) => h.algorithm === a).map((h) => ({ x: h.evaluations, y: h.fitness }))) }));
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
          <CartesianGrid stroke="#183552" />
          <XAxis dataKey="x" type="number" domain={[0, "dataMax"]} {...axis} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
          <YAxis {...axis} domain={[0, "auto"]} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `${v} ${unit}`} />
          {greedy !== null && <ReferenceLine y={greedy} stroke="#9bb2c6" strokeDasharray="5 5" />}
          {series.map((s) => (
            <Line key={s.name} data={s.data} dataKey="y" name={labelOf(s.name)} type="stepAfter" stroke={colorOf(s.name)} strokeWidth={2.5} dot={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <div className="legend">
        {series.map((s) => (
          <span key={s.name}><i className="algo-swatch" style={{ background: colorOf(s.name) }} />{labelOf(s.name)}</span>
        ))}
        {greedy !== null && <span><i className="algo-swatch" style={{ background: "transparent", border: "1px dashed #9bb2c6" }} />Greedy start, {greedy}</span>}
      </div>
    </div>
  );
});

export function LiveChart({ points, color, height = 240 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={points} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
        <CartesianGrid stroke="#183552" />
        <XAxis dataKey="evaluations" type="number" domain={[0, "dataMax"]} {...axis} />
        <YAxis {...axis} domain={[0, "auto"]} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `${v} evaluations`} />
        <Line dataKey="best" name="Best fitness" type="stepAfter" stroke={color} strokeWidth={2.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export const StripPlot = memo(function StripPlot({ summary, runs }) {
  const rows = summary.filter((s) => s.algorithm !== "Greedy");
  const max = Math.max(24, ...runs.map((r) => r.fitness));
  const greedy = summary.find((s) => s.algorithm === "Greedy");
  const W = 640;
  const pad = 110;
  const x = (v) => pad + (v / max) * (W - pad - 20);
  const rowH = 46;
  return (
    <svg viewBox={`0 0 ${W} ${rows.length * rowH + 40}`} width="100%" role="img" aria-label="Fitness of every run, per algorithm">
      {[0, 5, 10, 15, 20].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={10} y2={rows.length * rowH + 10} stroke="#183552" />
          <text x={x(t)} y={rows.length * rowH + 30} fill="#6f8aa3" fontSize="12" textAnchor="middle">{t}</text>
        </g>
      ))}
      {greedy && (
        <g>
          <line x1={x(greedy.best)} x2={x(greedy.best)} y1={10} y2={rows.length * rowH + 10} stroke="#9bb2c6" strokeDasharray="5 5" />
          <text x={x(greedy.best) - 6} y={22} fill="#9bb2c6" fontSize="12" textAnchor="end">greedy {greedy.best}</text>
        </g>
      )}
      {rows.map((s, i) => {
        const y = 10 + i * rowH + rowH / 2;
        const mine = runs.filter((r) => r.algorithm === s.algorithm);
        return (
          <g key={s.algorithm}>
            <text x={0} y={y + 4} fill="#e6edf3" fontSize="14" fontWeight="600">{labelOf(s.algorithm)}</text>
            <line x1={x(s.best)} x2={x(s.worst)} y1={y} y2={y} stroke={colorOf(s.algorithm)} strokeWidth="2" opacity="0.5" />
            {mine.map((r) => (
              <circle key={r.seed} cx={x(r.fitness)} cy={y} r="6" fill={colorOf(s.algorithm)} opacity="0.85">
                <title>{`${labelOf(s.algorithm)}, seed ${r.seed}: fitness ${r.fitness}`}</title>
              </circle>
            ))}
            <line x1={x(s.mean)} x2={x(s.mean)} y1={y - 12} y2={y + 12} stroke="#e6edf3" strokeWidth="2" />
          </g>
        );
      })}
    </svg>
  );
});
