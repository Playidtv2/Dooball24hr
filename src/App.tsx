import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { HlsPlayer, buildPlayableUrl } from './components/HlsPlayer';
import { MatchSchedule } from './components/MatchSchedule';
import { PlayerModal } from './components/PlayerModal';
import type {
  ExternalPlayerType,
  MatchItem,
  MatchesApiResponse,
  ProxyMode,
  StreamChannel,
} from './types';

interface ModalSelection {
  rawUrl: string;
  matchTitle: string;
  league: string;
  channelName: string;
  channelLogo: string;
}

export default function App() {
  const [matchesData, setMatchesData] = useState<MatchesApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [proxyMode, setProxyMode] = useState<ProxyMode>('server');
  const [theaterMode, setTheaterMode] = useState<boolean>(false);

  const [activeStreamUrl, setActiveStreamUrl] = useState<string>('');
  const [activeMatchTitle, setActiveMatchTitle] = useState<string>('');
  const [activeChannelName, setActiveChannelName] = useState<string>('');

  const [modalSelection, setModalSelection] = useState<ModalSelection | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const fetchMatches = useCallback(async (force = false) => {
    try {
      if (force) {
        setRefreshing(true);
      } else {
        setLoading((prev) => prev);
      }
      const res = await fetch(`/api/matches${force ? '?force=1' : ''}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data: MatchesApiResponse = await res.json();
      setMatchesData(data);
      setError(null);
      if (force) {
        showToast('อัปเดตตารางการแข่งขันล่าสุดแล้ว');
      }
    } catch {
      setError('ไม่สามารถดึงข้อมูลตารางบอลจากเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchMatches(false);
    const interval = setInterval(() => {
      fetchMatches(false);
    }, 60_000);
    return () => clearInterval(interval);
  }, [fetchMatches]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const playInWebPlayer = (rawUrl: string, title: string, channel: string) => {
    setActiveStreamUrl(rawUrl);
    setActiveMatchTitle(title);
    setActiveChannelName(channel);
    scrollToSection('playerBox');
  };

  const handleSelectChannel = (match: MatchItem, channel: StreamChannel) => {
    setModalSelection({
      rawUrl: channel.url,
      matchTitle: `${match.homeTeam} vs ${match.awayTeam}`,
      league: match.league,
      channelName: channel.channel,
      channelLogo: channel.logo,
    });
  };

  const handleQuickPlayWeb = (match: MatchItem, channel: StreamChannel) => {
    showToast(`กำลังเปิดช่อง ${channel.channel}...`);
    playInWebPlayer(
      channel.url,
      `${match.homeTeam} vs ${match.awayTeam}`,
      channel.channel
    );
  };

  const handleCustomUrlSubmit = (url: string) => {
    setModalSelection({
      rawUrl: url,
      matchTitle: 'Custom Stream URL',
      league: 'Direct Stream',
      channelName: 'ลิงก์สตรีมที่ระบุเอง',
      channelLogo: '',
    });
  };

  const downloadM3uPlaylist = (streamUrl: string, title: string) => {
    const absoluteUrl = streamUrl.startsWith('/')
      ? `${window.location.origin}${streamUrl}`
      : streamUrl;
    const m3uContent = `#EXTM3U\n#EXTINF:-1,${title}\n${absoluteUrl}\n`;
    const blob = new Blob([m3uContent], { type: 'audio/x-mpegurl' });
    const blobUrl = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${title.replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')}.m3u`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
  };

  const handleModalSelectPlayer = (player: ExternalPlayerType) => {
    if (!modalSelection) return;
    const selection = modalSelection;
    setModalSelection(null);

    const resolvedUrl =
      player === 'web'
        ? selection.rawUrl
        : buildPlayableUrl(selection.rawUrl, proxyMode === 'server' ? 'worker' : proxyMode);

    const fullTitle = `${selection.league} : ${selection.matchTitle} (${selection.channelName})`;

    if (player === 'web') {
      showToast(`กำลังเปิดเล่นบนเว็บไซต์ (${selection.channelName})`);
      playInWebPlayer(selection.rawUrl, selection.matchTitle, selection.channelName);
      return;
    }

    if (player === 'vlc') {
      showToast('กำลังส่งลิงก์ไปยัง VLC Media Player...');
      window.location.href = `vlc://${resolvedUrl}`;
      return;
    }

    if (player === 'mx') {
      showToast('กำลังส่งลิงก์ไปยัง MX Player...');
      const stripped = resolvedUrl.replace(/^https?:\/\//, '');
      window.location.href = `intent://${stripped}#Intent;scheme=https;package=com.mxtech.videoplayer.ad;S.title=${encodeURIComponent(fullTitle)};end;`;
      return;
    }

    if (player === 'potplayer') {
      showToast('กำลังดาวน์โหลดไฟล์ .m3u สำหรับ PotPlayer / PC...');
      downloadM3uPlaylist(resolvedUrl, fullTitle);
    }
  };

  const updatedLabel = matchesData?.updatedAt
    ? new Date(matchesData.updatedAt).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="min-h-screen bg-[#090a0f] text-[#eef0f4] flex flex-col">
      {/* Top Bar: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#0d0f16]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0"
          >
            <span className="text-[#0a84ff]">PLAYID</span>{' '}
            <span className="text-[#e94560]">LIVE</span>
          </a>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#a3aab8]">
            <a
              href="#playerBox"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('playerBox');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              ตัวเล่นวิดีโอ
            </a>
            <a
              href="#matchesSection"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('matchesSection');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              ตารางแข่งวันนี้
            </a>
            <a
              href="#vpnSection"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('vpnSection');
              }}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              คำแนะนำ VPN
            </a>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => fetchMatches(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0a84ff] hover:bg-[#0070e0] disabled:opacity-60 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>รีเฟรชตาราง</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        <div
          className={`grid grid-cols-1 gap-5 items-start ${
            theaterMode ? '' : 'xl:grid-cols-12'
          }`}
        >
          {/* Left Column (or Full Width in Theater Mode): Player + VPN Advisory */}
          <div className={`${theaterMode ? '' : 'xl:col-span-7 xl:sticky xl:top-[76px]'} space-y-4`}>
            <HlsPlayer
              rawStreamUrl={activeStreamUrl}
              matchTitle={activeMatchTitle}
              channelName={activeChannelName}
              proxyMode={proxyMode}
              theaterMode={theaterMode}
              onChangeProxyMode={setProxyMode}
              onToggleTheater={() => setTheaterMode((v) => !v)}
              onCustomUrlSubmit={handleCustomUrlSubmit}
            />

            {/* VPN Recommendation Bar */}
            <section
              id="vpnSection"
              className="rounded-xl bg-[#11131b] border border-[#e94560]/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ShieldAlert className="w-5 h-5 text-[#e94560] shrink-0" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-white">
                    ดูสตรีมไม่ได้ ภาพไม่มา หรือสัญญาณค้าง
                  </h3>
                  <p className="text-xs text-[#8e95a8]">
                    แนะนำเปิดใช้งาน Cloudflare WARP (1.1.1.1) เพื่อช่วยให้เชื่อมต่อสัญญาณได้เสถียรขึ้น
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="https://one.one.one.one"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#e94560] hover:bg-[#d63651] text-white transition-colors whitespace-nowrap"
                >
                  <span>โหลด 1.1.1.1</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href="https://www.youtube.com/watch?v=79kN5Rc-r7M"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1c202d] border border-white/10 text-[#eef0f4] hover:border-[#0a84ff] transition-colors whitespace-nowrap"
                >
                  <span>วิธีใช้งาน</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </section>
          </div>

          {/* Right Column (or Below Player in Theater Mode): Live Match Schedule */}
          <div className={theaterMode ? '' : 'xl:col-span-5'}>
            <MatchSchedule
              matches={matchesData?.matches || []}
              dates={matchesData?.dates || []}
              leagues={matchesData?.leagues || []}
              loading={loading}
              error={error}
              activeStreamUrl={activeStreamUrl}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onRetry={() => fetchMatches(true)}
              onSelectChannel={handleSelectChannel}
              onQuickPlayWeb={handleQuickPlayWeb}
            />
          </div>
        </div>
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-white/10 py-4 px-4 sm:px-6 text-xs text-[#8e95a8]">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>PLAYID LIVE · ตารางบอลสดและตัวเล่น HLS ออนไลน์</span>
          {updatedLabel && (
            <span className="font-mono-num">อัปเดตล่าสุด {updatedLabel} น.</span>
          )}
        </div>
      </footer>

      {/* Player Choice Modal */}
      <PlayerModal
        isOpen={modalSelection !== null}
        matchTitle={modalSelection?.matchTitle || ''}
        league={modalSelection?.league || ''}
        channelName={modalSelection?.channelName || ''}
        channelLogo={modalSelection?.channelLogo || ''}
        onClose={() => setModalSelection(null)}
        onSelect={handleModalSelectPlayer}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#181b26] border border-white/15 text-xs font-medium text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
