import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  IndianRupee,
  Briefcase,
  GraduationCap,
  Info,
  Loader2,
  MapPin,
  Laptop,
  Award,
} from 'lucide-react';
import type { CompensationBucket, CompensationInsightsResponse } from '../types';
import { intelligenceApi } from '../services/api';

function formatInrCompact(value: number, period: 'year' | 'month'): string {
  if (!value || Number.isNaN(value)) return '—';
  if (period === 'year') {
    const lpa = value / 100000;
    return `₹${lpa >= 10 ? lpa.toFixed(1) : lpa.toFixed(2)} LPA`;
  }
  return `₹${Math.round(value).toLocaleString('en-IN')}/mo`;
}

export const SalaryInsightsView: React.FC = () => {
  const [data, setData] = useState<CompensationInsightsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'job' | 'internship'>('job');

  useEffect(() => {
    let mounted = true;
    intelligenceApi
      .getCompensationInsights()
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Unable to load compensation insights.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-16 flex flex-col items-center justify-center text-[#64748B]">
        <Loader2 className="w-8 h-8 animate-spin text-[#5145E5] mb-3" />
        <p className="text-sm font-medium">Aggregating live compensation ranges from portal listings...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-2xl p-6 text-sm text-rose-700 dark:text-rose-300">
        {error || 'No compensation data available.'}
      </div>
    );
  }

  const summary = data.datasetSummary;
  const period: 'year' | 'month' = mode === 'job' ? 'year' : 'month';
  const categoryBuckets = mode === 'job' ? data.jobsByCategory : data.internshipsByCategory;
  const locationBuckets = mode === 'job' ? data.jobsByLocation : data.internshipsByLocation;
  const workModeBuckets = mode === 'job' ? data.jobsByWorkMode : data.internshipsByWorkMode;

  const toChartRows = (buckets: CompensationBucket[]) =>
    buckets.map((b) => ({
      label: b.label,
      count: b.count,
      min: period === 'year' ? Number((b.min / 100000).toFixed(2)) : Math.round(b.min),
      avg: period === 'year' ? Number((b.avg / 100000).toFixed(2)) : Math.round(b.avg),
      max: period === 'year' ? Number((b.max / 100000).toFixed(2)) : Math.round(b.max),
    }));

  const unitLabel = period === 'year' ? 'LPA (₹ Lakhs/yr)' : '₹ / month';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5145E5] dark:text-indigo-400 mb-1">
              <IndianRupee className="w-4 h-4" />
              Portal Dataset Benchmarks
            </div>
            <h1 className="text-2xl font-bold text-[#172033] dark:text-white tracking-tight">
              Salary & Stipend Insights
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400 mt-1">
              Real-time aggregation of annual job packages and monthly internship stipends across active CareerOrbit listings.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-[#F7F8FF] dark:bg-slate-800 p-1 border border-[#E7E9F4] dark:border-slate-700 self-start">
            <button
              type="button"
              onClick={() => setMode('job')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'job'
                  ? 'bg-white dark:bg-slate-900 text-[#5145E5] dark:text-indigo-400 shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Jobs ({summary.activeJobsCount})
            </button>
            <button
              type="button"
              onClick={() => setMode('internship')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                mode === 'internship'
                  ? 'bg-white dark:bg-slate-900 text-[#5145E5] dark:text-indigo-400 shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              Internships ({summary.activeInternshipsCount})
            </button>
          </div>
        </div>

        {/* Honest dataset estimate note */}
        <div className="mt-4 flex items-start gap-2.5 p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700 text-xs text-[#64748B] dark:text-slate-300">
          <Info className="w-4 h-4 text-[#06B6D4] shrink-0 mt-0.5" />
          <span>{summary.isEstimatedDisclaimer}</span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-5 shadow-sm">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Average Job Package
          </div>
          <div className="text-2xl font-bold text-[#172033] dark:text-white tabular-nums mt-1">
            {formatInrCompact(summary.avgJobAnnual, 'year')}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-500 mt-1 tabular-nums">
            Range: {formatInrCompact(summary.minJobAnnual, 'year')} – {formatInrCompact(summary.maxJobAnnual, 'year')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-5 shadow-sm">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Average Internship Stipend
          </div>
          <div className="text-2xl font-bold text-[#5145E5] dark:text-indigo-400 tabular-nums mt-1">
            {formatInrCompact(summary.avgInternshipMonthly, 'month')}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-500 mt-1 tabular-nums">
            Range: {formatInrCompact(summary.minInternshipMonthly, 'month')} – {formatInrCompact(summary.maxInternshipMonthly, 'month')}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-5 shadow-sm">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Active Full-Time Listings
          </div>
          <div className="text-2xl font-bold text-[#172033] dark:text-white tabular-nums mt-1">
            {summary.activeJobsCount}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-500 mt-1">
            With disclosed annual ranges
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-5 shadow-sm">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Active Internship Listings
          </div>
          <div className="text-2xl font-bold text-[#06B6D4] tabular-nums mt-1">
            {summary.activeInternshipsCount}
          </div>
          <div className="text-[11px] text-[#64748B] dark:text-slate-500 mt-1">
            With disclosed monthly stipends
          </div>
        </div>
      </div>

      {/* Category Comparison Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#172033] dark:text-white">
              {mode === 'job' ? 'Job Salary Ranges by Category' : 'Internship Stipends by Category'}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Minimum, average, and maximum disclosed compensation ({unitLabel})
            </p>
          </div>
        </div>
        {categoryBuckets.length === 0 ? (
          <div className="h-64 flex items-center justify-center rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 text-sm text-[#64748B]">
            No active {mode} compensation records available yet.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={toChartRows(categoryBuckets)}
                margin={{ top: 8, right: 16, left: 0, bottom: 28 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" opacity={0.6} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  angle={-15}
                  textAnchor="end"
                  interval={0}
                  height={52}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => (period === 'year' ? `₹${v}L` : `₹${Math.round(v / 1000)}k`)}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    period === 'year'
                      ? `₹${value} LPA`
                      : `₹${Number(value).toLocaleString('en-IN')}/mo`,
                    String(name),
                  ]}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E7E9F4', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="min" name="Min" fill="#94A3B8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="avg" name="Average" fill="#5145E5" radius={[6, 6, 0, 0]} />
                <Bar dataKey="max" name="Max" fill="#06B6D4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Location & Work Mode Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2 mb-4">
            <MapPin className="w-4 h-4 text-[#5145E5]" />
            By Location
          </h2>
          {locationBuckets.length === 0 ? (
            <div className="h-56 flex items-center justify-center rounded-xl bg-[#F7F8FF] dark:bg-slate-800/40 text-xs text-[#64748B]">
              No location records available.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={toChartRows(locationBuckets.slice(0, 8))}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E9F4" opacity={0.6} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => (period === 'year' ? `₹${v}L` : `₹${Math.round(v / 1000)}k`)}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={100}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [
                      period === 'year'
                        ? `₹${value} LPA`
                        : `₹${Number(value).toLocaleString('en-IN')}/mo`,
                      'Avg',
                    ]}
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E7E9F4', fontSize: '12px' }}
                  />
                  <Bar dataKey="avg" fill="#7C3AED" radius={[0, 6, 6, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E7E9F4] dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2 mb-3">
              <Laptop className="w-4 h-4 text-[#06B6D4]" />
              By Work Mode
            </h2>
            {workModeBuckets.length === 0 ? (
              <p className="text-xs text-[#64748B]">No work mode breakdown available.</p>
            ) : (
              <div className="space-y-2.5">
                {workModeBuckets.map((bucket) => (
                  <div
                    key={bucket.label}
                    className="p-3 rounded-xl bg-[#F7F8FF] dark:bg-slate-800/60 border border-[#E7E9F4] dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#172033] dark:text-white">
                        {bucket.label}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                        {bucket.count} active {bucket.count === 1 ? 'listing' : 'listings'}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-bold text-[#5145E5] dark:text-indigo-400">
                        {formatInrCompact(bucket.avg, period)}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {formatInrCompact(bucket.min, period)} – {formatInrCompact(bucket.max, period)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {mode === 'job' && data.jobsByExperience.length > 0 && (
            <div className="pt-4 border-t border-[#E7E9F4] dark:border-slate-800">
              <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2 mb-3">
                <Award className="w-4 h-4 text-emerald-500" />
                Job Salaries by Experience Level
              </h2>
              <div className="space-y-2">
                {data.jobsByExperience.map((bucket) => (
                  <div
                    key={bucket.label}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-[#E7E9F4]/60 dark:border-slate-800 last:border-0"
                  >
                    <span className="font-medium text-[#172033] dark:text-slate-200">
                      {bucket.label}{' '}
                      <span className="text-[#64748B] tabular-nums">({bucket.count})</span>
                    </span>
                    <span className="font-bold tabular-nums text-[#172033] dark:text-white">
                      {formatInrCompact(bucket.avg, 'year')} avg
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
