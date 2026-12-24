import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { compact, money, moneyCompact, shortDate, titleCase } from '../lib/utils';
import { cn } from './ui';

type Kind = 'money' | 'number' | 'percent';
export interface TrendSeries { key: string; label: string; color: string; kind?: Kind }

function formatValue(value: any, kind: Kind = 'number') {
  if (kind === 'money') return money(value);
  if (kind === 'percent') return `${Number(value || 0).toFixed(2)}%`;
  return Number(value || 0).toLocaleString('en-US');
}
function axisValue(value: any, kind: Kind = 'number') {
  if (kind === 'money') return `$${compact(value)}`;
  if (kind === 'percent') return `${value}%`;
  return compact(value);
}

function TrendTooltip({ active, payload, label, series }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[170px] rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-pop backdrop-blur">
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">{shortDate(label)}</p>
      <div className="space-y-1.5">
        {payload.map((p: any) => {
          const s = series.find((x: TrendSeries) => x.key === p.dataKey);
          return (
            <div key={String(p.dataKey)} className="flex items-center justify-between gap-5 text-[12.5px]">
              <span className="flex items-center gap-2 text-slate-500"><span className="h-2 w-2 rounded-full" style={{ background: s?.color || p.color || '#5b4bf5' }} />{s?.label || p.name}</span>
              <span className="font-bold text-ink-900">{formatValue(p.value, s?.kind || 'number')}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AreaTrend({ data, series, xKey = 'date', height = 280, showLegend = true, className }: {
  data: any[]; series: TrendSeries[]; xKey?: string; height?: number; showLegend?: boolean; className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const kinds = new Set(series.map((s) => s.kind || 'number'));
  const yKind: Kind = kinds.size === 1 ? (series[0]?.kind || 'number') : 'number';
  return (
    <div className={className}>
      <div style={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 6, left: -10, bottom: 0 }}>
            <defs>
              {series.map((s, i) => (
                <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={i === 0 ? 0.26 : 0.14} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="4 6" stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey={xKey} tickFormatter={(v) => shortDate(v)} tickLine={false} axisLine={false} minTickGap={34} dy={8} />
            <YAxis tickFormatter={(v) => axisValue(v, yKind)} tickLine={false} axisLine={false} width={54} />
            <Tooltip content={<TrendTooltip series={series} />} cursor={{ stroke: 'var(--chart-cursor)', strokeWidth: 1, strokeDasharray: '4 4' }} />
            {series.map((s, i) => (
              <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.4} fill={`url(#${uid}-${s.key})`}
                dot={false} activeDot={{ r: 4.5, strokeWidth: 2.5, stroke: 'var(--chart-dot-stroke)', fill: s.color }} animationDuration={700 + i * 120} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {showLegend && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-2 text-[12px] font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const DONUT_COLORS = ['#5b4bf5', '#1fc7a8', '#ffb547', '#f472b6', '#38bdf8', '#a78bfa', '#fb7185'];

export function DonutChart({ data, height = 212, centerLabel = 'Total', centerValue, colors = DONUT_COLORS, valueKind = 'money', className }: {
  data: { name: string; value: number }[]; height?: number; centerLabel?: string; centerValue?: string; colors?: string[]; valueKind?: Kind; className?: string;
}) {
  const total = data.reduce((a, d) => a + (Number(d.value) || 0), 0);
  if (!data.length || total <= 0) {
    return <div className={cn('grid place-items-center rounded-2xl bg-slate-50 text-center text-[12.5px] text-slate-400', className)} style={{ height }}>No spend data yet.</div>;
  }
  return (
    <div className={cn('flex flex-col items-center gap-5 sm:flex-row', className)}>
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="94%" paddingAngle={3} cornerRadius={6} stroke="none" startAngle={90} endAngle={-270}>
              {data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
            </Pie>
            <Tooltip
              content={({ active, payload }: any) => {
                if (!active || !payload?.length) return null;
                const p = payload[0];
                return (
                  <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs shadow-pop">
                    <span className="font-semibold text-slate-700">{titleCase(p.name)}</span>
                    <span className="ml-2 font-bold text-ink-900">{formatValue(p.value, valueKind)}</span>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[19px] font-extrabold tracking-tight text-ink-900">{centerValue ?? formatValue(total, valueKind)}</span>
          <span className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">{centerLabel}</span>
        </div>
      </div>
      <div className="w-full flex-1 space-y-2.5">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center justify-between gap-3 text-[12.5px]">
            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[4px]" style={{ background: colors[i % colors.length] }} />
              <span className="truncate">{d.name === 'fixed' ? 'Fixed deals' : titleCase(d.name)}</span>
            </span>
            <span className="shrink-0 font-bold text-ink-900">
              {formatValue(d.value, valueKind)} <span className="ml-1 font-medium text-slate-400">{Math.round((d.value / total) * 100)}%</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BarList({ data, valueKind = 'number', barClass = 'bg-brand-500', className, maxItems = 8 }: {
  data: { name: string; value: number }[]; valueKind?: Kind; barClass?: string; className?: string; maxItems?: number;
}) {
  const rows = [...data].sort((a, b) => b.value - a.value).slice(0, maxItems);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-8 text-center text-[12.5px] text-slate-400">No data to show yet.</p>;
  return (
    <div className={cn('space-y-3.5', className)}>
      {rows.map((r) => (
        <div key={r.name}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[12.5px]">
            <span className="truncate font-medium text-slate-600">{r.name}</span>
            <span className="shrink-0 font-bold text-ink-900">{formatValue(r.value, valueKind)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className={cn('h-full rounded-full transition-all duration-700', barClass)} style={{ width: `${Math.max(4, (r.value / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export { moneyCompact };
