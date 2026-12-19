import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertCircle,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Play,
  Radio,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import type { ProxyMode } from '../types';

interface QualityLevel {
  index: number;
  label: string;
}

interface HlsPlayerProps {
  rawStreamUrl: string;
  matchTitle: string;
  channelName: string;
  proxyMode: ProxyMode;
  theaterMode: boolean;
  onChangeProxyMode: (mode: ProxyMode) => void;
  onToggleTheater: () => void;
  onCustomUrlSubmit: (url: string) => void;
}

export function buildPlayableUrl(rawUrl: string, proxyMode: ProxyMode): string {
  const cleanUrl = rawUrl.trim();
  if (!cleanUrl) return '';
  if (proxyMode === 'direct') return cleanUrl;
  if (proxyMode === 'worker') {
    if (cleanUrl.startsWith('https://123hd.cdn2-stream.workers.dev/')) return cleanUrl;
    return `https://123hd.cdn2-stream.workers.dev/?url=${encodeURIComponent(cleanUrl)}&referer=https://doodii.me`;
  }
  // Server-side HLS proxy
  if (cleanUrl.startsWith('/api/stream-proxy')) return cleanUrl;
  return `/api/stream-proxy?url=${encodeURIComponent(cleanUrl)}&referer=${encodeURIComponent('https://doodii.me/')}`;
}

export function HlsPlayer({
  rawStreamUrl,
  matchTitle,
  channelName,
  proxyMode,
  theaterMode,
  onChangeProxyMode,
  onToggleTheater,
  onCustomUrlSubmit,
}: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [customUrlInput, setCustomUrlInput] = useState('');
  const [playerState, setPlayerState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('พร้อมใช้งาน');
  const [errorDetail, setErrorDetail] = useState('');
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<number>(-1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const playableUrl = buildPlayableUrl(rawStreamUrl, proxyMode);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playableUrl) {
      setPlayerState('idle');
      setStatusMessage('พร้อมใช้งาน');
      setLevels([]);
      return;
    }

    setPlayerState('loading');
    setStatusMessage('กำลังเชื่อมต่อสตรีม...');
    setErrorDetail('');
    setLevels([]);
    setSelectedLevel(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
      });
      hlsRef.current = hls;

      hls.loadSource(playableUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const parsedLevels: QualityLevel[] = data.levels.map((lvl, idx) => ({
          index: idx,
          label: lvl.height ? `${lvl.height}p` : `${Math.round(lvl.bitrate / 1000)} kbps`,
        }));
        setLevels(parsedLevels);
        setPlayerState('playing');
        setStatusMessage('กำลังถ่ายทอดสด');
        video.play().catch(() => {
          // Autoplay may be blocked by browser policy; user can click play on native controls
        });
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            setPlayerState('error');
            setStatusMessage('เชื่อมต่อสตรีมไม่สำเร็จ');
            setErrorDetail(
              'ไม่สามารถโหลดสัญญาณจากเซิร์ฟเวอร์นี้ได้ ลองเปลี่ยนโหมด Proxy หรือเปิดผ่าน VLC Media Player'
            );
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            hls.destroy();
            setPlayerState('error');
            setStatusMessage('เกิดข้อผิดพลาดในการเล่นวิดีโอ');
            setErrorDetail('รูปแบบสตรีมไม่รองรับหรือสัญญาณถูกตัด กรุณาลองรีโหลดอีกครั้ง');
          }
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = playableUrl;
      const onLoaded = () => {
        setPlayerState('playing');
        setStatusMessage('กำลังถ่ายทอดสด');
        video.play().catch(() => {});
      };
      const onError = () => {
        setPlayerState('error');
        setStatusMessage('ไม่สามารถเล่นสตรีมได้');
        setErrorDetail('กรุณาลองสลับโหมด Proxy หรือเปิดผ่านเครื่องเล่นภายนอก');
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onError);
      return () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
      };
    } else {
      setPlayerState('error');
      setStatusMessage('เบราว์เซอร์ไม่รองรับ HLS');
      setErrorDetail('กรุณาใช้เบราว์เซอร์รุ่นใหม่หรือเปิดลิงก์ผ่าน VLC Media Player');
    }
  }, [playableUrl, reloadNonce]);

  const handleQualityChange = (levelIndex: number) => {
    setSelectedLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handlePiP = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && video.readyState >= 1) {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore unsupported PiP errors
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customUrlInput.trim();
    if (!trimmed || trimmed.includes('••••')) return;
    onCustomUrlSubmit(trimmed);
  };

  return (
    <section
      id="playerBox"
      className="rounded-xl bg-[#11131b] border border-white/10 overflow-hidden"
    >
      {/* Player Header */}
      <div className="px-4 py-3 bg-[#151822] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {rawStreamUrl ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#e94560] uppercase shrink-0">
              <Radio className="w-3.5 h-3.5" />
              LIVE
            </span>
          ) : (
            <Play className="w-4 h-4 text-[#0a84ff] shrink-0" />
          )}
          <h2 className="text-sm font-semibold text-white truncate">
            {matchTitle
              ? `${matchTitle}${channelName ? ` · ${channelName}` : ''}`
              : 'เลือกคู่แข่งขันหรือช่องถ่ายทอดสดเพื่อเริ่มรับชม'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {levels.length > 0 && (
            <select
              aria-label="ความละเอียดวิดีโอ"
              value={selectedLevel}
              onChange={(e) => handleQualityChange(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs rounded-lg bg-[#1c202d] border border-white/10 text-[#eef0f4] focus:outline-none focus:border-[#0a84ff] cursor-pointer"
            >
              <option value={-1}>Auto Quality</option>
              {levels.map((lvl) => (
                <option key={lvl.index} value={lvl.index}>
                  {lvl.label}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="โหมด Proxy"
            value={proxyMode}
            onChange={(e) => onChangeProxyMode(e.target.value as ProxyMode)}
            className="px-2.5 py-1.5 text-xs rounded-lg bg-[#1c202d] border border-white/10 text-[#eef0f4] focus:outline-none focus:border-[#0a84ff] cursor-pointer"
          >
            <option value="server">Server Proxy (แนะนำ)</option>
            <option value="worker">CF Worker Proxy</option>
            <option value="direct">Direct (ไม่ผ่าน Proxy)</option>
          </select>

          <button
            type="button"
            onClick={handlePiP}
            disabled={!rawStreamUrl}
            title="Picture-in-Picture"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1c202d] border border-white/10 text-[#c7ccd8] hover:text-white hover:border-[#0a84ff] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PiP</span>
          </button>

          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            disabled={!rawStreamUrl}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1c202d] border border-white/10 text-[#c7ccd8] hover:text-white hover:border-[#0a84ff] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>รีโหลด</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheater}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1c202d] border border-white/10 text-[#c7ccd8] hover:text-white hover:border-[#0a84ff] transition-colors cursor-pointer whitespace-nowrap"
          >
            {theaterMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>มุมมองแยก</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>ขยายเต็มจอ</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Custom URL Input Bar */}
      <form
        onSubmit={handleFormSubmit}
        className="px-4 py-2.5 bg-[#12141e] border-b border-white/10 flex items-center gap-2"
      >
        <div className="flex items-center gap-1.5 text-xs text-[#8e95a8] shrink-0">
          <Link2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">URL:</span>
        </div>
        <input
          type="url"
          value={customUrlInput}
          onChange={(e) => setCustomUrlInput(e.target.value)}
          placeholder="กรอกลิงก์สตรีม .m3u8 หรือเลือกช่องถ่ายทอดสดจากตารางด้านข้าง..."
          className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-[#1a1d28] border border-white/10 text-white placeholder:text-[#6d7487] focus:outline-none focus:border-[#0a84ff]"
        />
        <button
          type="submit"
          className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0a84ff] hover:bg-[#0070e0] text-white transition-colors shrink-0 cursor-pointer whitespace-nowrap"
        >
          เล่นลิงก์
        </button>
      </form>

      {/* Video Viewport */}
      <div className="relative w-full aspect-video bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          controls
          playsInline
          className="w-full h-full object-contain"
        />

        {playerState === 'idle' && (
          <div className="absolute inset-0 bg-[#090a0f]/90 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="w-14 h-14 rounded-full bg-[#0a84ff]/15 border border-[#0a84ff]/30 flex items-center justify-center">
              <Play className="w-6 h-6 text-[#0a84ff] ml-0.5" />
            </div>
            <p className="text-base font-semibold text-white">พร้อมถ่ายทอดสด</p>
            <p className="text-xs sm:text-sm text-[#8e95a8] max-w-md leading-relaxed">
              เลือกคู่แข่งขันและกดปุ่มช่องถ่ายทอดสดจากตารางการแข่งขัน เพื่อเปิดเล่นบนเว็บหรือเลือกเปิดในแอปภายนอก
            </p>
          </div>
        )}

        {playerState === 'loading' && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2.5 p-6 text-center pointer-events-none">
            <RotateCw className="w-8 h-8 text-[#0a84ff] animate-spin" />
            <p className="text-sm font-medium text-white">กำลังเชื่อมต่อสัญญาณถ่ายทอดสด...</p>
          </div>
        )}

        {playerState === 'error' && (
          <div className="absolute inset-0 bg-[#090a0f]/95 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <AlertCircle className="w-9 h-9 text-[#e94560]" />
            <p className="text-sm font-semibold text-white">{statusMessage}</p>
            <p className="text-xs text-[#8e95a8] max-w-md">{errorDetail}</p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0a84ff] hover:bg-[#0070e0] text-white transition-colors cursor-pointer"
              >
                ลองใหม่อีกครั้ง
              </button>
              {proxyMode !== 'worker' && (
                <button
                  type="button"
                  onClick={() => onChangeProxyMode('worker')}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1c202d] border border-white/10 text-white hover:border-[#0a84ff] transition-colors cursor-pointer"
                >
                  สลับใช้ CF Worker Proxy
                </button>
              )}
              {proxyMode !== 'server' && (
                <button
                  type="button"
                  onClick={() => onChangeProxyMode('server')}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1c202d] border border-white/10 text-white hover:border-[#0a84ff] transition-colors cursor-pointer"
                >
                  สลับใช้ Server Proxy
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Security & Status Bar */}
      <div className="px-4 py-2.5 bg-[#0c0e14] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#8e95a8]">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-[#10b981]" />
          <span>SSL •••••••••••••••••••••••••••••••• (ซ่อนลิงก์และ Token)</span>
        </div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0a84ff]" />
          <span>
            สถานะ: <strong className="font-medium text-[#eef0f4]">{statusMessage}</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
