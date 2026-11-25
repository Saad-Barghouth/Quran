import type { RefObject } from 'react';
import {
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { reciters } from '@/data/quran';
import {
  formatAudioTime,
  getNextPlaybackRate,
  getSurahAudioTrackMeta
} from '@/lib/audio-recitations';

interface ReaderAudioPlayerProps {
  containerRef: RefObject<HTMLDivElement | null>;
  darkMode: boolean;
  isMobile: boolean;
  isDesktopCatalog: boolean;
  bottomInset: string;
  currentSurah: number;
  selectedReciter: string;
  isPlaying: boolean;
  isAudioLoading: boolean;
  audioCurrentTime: number;
  audioDuration: number;
  audioVolume: number;
  isMuted: boolean;
  playbackRate: number;
  isAudioLoop: boolean;
  audioError: string | null;
  onPlay: (reciterId?: string) => void;
  onPause: () => void;
  onSeek: (seconds: number) => void;
  onSkip: (deltaSeconds: number) => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleLoop: () => void;
  onSelectReciter: (reciterId: string) => void;
}

export function ReaderAudioPlayer({
  containerRef,
  darkMode,
  isMobile,
  isDesktopCatalog,
  bottomInset,
  currentSurah,
  selectedReciter,
  isPlaying,
  isAudioLoading,
  audioCurrentTime,
  audioDuration,
  audioVolume,
  isMuted,
  playbackRate,
  isAudioLoop,
  audioError,
  onPlay,
  onPause,
  onSeek,
  onSkip,
  onChangeVolume,
  onToggleMute,
  onChangePlaybackRate,
  onToggleLoop,
  onSelectReciter
}: ReaderAudioPlayerProps) {
  const trackMeta = getSurahAudioTrackMeta(currentSurah, selectedReciter);
  const safeDuration = audioDuration > 0 ? audioDuration : 0;
  const safeCurrentTime = Math.min(safeDuration || audioCurrentTime, Math.max(0, audioCurrentTime));

  return (
    <div
      ref={containerRef}
      data-testid="reader-audio-player"
      className={`fixed left-0 ${isDesktopCatalog ? 'md:right-[26rem]' : 'right-0'} z-[58] border-t backdrop-blur-xl shadow-[0_-8px_24px_rgba(15,23,42,0.08)] ${
        darkMode
          ? 'bg-slate-900/95 border-slate-700 text-white'
          : 'bg-white/95 border-emerald-100 text-slate-800'
      } ${isMobile ? 'px-3 py-2' : 'px-4 py-2.5'}`}
      style={{ bottom: bottomInset }}
    >
      <div className="max-w-4xl mx-auto space-y-1.5">
        {/* Top Controls Row */}
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Transport + Track Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <Button
              size="icon"
              variant="outline"
              aria-label="الرجوع 10 ثوانٍ"
              onClick={() => onSkip(-10)}
              disabled={safeDuration <= 0}
              className="hidden sm:inline-flex h-8 w-8 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>

            <Button
              size="icon"
              aria-label={isPlaying ? 'إيقاف التلاوة مؤقتًا' : 'تشغيل التلاوة'}
              onClick={() => (isPlaying ? onPause() : onPlay())}
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
            >
              {isAudioLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </Button>

            <Button
              size="icon"
              variant="outline"
              aria-label="التقديم 10 ثوانٍ"
              onClick={() => onSkip(10)}
              disabled={safeDuration <= 0}
              className="hidden sm:inline-flex h-8 w-8 shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </Button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="font-bold text-xs sm:text-sm truncate">
                  سورة {trackMeta.surahName}
                </p>
                {isPlaying && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    يعمل
                  </span>
                )}
              </div>
              <p className={`text-[11px] sm:text-xs truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {trackMeta.reciterName} • {trackMeta.reciterStyle}
              </p>
            </div>
          </div>

          {/* Secondary Player Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <select
              aria-label="تبديل القارئ في مشغل الصوت"
              value={selectedReciter}
              onChange={(event) => {
                const nextReciter = event.target.value;
                onSelectReciter(nextReciter);
                onPlay(nextReciter);
              }}
              className={`hidden md:block rounded-lg border px-2 py-1 text-xs max-w-[140px] ${
                darkMode
                  ? 'border-slate-700 bg-slate-800 text-slate-100'
                  : 'border-emerald-200 bg-emerald-50/50 text-slate-700'
              }`}
            >
              {reciters.map((reciter) => (
                <option key={reciter.id} value={reciter.id}>
                  {reciter.nameArabic}
                </option>
              ))}
            </select>

            <Button
              size="sm"
              variant="outline"
              aria-label={`سرعة التلاوة ${playbackRate}x`}
              onClick={() => onChangePlaybackRate(getNextPlaybackRate(playbackRate))}
              className="h-8 px-2 text-xs font-semibold tabular-nums"
            >
              {playbackRate}x
            </Button>

            <Button
              size="icon"
              variant={isAudioLoop ? 'default' : 'outline'}
              aria-label="تكرار التلاوة"
              aria-pressed={isAudioLoop}
              onClick={onToggleLoop}
              className={`h-8 w-8 ${isAudioLoop ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </Button>

            <Button
              size="icon"
              variant="ghost"
              aria-label={isMuted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
              aria-pressed={isMuted}
              onClick={onToggleMute}
              className="h-8 w-8"
            >
              {isMuted || audioVolume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </Button>

            {!isMobile && (
              <Slider
                dir="rtl"
                aria-label="مستوى الصوت"
                value={[isMuted ? 0 : Math.round(audioVolume * 100)]}
                max={100}
                step={5}
                onValueChange={([value]) => onChangeVolume((value ?? 85) / 100)}
                className="w-20"
              />
            )}
          </div>
        </div>

        {/* Seek / Timeline Row */}
        <div className="flex items-center gap-2 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
          <span className="w-10 text-right shrink-0">{formatAudioTime(safeCurrentTime)}</span>
          <Slider
            dir="rtl"
            aria-label="شريط تقدم التلاوة"
            value={[safeCurrentTime]}
            max={Math.max(1, safeDuration)}
            step={1}
            disabled={safeDuration <= 0}
            onValueChange={([value]) => {
              if (typeof value === 'number') {
                onSeek(value);
              }
            }}
            className="flex-1"
          />
          <span className="w-10 text-left shrink-0">{formatAudioTime(safeDuration)}</span>
        </div>

        {audioError && (
          <p className="text-[11px] text-rose-500 dark:text-rose-400 text-center" role="alert">
            {audioError}
          </p>
        )}
      </div>
    </div>
  );
}
