import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFrame, ChartTable, TooltipCard } from './ChartFrame';
import { useChartColors } from './useChartColors';

export interface IntervalGoals {
  label: string;
  goals: number;
}

/** Goals scored per 10-minute window (one series, thin columns, only the peak labelled). */
export function GoalsByIntervalChart({ data, total }: { data: IntervalGoals[]; total: number | null }) {
  const c = useChartColors();
  const peak = data.reduce((m, d) => Math.max(m, d.goals), 0);
  const peakIndex = data.findIndex((d) => d.goals === peak);

  return (
    <ChartFrame
      title="When the goals come"
      subtitle={`Goals scored by match minute${total !== null ? ` · ${total} in total` : ''}`}
      table={
        <ChartTable caption="Goals scored by match minute" headers={['Minutes', 'Goals']} rows={data.map((d) => [d.label, d.goals])} />
      }
      chart={
        <div className="h-60" role="img" aria-label={`Column chart of goals by 10-minute window. Most goals (${peak}) between ${data[peakIndex]?.label ?? ''}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 18, right: 8, bottom: 4, left: -20 }} barCategoryGap="20%">
              <CartesianGrid vertical={false} stroke={c.grid} strokeWidth={1} />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: c.axis }} tick={{ fill: c.muted, fontSize: 11 }} interval={0} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: c.muted, fontSize: 11 }} width={40} />
              <Tooltip
                cursor={{ fill: c.grid, opacity: 0.5 }}
                content={({ active, payload }) => {
                  const d = payload?.[0]?.payload as IntervalGoals | undefined;
                  return active && d ? <TooltipCard color={c.series1} value={`${d.goals} goals`} label={`Minutes ${d.label}`} /> : null;
                }}
              />
              <Bar dataKey="goals" fill={c.series1} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                <LabelList
                  dataKey="goals"
                  position="top"
                  content={(props) => {
                    const { x, y, width, index } = props as { x?: number; y?: number; width?: number; index?: number };
                    if (index !== peakIndex || x === undefined || y === undefined || width === undefined) return null;
                    return (
                      <text x={Number(x) + Number(width) / 2} y={Number(y) - 6} textAnchor="middle" fill={c.ink} fontSize={11} fontWeight={600}>
                        {peak}
                      </text>
                    );
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
    />
  );
}
