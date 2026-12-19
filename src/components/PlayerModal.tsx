import { useEffect } from 'react';
import { Download, ExternalLink, MonitorPlay, Play, Smartphone, X } from 'lucide-react';
import type { ExternalPlayerType } from '../types';
import { TeamBadge } from './TeamBadge';

interface PlayerModalProps {
  isOpen: boolean;
  matchTitle: string;
  league: string;
  channelName: string;
  channelLogo: string;
  onClose: () => void;
  onSelect: (player: ExternalPlayerType) => void;
}

export function PlayerModal({
  isOpen,
  matchTitle,
  league,
  channelName,
  channelLogo,
  onClose,
  onSelect,
}: PlayerModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl bg-[#11131b] border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#151822]">
          <div className="min-w-0">
            <p className="text-xs text-[#8e95a8] truncate">{league}</p>
            <h3
              id="player-modal-title"
              className="text-base font-semibold text-white truncate mt-0.5"
            >
              {matchTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#8e95a8] hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#0a84ff] cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2.5 text-sm text-[#c7ccd8]">
            <TeamBadge src={channelLogo} name={channelName} size="sm" variant="channel" />
            <span>ช่องที่เลือก:</span>
            <span className="font-semibold text-white">{channelName}</span>
          </div>

          <p className="text-xs text-[#8e95a8]">
            เลือกเครื่องเล่นหรือแอปพลิเคชันที่ต้องการเปิดรับชมการถ่ายทอดสดนี้
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onSelect('web')}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-lg bg-[#0a84ff]/15 border border-[#0a84ff]/40 hover:bg-[#0a84ff]/25 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#0a84ff] cursor-pointer"
            >
              <Play className="w-5 h-5 text-[#0a84ff]" />
              <span className="text-sm font-semibold text-white">รับชมบนเว็บไซต์</span>
              <span className="text-xs text-[#a5b0c7]">Web Player (HLS / PiP)</span>
            </button>

            <button
              type="button"
              onClick={() => onSelect('vlc')}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-lg bg-[#181b26] border border-white/10 hover:border-[#0a84ff]/60 hover:bg-[#1e2230] text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#0a84ff] cursor-pointer"
            >
              <MonitorPlay className="w-5 h-5 text-[#f97316]" />
              <span className="text-sm font-semibold text-white">VLC Media Player</span>
              <span className="text-xs text-[#8e95a8]">Windows / Mac / Mobile</span>
            </button>

            <button
              type="button"
              onClick={() => onSelect('mx')}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-lg bg-[#181b26] border border-white/10 hover:border-[#0a84ff]/60 hover:bg-[#1e2230] text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#0a84ff] cursor-pointer"
            >
              <Smartphone className="w-5 h-5 text-[#38bdf8]" />
              <span className="text-sm font-semibold text-white">MX Player</span>
              <span className="text-xs text-[#8e95a8]">เปิดผ่านแอป Android ทันที</span>
            </button>

            <button
              type="button"
              onClick={() => onSelect('potplayer')}
              className="flex flex-col items-start gap-1.5 p-3.5 rounded-lg bg-[#181b26] border border-white/10 hover:border-[#0a84ff]/60 hover:bg-[#1e2230] text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#0a84ff] cursor-pointer"
            >
              <Download className="w-5 h-5 text-[#10b981]" />
              <span className="text-sm font-semibold text-white">Daum PotPlayer</span>
              <span className="text-xs text-[#8e95a8]">ดาวน์โหลดไฟล์ .m3u เปิดใน PC</span>
            </button>
          </div>

          <div className="pt-1 flex items-center justify-between text-xs text-[#8e95a8] border-t border-white/10">
            <span>หากเปิดผ่านเบราว์เซอร์ไม่ขึ้น แนะนำใช้ Server Proxy หรือ VLC</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  );
}
