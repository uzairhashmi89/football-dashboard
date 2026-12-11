import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFrame, ChartTable, TooltipCard } from './ChartFrame';
import { useChartColors } from './useChartColors';

export interface PositionPoint {
  round: number;
  position: number;
}

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

/** League position after each round (single series, so no legend; 1st at the top). */
export function PositionChart({ points, maxPosition, competition }: { points: PositionPoint[]; maxPosition: number; competition: string }) {
  const c = useChartColors();
  const last = points.at(-1);
  const best = points.reduce((m, p) => Math.min(m, p.position), Infinity);

  return (
    <ChartFrame
      title="League position by round"
      subtitle={last ? `${competition} · now ${ordinal(last.position)}, best ${ordinal(best)}` : competition}
      table={
        <ChartTable
          caption="League position by round"
          headers={['Round', 'Position']}
          rows={points.map((p) => [p.round, ordinal(p.position)])}
        />
      }
      chart={
        <div className="h-60" role="img" aria-label={`Line chart of league position over ${points.length} rounds${last ? `, currently ${ordinal(last.position)}` : ''}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 12, right: 40, bottom: 4, left: -16 }}>
              <CartesianGrid vertical={false} stroke={c.grid} strokeWidth={1} />
              <XAxis
                dataKey="round"
                tickLine={false}
                axisLine={{ stroke: c.axis }}
                tick={{ fill: c.muted, fontSize: 11 }}
                minTickGap={16}
                label={{ value: 'Round', position: 'insideBottomRight', offset: -2, fill: c.muted, fontSize: 11 }}
              />
              <YAxis
                reversed
                domain={[1, Math.max(maxPosition, last?.position ?? 1)]}
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fill: c.muted, fontSize: 11 }}
                width={44}
              />
              <Tooltip
                cursor={{ stroke: c.axis, strokeWidth: 1 }}
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as PositionPoint | undefined;
                  return active && p ? <TooltipCard color={c.series1} value={ordinal(p.position)} label={`After round ${p.round}`} /> : null;
                }}
              />
              <Line
                type="linear"
                dataKey="position"
                stroke={c.series1}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                isAnimationActive={false}
                activeDot={{ r: 5, fill: c.series1, stroke: c.surface, strokeWidth: 2 }}
                dot={(props: { cx?: number; cy?: number; index?: number }) => {
                  const { cx, cy, index } = props;
                  if (index !== points.length - 1 || cx === undefined || cy === undefined || !last) return <g key={`d-${index}`} />;
                  return (
                    <g key="end">
                      <circle cx={cx} cy={cy} r={4} fill={c.series1} stroke={c.surface} strokeWidth={2} />
                      <text x={cx + 8} y={cy + 4} fill={c.ink} fontSize={11} fontWeight={600}>
                        {ordinal(last.position)}
                      </text>
                    </g>
                  );
                }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      }
    />
  );
}
