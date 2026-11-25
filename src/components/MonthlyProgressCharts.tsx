import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { BarChart3, BookOpenCheck, CalendarDays, Flame, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  buildMonthlyChartData,
  MONTHLY_STATS_STORAGE_KEY,
  MonthlyChartRange,
  parseMonthlyStats
} from '@/lib/monthly-stats';
import { APP_STORAGE_CHANGED_EVENT, getStoredValue } from '@/lib/user-storage';

interface MonthlyProgressChartsProps {
  darkMode: boolean;
}

const RANGE_OPTIONS: Array<[MonthlyChartRange, string]> = [
  ['7d', 'آخر 7 أيام'],
  ['month', 'هذا الشهر'],
  ['30d', 'آخر 30 يومًا']
];

const MEMORIZE_BY_SURAH_KEY = 'quranMemorizeProgressBySurah';
const AZKAR_PROGRESS_KEY = 'quranAzkarProgress';

function readJsonRecord<T>(rawKey: string, fallback: T): T {
  try {
    const raw = getStoredValue(rawKey);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as T;
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  darkMode: boolean;
  pointsByLabel: Map<string, string>;
  label?: string;
  unit: string;
}

function ArabicChartTooltip({ active, payload, darkMode, pointsByLabel, label, unit }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const fullDate = (label && pointsByLabel.get(label)) || label || '';

  return (
    <div
      dir="rtl"
      className={`rounded-xl border px-3 py-2 text-xs shadow-lg ${
        darkMode
          ? 'border-slate-700 bg-slate-900/95 text-slate-100'
          : 'border-emerald-100 bg-white/95 text-slate-800'
      }`}
    >
      <p className="mb-1.5 font-bold">{fullDate}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name ?? idx}`} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || '#10b981' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-bold">
              {entry.value ?? 0} {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MonthlyProgressCharts({ darkMode }: MonthlyProgressChartsProps) {
  const [range, setRange] = useState<MonthlyChartRange>('30d');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const handleStorageChange = (event: Event) => {
      const detail = (event as CustomEvent<{ key?: string }>).detail;
      const changedKey = detail?.key;
      if (
        !changedKey ||
        changedKey === MONTHLY_STATS_STORAGE_KEY ||
        changedKey === MEMORIZE_BY_SURAH_KEY ||
        changedKey === AZKAR_PROGRESS_KEY
      ) {
        setRevision((value) => value + 1);
      }
    };

    window.addEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChange);
    return () => {
      window.removeEventListener(APP_STORAGE_CHANGED_EVENT, handleStorageChange);
    };
  }, []);

  const chartData = useMemo(() => {
    const stats = parseMonthlyStats(getStoredValue(MONTHLY_STATS_STORAGE_KEY));
    const memorizedBySurah = readJsonRecord<Record<number, number[]>>(MEMORIZE_BY_SURAH_KEY, {});
    const completedAzkar = readJsonRecord<Record<string, number>>(AZKAR_PROGRESS_KEY, {});

    return buildMonthlyChartData({
      stats,
      range,
      memorizedBySurah,
      completedAzkar
    });
  }, [range, revision]);

  const pointsByLabel = useMemo(() => {
    const map = new Map<string, string>();
    chartData.points.forEach((point) => {
      map.set(point.label, point.fullDateLabel);
    });
    return map;
  }, [chartData.points]);

  const axisTickColor = darkMode ? '#94a3b8' : '#64748b';
  const gridColor = darkMode ? 'rgba(148, 163, 184, 0.16)' : 'rgba(16, 185, 129, 0.14)';
  const hasAnyProgress =
    chartData.summary.totalMemorizedVerses > 0 ||
    chartData.summary.totalAzkarRepetitions > 0 ||
    chartData.summary.totalLifetimeMemorizedVerses > 0;

  return (
    <Card
      data-testid="monthly-progress-charts"
      className={`mb-5 ${darkMode ? 'bg-slate-800 border-slate-700' : 'spiritual-surface border-emerald-100'}`}
    >
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <BarChart3 className="h-5 w-5 text-emerald-600" />
              الرسوم البيانية لتقدم الشهر
            </CardTitle>
            <p className={`mt-1 text-xs sm:text-sm ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              متابعة بصرية لحفظ القرآن الكريم وتكرار الأذكار يومًا بيوم
            </p>
          </div>

          <div
            role="group"
            aria-label="نطاق الرسم البياني"
            className={`inline-flex rounded-xl border p-1 gap-1 self-start sm:self-auto ${
              darkMode ? 'border-slate-700 bg-slate-900/60' : 'border-emerald-100 bg-white/80'
            }`}
          >
            {RANGE_OPTIONS.map(([optionValue, label]) => {
              const isSelected = range === optionValue;
              return (
                <button
                  key={optionValue}
                  type="button"
                  onClick={() => setRange(optionValue)}
                  aria-pressed={isSelected}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : darkMode
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-600 hover:bg-emerald-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div
            data-testid="monthly-summary-memorized"
            className={`rounded-xl border p-3 ${
              darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-emerald-100 bg-emerald-50/70'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>آيات محفوظة</span>
              <BookOpenCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1 text-xl font-bold text-emerald-600">
              {chartData.summary.totalMemorizedVerses}
            </p>
            <p className={`text-[11px] mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              الإجمالي الكلي: {chartData.summary.totalLifetimeMemorizedVerses} آية
            </p>
          </div>

          <div
            data-testid="monthly-summary-azkar"
            className={`rounded-xl border p-3 ${
              darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-amber-100 bg-amber-50/70'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>تكرار الأذكار</span>
              <Sparkles className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1 text-xl font-bold text-amber-600">
              {chartData.summary.totalAzkarRepetitions}
            </p>
            <p className={`text-[11px] mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              المتوسط اليومي: {chartData.summary.averageDailyAzkar}
            </p>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-teal-100 bg-teal-50/70'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>أيام النشاط</span>
              <CalendarDays className="h-4 w-4 text-teal-600" />
            </div>
            <p className="mt-1 text-xl font-bold text-teal-600">
              {chartData.summary.activeDaysCount}
            </p>
            <p className={`text-[11px] mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              من أصل {chartData.points.length} يوم
            </p>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-orange-100 bg-orange-50/70'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>أفضل يوم</span>
              <Flame className="h-4 w-4 text-orange-500" />
            </div>
            <p className="mt-1 text-base sm:text-lg font-bold text-orange-600 truncate">
              {chartData.summary.bestDayLabel || 'لا يوجد بعد'}
            </p>
            <p className={`text-[11px] mt-0.5 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              أعلى نشاط يومي مسجّل
            </p>
          </div>
        </div>

        {!hasAnyProgress && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs sm:text-sm ${
              darkMode
                ? 'border-slate-700 bg-slate-900/45 text-slate-300'
                : 'border-emerald-100 bg-white/90 text-slate-600'
            }`}
          >
            لم تسجّل آيات محفوظة أو أذكارًا خلال هذه الفترة بعد — ابدأ بحفظ آية في صفحة «التحفيظ» أو تسبيحة في «الأذكار» وستظهر منحنيات تقدمك هنا فورًا.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div
            data-testid="memorization-chart-card"
            className={`rounded-2xl border p-3.5 sm:p-4 ${
              darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-emerald-100 bg-white/90'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold">تقدم حفظ القرآن الكريم</h3>
                <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  الآيات المحفوظة يوميًا والمجموع التراكمي
                </p>
              </div>
              <Badge variant="outline" className="border-emerald-300 text-emerald-700 dark:text-emerald-300">
                آيات
              </Badge>
            </div>

            <div dir="ltr" className="h-[240px] sm:h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData.points} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="memorizedCumulativeFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="memorizedDailyFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={18}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={32}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={
                      <ArabicChartTooltip
                        darkMode={darkMode}
                        pointsByLabel={pointsByLabel}
                        unit="آية"
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                  <Area
                    type="monotone"
                    dataKey="cumulativeMemorized"
                    name="الإجمالي التراكمي"
                    stroke="#059669"
                    strokeWidth={2.4}
                    fillOpacity={1}
                    fill="url(#memorizedCumulativeFill)"
                    isAnimationActive={false}
                    dot={(dotProps) =>
                      (dotProps.value ?? 0) > 0 && dotProps.cx != null && dotProps.cy != null ? (
                        <circle
                          key={`cum-${dotProps.index}`}
                          cx={dotProps.cx}
                          cy={dotProps.cy}
                          r={4}
                          fill="#059669"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <g key={`cum-${dotProps.index}`} />
                      )
                    }
                    activeDot={{ r: 5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="memorizedVerses"
                    name="حفظ اليوم"
                    stroke="#0d9488"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#memorizedDailyFill)"
                    isAnimationActive={false}
                    dot={(dotProps) =>
                      (dotProps.value ?? 0) > 0 && dotProps.cx != null && dotProps.cy != null ? (
                        <circle
                          key={`day-${dotProps.index}`}
                          cx={dotProps.cx}
                          cy={dotProps.cy}
                          r={3.5}
                          fill="#0d9488"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <g key={`day-${dotProps.index}`} />
                      )
                    }
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div
            data-testid="azkar-chart-card"
            className={`rounded-2xl border p-3.5 sm:p-4 ${
              darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-amber-100 bg-white/90'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-bold">تكرار الأذكار خلال الشهر</h3>
                <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  مجموع التكرارات اليومية في جميع الفئات
                </p>
              </div>
              <Badge variant="outline" className="border-amber-300 text-amber-700 dark:text-amber-300">
                ذكر
              </Badge>
            </div>

            <div dir="ltr" className="h-[240px] sm:h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData.points} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={18}
                  />
                  <YAxis
                    allowDecimals={false}
                    width={32}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    content={
                      <ArabicChartTooltip
                        darkMode={darkMode}
                        pointsByLabel={pointsByLabel}
                        unit="تكرار"
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                  <Bar
                    dataKey="azkarRepetitions"
                    name="تكرار الأذكار اليومي"
                    fill="#d97706"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {chartData.azkarCategoryDistribution.map((category) => (
            <div
              key={category.key}
              className={`rounded-xl border p-2.5 ${
                darkMode ? 'border-slate-700 bg-slate-900/45' : 'border-amber-100 bg-white/85'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold">{category.name}</span>
                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                  {category.completed}/{category.total}
                </span>
              </div>
              <Progress value={category.percent} className="h-1.5" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
