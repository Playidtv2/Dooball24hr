import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  Radio,
  RotateCw,
  Search,
  Trophy,
  Tv,
} from 'lucide-react';
import type { MatchItem, MatchStatusCategory, StreamChannel } from '../types';
import { TeamBadge } from './TeamBadge';

interface MatchScheduleProps {
  matches: MatchItem[];
  dates: string[];
  leagues: string[];
  loading: boolean;
  error: string | null;
  activeStreamUrl: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onRetry: () => void;
  onSelectChannel: (match: MatchItem, channel: StreamChannel) => void;
  onQuickPlayWeb: (match: MatchItem, channel: StreamChannel) => void;
}

type StatusFilter = 'ALL' | MatchStatusCategory;

export function MatchSchedule({
  matches,
  dates,
  leagues,
  loading,
  error,
  activeStreamUrl,
  searchQuery,
  onSearchChange,
  onRetry,
  onSelectChannel,
  onQuickPlayWeb,
}: MatchScheduleProps) {
  const [selectedDate, setSelectedDate] = useState<string>('ALL');
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('ALL');
  const [expandedMatchIds, setExpandedMatchIds] = useState<Record<string, boolean>>({});

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (selectedDate !== 'ALL' && m.date !== selectedDate) return false;
      if (selectedLeague !== 'ALL' && m.league !== selectedLeague) return false;
      if (selectedStatus !== 'ALL' && m.statusCategory !== selectedStatus) return false;
      if (q) {
        const hay = [
          m.homeTeam,
          m.awayTeam,
          m.league,
          m.date,
          ...m.channels.map((c) => c.channel),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, selectedDate, selectedLeague, selectedStatus, searchQuery]);

  // Group filtered matches by date, then by league
  const groupedByDate = useMemo(() => {
    const dateGroups: {
      date: string;
      leagues: { league: string; leagueLogo: string; items: MatchItem[] }[];
    }[] = [];

    const dateIndex = new Map<string, number>();

    for (const match of filteredMatches) {
      let dIdx = dateIndex.get(match.date);
      if (dIdx === undefined) {
        dIdx = dateGroups.length;
        dateIndex.set(match.date, dIdx);
        dateGroups.push({ date: match.date, leagues: [] });
      }
      const dGroup = dateGroups[dIdx];
      let lGroup = dGroup.leagues.find((l) => l.league === match.league);
      if (!lGroup) {
        lGroup = { league: match.league, leagueLogo: match.leagueLogo, items: [] };
        dGroup.leagues.push(lGroup);
      }
      lGroup.items.push(match);
    }

    return dateGroups;
  }, [filteredMatches]);

  const counts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    let ft = 0;
    for (const m of matches) {
      if (m.statusCategory === 'LIVE') live++;
      else if (m.statusCategory === 'UPCOMING') upcoming++;
      else ft++;
    }
    return { total: matches.length, live, upcoming, ft };
  }, [matches]);

  const toggleExpand = (matchId: string) => {
    setExpandedMatchIds((prev) => ({ ...prev, [matchId]: !prev[matchId] }));
  };

  const resetFilters = () => {
    setSelectedDate('ALL');
    setSelectedLeague('ALL');
    setSelectedStatus('ALL');
    onSearchChange('');
  };

  return (
    <section
      id="matchesSection"
      className="rounded-xl bg-[#11131b] border border-white/10 overflow-hidden flex flex-col"
    >
      {/* Schedule Header & Controls */}
      <div className="p-4 bg-[#151822] border-b border-white/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#0a84ff] shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-white">ตารางการแข่งขันฟุตบอลสด</h2>
              <p className="text-xs text-[#8e95a8]">
                ทั้งหมด <span className="font-mono-num text-[#eef0f4]">{counts.total}</span> คู่
                <span aria-hidden="true" className="mx-1.5">·</span>
                สด <span className="font-mono-num text-[#e94560]">{counts.live}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                รอแข่ง <span className="font-mono-num text-[#0a84ff]">{counts.upcoming}</span>
              </p>
            </div>
          </div>

          {/* Search input */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#6d7487] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหาทีม / ลีก / ช่อง..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-[#1c202d] border border-white/10 text-white placeholder:text-[#6d7487] focus:outline-none focus:border-[#0a84ff]"
            />
          </div>
        </div>

        {/* Filter Row: Status tabs + Date tabs + League Select */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0d0f16] border border-white/5">
            {(
              [
                { key: 'ALL', label: 'ทั้งหมด' },
                { key: 'LIVE', label: 'ถ่ายทอดสด' },
                { key: 'UPCOMING', label: 'ยังไม่แข่ง' },
                { key: 'FT', label: 'จบแล้ว' },
              ] as { key: StatusFilter; label: string }[]
            ).map((tab) => {
              const active = selectedStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedStatus(tab.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0a84ff] text-white'
                      : 'text-[#8e95a8] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dates.length > 0 && (
              <select
                aria-label="กรองตามวันที่"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg bg-[#1c202d] border border-white/10 text-[#eef0f4] focus:outline-none focus:border-[#0a84ff] cursor-pointer"
              >
                <option value="ALL">ทุกวัน</option>
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="กรองตามลีกการแข่งขัน"
              value={selectedLeague}
              onChange={(e) => setSelectedLeague(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-[#1c202d] border border-white/10 text-[#eef0f4] focus:outline-none focus:border-[#0a84ff] max-w-[230px] cursor-pointer"
            >
              <option value="ALL">ทุกลีกการแข่งขัน</option>
              {leagues.map((lg) => (
                <option key={lg} value={lg}>
                  {lg}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Body States */}
      {loading && matches.length === 0 ? (
        <div className="divide-y divide-white/5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4 animate-pulse">
              <div className="w-14 h-4 rounded bg-white/10" />
              <div className="flex-1 flex items-center justify-center gap-4">
                <div className="w-24 h-4 rounded bg-white/10" />
                <div className="w-10 h-5 rounded bg-white/10" />
                <div className="w-24 h-4 rounded bg-white/10" />
              </div>
              <div className="w-20 h-7 rounded bg-white/10" />
            </div>
          ))}
        </div>
      ) : error && matches.length === 0 ? (
        <div className="p-10 text-center flex flex-col items-center gap-3">
          <AlertTriangle className="w-8 h-8 text-[#e94560]" />
          <p className="text-sm font-medium text-white">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0a84ff] hover:bg-[#0070e0] text-white transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>ลองโหลดข้อมูลใหม่</span>
          </button>
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="p-10 text-center flex flex-col items-center gap-3">
          <Calendar className="w-8 h-8 text-[#6d7487]" />
          <p className="text-sm font-medium text-white">ไม่พบตารางการแข่งขันที่ตรงกับตัวกรอง</p>
          <p className="text-xs text-[#8e95a8]">ลองเปลี่ยนคำค้นหา วันที่ หรือสถานะการแข่งขัน</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1c202d] border border-white/10 text-white hover:border-[#0a84ff] transition-colors cursor-pointer"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/10">
          {groupedByDate.map((dateGroup) => (
            <div key={dateGroup.date}>
              {/* Date Divider Header */}
              <div className="px-4 py-2 bg-[#0d0f16] border-b border-white/10 flex items-center gap-2 text-xs font-semibold text-[#c7ccd8]">
                <Calendar className="w-3.5 h-3.5 text-[#0a84ff]" />
                <span>{dateGroup.date}</span>
              </div>

              {dateGroup.leagues.map((leagueGroup) => (
                <div key={`${dateGroup.date}-${leagueGroup.league}`}>
                  {/* League Subheader */}
                  <div className="px-4 py-2 bg-[#161924] border-b border-white/5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Trophy className="w-3.5 h-3.5 text-[#8e95a8] shrink-0" />
                      <span className="text-xs font-semibold text-[#eef0f4] truncate">
                        {leagueGroup.league}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono-num text-[#8e95a8] shrink-0">
                      {leagueGroup.items.length} คู่
                    </span>
                  </div>

                  {/* Matches in League */}
                  <div className="divide-y divide-white/5">
                    {leagueGroup.items.map((match) => {
                      const isExpanded = !!expandedMatchIds[match.id];
                      const hasPlayingChannel = match.channels.some(
                        (ch) => ch.url === activeStreamUrl
                      );

                      return (
                        <div
                          key={match.id}
                          className={`transition-colors ${
                            hasPlayingChannel ? 'bg-[#0a84ff]/[0.06]' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                            {/* Status / Time column */}
                            <div className="flex items-center justify-between sm:justify-start sm:w-20 shrink-0">
                              {match.statusCategory === 'LIVE' ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#e94560] font-mono-num">
                                  <Radio className="w-3.5 h-3.5 shrink-0" />
                                  <span>{match.statusRaw}</span>
                                </span>
                              ) : match.statusCategory === 'FT' ? (
                                <span className="text-xs font-medium text-[#8e95a8] font-mono-num">
                                  {match.statusRaw}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0a84ff] font-mono-num">
                                  <Clock className="w-3 h-3 shrink-0" />
                                  <span>{match.statusRaw}</span>
                                </span>
                              )}

                              {/* Mobile Watch trigger */}
                              <div className="sm:hidden">
                                {match.channels.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleExpand(match.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-[#0a84ff]/15 text-[#0a84ff] border border-[#0a84ff]/30 cursor-pointer"
                                  >
                                    <Tv className="w-3 h-3" />
                                    <span>ดูบอล ({match.channels.length})</span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-[#6d7487]">ไม่มีช่อง</span>
                                )}
                              </div>
                            </div>

                            {/* Teams & Score */}
                            <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 min-w-0">
                              {/* Home Team */}
                              <div className="flex items-center justify-end gap-2 min-w-0">
                                <span
                                  className={`text-sm font-medium text-right truncate ${
                                    match.homeHighlight ? 'text-[#6fa8dc]' : 'text-white'
                                  }`}
                                >
                                  {match.homeTeam}
                                </span>
                                <TeamBadge src={match.homeLogo} name={match.homeTeam} size="sm" />
                              </div>

                              {/* Score / VS */}
                              <div className="px-2 text-center shrink-0">
                                <span
                                  className={`font-mono-num text-sm font-bold ${
                                    match.score !== 'VS'
                                      ? 'text-[#e94560]'
                                      : 'text-[#8e95a8] text-xs'
                                  }`}
                                >
                                  {match.score}
                                </span>
                              </div>

                              {/* Away Team */}
                              <div className="flex items-center justify-start gap-2 min-w-0">
                                <TeamBadge src={match.awayLogo} name={match.awayTeam} size="sm" />
                                <span
                                  className={`text-sm font-medium text-left truncate ${
                                    match.awayHighlight ? 'text-[#6fa8dc]' : 'text-white'
                                  }`}
                                >
                                  {match.awayTeam}
                                </span>
                              </div>
                            </div>

                            {/* Desktop Watch Button */}
                            <div className="hidden sm:flex items-center justify-end w-28 shrink-0">
                              {match.channels.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(match.id)}
                                  aria-expanded={isExpanded}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                                    isExpanded || hasPlayingChannel
                                      ? 'bg-[#0a84ff] border-[#0a84ff] text-white'
                                      : 'bg-[#0a84ff]/10 border-[#0a84ff]/30 text-[#0a84ff] hover:bg-[#0a84ff] hover:text-white'
                                  }`}
                                >
                                  <Tv className="w-3.5 h-3.5" />
                                  <span>ดูบอล ({match.channels.length})</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              ) : (
                                <span className="text-xs text-[#6d7487]">รออัปเดต</span>
                              )}
                            </div>
                          </div>

                          {/* Expanded Channel Drawer */}
                          {isExpanded && match.channels.length > 0 && (
                            <div className="px-4 py-3 bg-[#0c0e14] border-t border-white/5 flex flex-wrap items-center gap-2">
                              <span className="text-xs text-[#8e95a8] mr-1">เลือกช่องรับชม:</span>
                              {match.channels.map((ch) => {
                                const isActiveCh = ch.url === activeStreamUrl;
                                return (
                                  <div key={ch.id} className="inline-flex items-center rounded-lg overflow-hidden border border-white/10 bg-[#171a24]">
                                    <button
                                      type="button"
                                      onClick={() => onSelectChannel(match, ch)}
                                      className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                        isActiveCh
                                          ? 'text-[#0a84ff] bg-[#0a84ff]/10'
                                          : 'text-white hover:bg-white/5'
                                      }`}
                                    >
                                      <TeamBadge
                                        src={ch.logo}
                                        name={ch.channel}
                                        size="sm"
                                        variant="channel"
                                      />
                                      <span>{ch.channel}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onQuickPlayWeb(match, ch)}
                                      title="เล่นบนเว็บทันที"
                                      aria-label={`เล่น ${ch.channel} บนเว็บทันที`}
                                      className="px-2.5 py-1.5 border-l border-white/10 text-[#0a84ff] hover:bg-[#0a84ff] hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Play className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
