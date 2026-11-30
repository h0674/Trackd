import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Loader2,
  MessageSquareText,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { useAiAssistant } from '../../context/AiAssistantContext';
import type {
  AiAnalyzeResponse,
  AnalyticsFilterParams,
  FilteredAnalyticsResponse,
} from '../../types';
import { AlbumArtwork } from '../album/AlbumArtwork';

interface FilteredAnalyticsPanelProps {
  genre: string;
  decade: string;
  releaseType: 'all' | 'album' | 'song';
  days: string;
  minRating: string;
  scope: 'community' | 'mine';
  onReleaseTypeChange: (val: 'all' | 'album' | 'song') => void;
  onDaysChange: (val: string) => void;
  onMinRatingChange: (val: string) => void;
  onScopeChange: (val: 'community' | 'mine') => void;
}

export function FilteredAnalyticsPanel({
  genre,
  decade,
  releaseType,
  days,
  minRating,
  scope,
  onReleaseTypeChange,
  onDaysChange,
  onMinRatingChange,
  onScopeChange,
}: FilteredAnalyticsPanelProps) {
  const { openAssistant } = useAiAssistant();
  const [analytics, setAnalytics] = useState<FilteredAnalyticsResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [aiReport, setAiReport] = useState<AiAnalyzeResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const activeFilters: AnalyticsFilterParams = {
    ...(genre !== 'all' ? { genre } : {}),
    ...(decade ? { decade: Number(decade) } : {}),
    ...(releaseType !== 'all' ? { releaseType } : {}),
    ...(days ? { days: Number(days) } : {}),
    ...(minRating ? { minRating: Number(minRating) } : {}),
    scope,
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setAiReport(null);

    const qs = new URLSearchParams();
    if (genre !== 'all') qs.set('genre', genre);
    if (decade) qs.set('decade', decade);
    if (releaseType !== 'all') qs.set('releaseType', releaseType);
    if (days) qs.set('days', days);
    if (minRating) qs.set('minRating', minRating);
    qs.set('scope', scope);

    apiFetch<FilteredAnalyticsResponse>(`/api/charts/analytics?${qs.toString()}`)
      .then((res) => {
        if (!cancelled) setAnalytics(res);
      })
      .catch((err: any) => {
        if (!cancelled) {
          toast.error(err?.message || 'Could not load filtered analytics');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [genre, decade, releaseType, days, minRating, scope]);

  const handleGenerateInsights = async () => {
    setAnalyzing(true);
    try {
      const res = await apiFetch<AiAnalyzeResponse>('/api/ai/analyze', {
        method: 'POST',
        body: JSON.stringify({ filters: activeFilters }),
      });
      setAiReport(res);
    } catch (err: any) {
      toast.error(err?.message || 'Could not generate AI insights');
    } finally {
      setAnalyzing(false);
    }
  };

  const showTimelineInsteadOfGenres =
    analytics &&
    analytics.genreBreakdown.length <= 1 &&
    analytics.activityTimeline.length >= 2;

  return (
    <section className="mt-5 space-y-4 rounded-2xl border border-[#242433] bg-[#14141C] p-5">
      {/* Header & Analytics Filters */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#242433] pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-[#38E08D]" />
            <h2 className="font-display text-base font-bold text-[#F5F3EE]">
              Filtered Data Analytics &amp; AI Insights
            </h2>
            {analytics && (
              <span className="rounded-full border border-[#38E08D]/30 bg-[#38E08D]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#38E08D]">
                {analytics.filters.label}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#8D8A9B]">
            Slice ratings by scope, release type, time range, genre, and decade — then let Trackd AI analyze the filtered dataset.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-[#242433] bg-[#0A0A0E] p-0.5">
            <button
              type="button"
              onClick={() => onScopeChange('community')}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                scope === 'community'
                  ? 'bg-[#FF3D5A] text-white'
                  : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
              }`}
            >
              Community
            </button>
            <button
              type="button"
              onClick={() => onScopeChange('mine')}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                scope === 'mine'
                  ? 'bg-[#FF3D5A] text-white'
                  : 'text-[#A9A6B3] hover:text-[#F5F3EE]'
              }`}
            >
              My Ratings
            </button>
          </div>

          <select
            aria-label="Filter by release type"
            value={releaseType}
            onChange={(e) =>
              onReleaseTypeChange(e.target.value as 'all' | 'album' | 'song')
            }
            className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-2.5 py-1.5 text-xs text-[#F5F3EE]"
          >
            <option value="all">Albums &amp; Songs</option>
            <option value="album">Albums Only</option>
            <option value="song">Songs Only</option>
          </select>

          <select
            aria-label="Filter by date range"
            value={days}
            onChange={(e) => onDaysChange(e.target.value)}
            className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-2.5 py-1.5 text-xs text-[#F5F3EE]"
          >
            <option value="">All Time</option>
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </select>

          <select
            aria-label="Filter by minimum star rating"
            value={minRating}
            onChange={(e) => onMinRatingChange(e.target.value)}
            className="rounded-lg border border-[#242433] bg-[#0A0A0E] px-2.5 py-1.5 text-xs text-[#F5F3EE]"
          >
            <option value="">Any Star Rating</option>
            <option value="3">3.0★ and above</option>
            <option value="4">4.0★ and above</option>
            <option value="4.5">4.5★ and above</option>
          </select>
        </div>
      </div>

      {/* KPI Row */}
      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl border border-[#242433] bg-[#0A0A0E]"
            />
          ))}
        </div>
      ) : analytics ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#8D8A9B]">
                Filtered Releases
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#F5F3EE]">
                {analytics.kpis.uniqueReleases}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#A9A6B3]">
                {analytics.kpis.topGenre
                  ? `Top genre: ${analytics.kpis.topGenre}`
                  : 'No genre data yet'}
              </p>
            </div>

            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#8D8A9B]">
                Total Ratings
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#F5F3EE]">
                {analytics.kpis.totalReviews}
              </p>
              <p className="mt-0.5 text-[11px] text-[#A9A6B3]">
                {analytics.kpis.reviewsWithText} written review
                {analytics.kpis.reviewsWithText === 1 ? '' : 's'}
              </p>
            </div>

            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#8D8A9B]">
                Mean Rating
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <p className="font-mono-num text-2xl font-bold text-[#38E08D]">
                  {analytics.kpis.avgRating !== null
                    ? `${analytics.kpis.avgRating.toFixed(2)}★`
                    : '—'}
                </p>
                {analytics.kpis.deltaVsGlobal !== null && (
                  <span
                    className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      analytics.kpis.deltaVsGlobal >= 0
                        ? 'bg-[#38E08D]/15 text-[#38E08D]'
                        : 'bg-[#FF3D5A]/15 text-[#FF3D5A]'
                    }`}
                  >
                    {analytics.kpis.deltaVsGlobal >= 0 ? '+' : ''}
                    {analytics.kpis.deltaVsGlobal.toFixed(2)} vs avg
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-[#A9A6B3]">
                Platform mean:{' '}
                {analytics.kpis.globalAvgRating !== null
                  ? `${analytics.kpis.globalAvgRating.toFixed(2)}★`
                  : '—'}
              </p>
            </div>

            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-3.5">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#8D8A9B]">
                4.0★+ Positive Share
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-[#FF3D5A]">
                {analytics.kpis.highRatingSharePct}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#A9A6B3]">
                Ratings at 4 stars or higher
              </p>
            </div>
          </div>

          {/* Interactive Recharts Graphs */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Rating Distribution */}
            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A9A6B3]">
                  Rating Distribution (0.5★ – 5.0★)
                </h3>
                <span className="font-mono-num text-[11px] text-[#8D8A9B]">
                  {analytics.kpis.totalReviews} ratings
                </span>
              </div>
              {analytics.kpis.totalReviews > 0 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.ratingHistogram}
                      margin={{ top: 6, right: 8, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E1E2B" />
                      <XAxis
                        dataKey="rating"
                        tick={{ fill: '#8D8A9B', fontSize: 11 }}
                        axisLine={{ stroke: '#242433' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#8D8A9B', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        contentStyle={{
                          backgroundColor: '#14141C',
                          borderColor: '#242433',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#F5F3EE',
                        }}
                        formatter={(val: any) => [`${val} rating(s)`, 'Count']}
                        labelFormatter={(label) => `${label}★`}
                      />
                      <Bar dataKey="count" fill="#38E08D" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-44 items-center justify-center text-xs text-[#8D8A9B]">
                  No ratings match this filter yet.
                </div>
              )}
            </div>

            {/* Genre Breakdown or Timeline */}
            <div className="rounded-xl border border-[#242433] bg-[#0A0A0E] p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A9A6B3]">
                  {showTimelineInsteadOfGenres
                    ? 'Rating Activity Timeline'
                    : 'Genre Volume & Average Rating'}
                </h3>
                <span className="font-mono-num text-[11px] text-[#8D8A9B]">
                  {showTimelineInsteadOfGenres
                    ? `${analytics.activityTimeline.length} active days`
                    : `${analytics.genreBreakdown.length} genres`}
                </span>
              </div>

              {showTimelineInsteadOfGenres ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.activityTimeline}
                      margin={{ top: 6, right: 8, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E1E2B" />
                      <XAxis
                        dataKey="date"
                        tick={{ fill: '#8D8A9B', fontSize: 10 }}
                        axisLine={{ stroke: '#242433' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#8D8A9B', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        contentStyle={{
                          backgroundColor: '#14141C',
                          borderColor: '#242433',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#F5F3EE',
                        }}
                        formatter={(val: any, _name: any, item: any) => [
                          `${val} rating(s) · ${item?.payload?.avgRating}★ avg`,
                          'Activity',
                        ]}
                      />
                      <Bar dataKey="count" fill="#FF3D5A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : analytics.genreBreakdown.length > 0 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.genreBreakdown.slice(0, 6)}
                      margin={{ top: 6, right: 8, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E1E2B" />
                      <XAxis
                        dataKey="genre"
                        tick={{ fill: '#8D8A9B', fontSize: 10 }}
                        axisLine={{ stroke: '#242433' }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: '#8D8A9B', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                        contentStyle={{
                          backgroundColor: '#14141C',
                          borderColor: '#242433',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#F5F3EE',
                        }}
                        formatter={(val: any, _name: any, item: any) => [
                          `${val} rating(s) · ${item?.payload?.avgRating}★ avg`,
                          'Genre',
                        ]}
                      />
                      <Bar
                        dataKey="ratingsCount"
                        fill="#FF3D5A"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-44 items-center justify-center text-xs text-[#8D8A9B]">
                  No genre breakdown available for this filter.
                </div>
              )}
            </div>
          </div>

          {/* AI + Filtered Data Demonstration Bar */}
          <div className="rounded-xl border border-[#FF3D5A]/30 bg-gradient-to-r from-[#FF3D5A]/10 via-[#14141C] to-[#38E08D]/10 p-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FF3D5A]/20 text-[#FF3D5A]">
                  <Sparkles size={15} />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F5F3EE]">
                    AI Insights on Filtered Data
                  </h3>
                  <p className="text-xs text-[#A9A6B3]">
                    Pass the active filtered slice ({analytics.filters.label}) to
                    Trackd AI for trend commentary, standout picks, and personalized
                    follow-ups.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleGenerateInsights()}
                  disabled={analyzing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FF3D5A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#FF556E] disabled:opacity-60"
                >
                  {analyzing ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  {analyzing ? 'Analyzing Slice...' : 'Generate AI Insights'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openAssistant({
                      filters: activeFilters,
                      filterLabel: analytics.filters.label,
                      initialPrompt: `Analyze the key trends and recommend my next listen from ${analytics.filters.label}`,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#2F2F42] bg-[#0A0A0E] px-3.5 py-2 text-xs font-semibold text-[#F5F3EE] transition hover:border-[#38E08D]/60 hover:text-[#38E08D]"
                >
                  <MessageSquareText size={13} />
                  Ask in Chat
                </button>
              </div>
            </div>

            {aiReport && (
              <div className="mt-4 space-y-3 border-t border-[#242433] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#38E08D]">
                    <TrendingUp size={12} />
                    Executive Summary · {aiReport.activeFilterLabel}
                  </span>
                  <span className="rounded-full border border-[#242433] bg-[#0A0A0E] px-2.5 py-0.5 text-[10px] text-[#8D8A9B]">
                    Engine:{' '}
                    {aiReport.mode === 'gemini'
                      ? `Gemini (${aiReport.model})`
                      : aiReport.mode === 'openai'
                      ? `LLM (${aiReport.model})`
                      : 'Trackd AI Analytics Engine'}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#F5F3EE]">
                  {aiReport.summary}
                </p>

                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {aiReport.insights.map((bullet, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#242433] bg-[#0A0A0E]/90 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#F5F3EE]">
                          {bullet.title}
                        </p>
                        {bullet.metric && (
                          <span
                            className={`font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              bullet.tone === 'positive'
                                ? 'bg-[#38E08D]/15 text-[#38E08D]'
                                : bullet.tone === 'highlight'
                                ? 'bg-[#FF3D5A]/15 text-[#FF3D5A]'
                                : 'bg-[#242433] text-[#A9A6B3]'
                            }`}
                          >
                            {bullet.metric}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#A9A6B3]">
                        {bullet.detail}
                      </p>
                    </div>
                  ))}
                </div>

                {aiReport.recommendedAlbum && (
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#38E08D]/30 bg-[#0A0A0E] p-3 sm:flex-row sm:items-center">
                    <Link
                      to={`/albums/${aiReport.recommendedAlbum.slug}`}
                      className="flex min-w-0 items-center gap-3"
                    >
                      <AlbumArtwork
                        title={aiReport.recommendedAlbum.title}
                        artist={aiReport.recommendedAlbum.artist}
                        releaseYear={aiReport.recommendedAlbum.releaseYear}
                        coverArt={aiReport.recommendedAlbum.coverArt}
                        coverImageUrl={aiReport.recommendedAlbum.coverImageUrl}
                        compact
                        className="h-11 w-11 shrink-0 rounded-md"
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#38E08D]">
                          AI Recommended Next Listen
                        </p>
                        <p className="truncate text-sm font-bold text-[#F5F3EE] hover:text-[#FF3D5A]">
                          {aiReport.recommendedAlbum.title} ·{' '}
                          <span className="font-normal text-[#A9A6B3]">
                            {aiReport.recommendedAlbum.artist}
                          </span>
                        </p>
                        {aiReport.recommendedAlbum.reason && (
                          <p className="truncate text-xs text-[#8D8A9B]">
                            {aiReport.recommendedAlbum.reason}
                          </p>
                        )}
                      </div>
                    </Link>

                    <div className="flex flex-wrap gap-1.5">
                      {aiReport.suggestedFollowUps.slice(0, 2).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() =>
                            openAssistant({
                              filters: activeFilters,
                              filterLabel: aiReport.activeFilterLabel,
                              initialPrompt: q,
                            })
                          }
                          className="cursor-pointer rounded-full border border-[#242433] bg-[#14141C] px-2.5 py-1 text-[11px] text-[#D8D5E2] hover:border-[#FF3D5A]/60 hover:text-white"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
