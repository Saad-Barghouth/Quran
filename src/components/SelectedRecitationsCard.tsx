import { Headphones, Pause, Play, Volume2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { reciters } from '@/data/quran';
import {
  CURATED_RECITATIONS,
  getSurahAudioTrackMeta,
  type CuratedRecitation
} from '@/lib/audio-recitations';

interface SelectedRecitationsCardProps {
  darkMode: boolean;
  currentSurah: number;
  currentSurahName: string;
  selectedReciter: string;
  isPlaying: boolean;
  currentAudio: string | null;
  onSelectReciter: (reciterId: string) => void;
  onPlayCurrentSurah: (reciterId?: string) => void;
  onPauseAudio: () => void;
  onPlayCuratedRecitation: (recitation: CuratedRecitation) => void;
}

export function SelectedRecitationsCard({
  darkMode,
  currentSurah,
  currentSurahName,
  selectedReciter,
  isPlaying,
  currentAudio,
  onSelectReciter,
  onPlayCurrentSurah,
  onPauseAudio,
  onPlayCuratedRecitation
}: SelectedRecitationsCardProps) {
  const currentMeta = getSurahAudioTrackMeta(currentSurah, selectedReciter);
  const isCurrentSurahPlaying = isPlaying && currentAudio === currentMeta.audioUrl;

  return (
    <Card
      data-testid="selected-recitations-card"
      className="mb-6 overflow-hidden spiritual-surface"
    >
      <div
        className={`px-4 py-3 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          darkMode ? 'border-slate-700 bg-slate-900/40' : 'border-emerald-100 bg-emerald-50/70'
        }`}
      >
        <div>
          <h3 className="font-bold flex items-center gap-2 text-base">
            <Headphones className="w-4 h-4 text-emerald-500 shrink-0" />
            تلاوات صوتية مختارة للقرآن الكريم
          </h3>
          <p className={`text-xs mt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            استمع مباشرة إلى تلاوات مختارة لكبار القراء أو شغّل سورة {currentSurahName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="اختيار القارئ للسورة الحالية"
            value={selectedReciter}
            onChange={(event) => {
              const nextReciter = event.target.value;
              onSelectReciter(nextReciter);
              onPlayCurrentSurah(nextReciter);
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              darkMode
                ? 'border-slate-700 bg-slate-800 text-slate-100'
                : 'border-emerald-200 bg-white text-slate-700'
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
            onClick={() => (isCurrentSurahPlaying ? onPauseAudio() : onPlayCurrentSurah())}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {isCurrentSurahPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 ml-1" />
                إيقاف {currentSurahName}
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 ml-1" />
                استماع للسورة الحالية
              </>
            )}
          </Button>
        </div>
      </div>

      <CardContent className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CURATED_RECITATIONS.map((item) => {
            const meta = getSurahAudioTrackMeta(item.surahNumber, item.reciterId);
            const isSelectedTrack =
              currentSurah === item.surahNumber &&
              selectedReciter === item.reciterId &&
              currentAudio === meta.audioUrl;
            const isTrackPlaying = isSelectedTrack && isPlaying;

            return (
              <div
                key={item.id}
                data-testid={`curated-recitation-${item.id}`}
                className={`rounded-xl border p-3 transition-colors flex items-center justify-between gap-3 ${
                  isSelectedTrack
                    ? darkMode
                      ? 'border-emerald-500 bg-emerald-950/35'
                      : 'border-emerald-500 bg-emerald-50/75'
                    : darkMode
                      ? 'border-slate-700 bg-slate-900/45 hover:border-slate-600'
                      : 'border-emerald-100 bg-white/80 hover:border-emerald-200'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm truncate">{item.title}</span>
                    <Badge
                      variant="outline"
                      className={`text-[10px] shrink-0 ${
                        darkMode
                          ? 'border-slate-600 text-emerald-300'
                          : 'border-emerald-200 text-emerald-700 bg-emerald-50/70'
                      }`}
                    >
                      {item.badge}
                    </Badge>
                  </div>
                  <p className={`text-xs truncate ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {meta.reciterName} • {meta.reciterStyle}
                  </p>
                  <p className={`text-[11px] truncate ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {item.subtitle}
                  </p>
                </div>

                <Button
                  size="sm"
                  variant={isTrackPlaying ? 'default' : 'outline'}
                  aria-label={
                    isTrackPlaying
                      ? `إيقاف تلاوة ${item.title}`
                      : `استماع إلى ${item.title} بصوت ${meta.reciterName}`
                  }
                  onClick={() => {
                    if (isTrackPlaying) {
                      onPauseAudio();
                    } else {
                      onPlayCuratedRecitation(item);
                    }
                  }}
                  className={
                    isTrackPlaying
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shrink-0'
                      : 'shrink-0'
                  }
                >
                  {isTrackPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 ml-1" />
                      يعمل
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 ml-1" />
                      استماع
                    </>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
