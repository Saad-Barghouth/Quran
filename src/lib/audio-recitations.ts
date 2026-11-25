import { reciters, surahs } from '../data/quran';

export const RECITER_SURAH_AUDIO_BASE: Record<string, string> = {
  '1': 'https://server7.mp3quran.net/basit/',
  '2': 'https://server13.mp3quran.net/husr/',
  '3': 'https://server8.mp3quran.net/afs/',
  '4': 'https://server6.mp3quran.net/ghamdi/',
  '5': 'https://server11.mp3quran.net/sds/',
  '6': 'https://server12.mp3quran.net/maher/',
  '7': 'https://server11.mp3quran.net/yasser/',
  '8': 'https://server6.mp3quran.net/qtm/'
};

export const PLAYBACK_SPEED_OPTIONS = [0.75, 1, 1.25, 1.5] as const;

export interface CuratedRecitation {
  id: string;
  title: string;
  subtitle: string;
  surahNumber: number;
  reciterId: string;
  badge: string;
}

export const CURATED_RECITATIONS: CuratedRecitation[] = [
  {
    id: 'fatiha-basit',
    title: 'سورة الفاتحة',
    subtitle: 'تلاوة مجودة خاشعة لأم الكتاب',
    surahNumber: 1,
    reciterId: '1',
    badge: 'مجود'
  },
  {
    id: 'kahf-yasser',
    title: 'سورة الكهف',
    subtitle: 'نور ما بين الجمعتين بصوت مؤثر',
    surahNumber: 18,
    reciterId: '7',
    badge: 'مختارة'
  },
  {
    id: 'yasin-afasy',
    title: 'سورة يس',
    subtitle: 'قلب القرآن بتلاوة متقنة واضحة',
    surahNumber: 36,
    reciterId: '3',
    badge: 'مشهورة'
  },
  {
    id: 'rahman-maher',
    title: 'سورة الرحمن',
    subtitle: 'تلاوة هادئة من رحاب الحرم المكي',
    surahNumber: 55,
    reciterId: '6',
    badge: 'الحرم'
  },
  {
    id: 'mulk-ghamdi',
    title: 'سورة الملك',
    subtitle: 'تلاوة عذبة للمنجية قبل النوم',
    surahNumber: 67,
    reciterId: '4',
    badge: 'مسائية'
  },
  {
    id: 'yusuf-qatami',
    title: 'سورة يوسف',
    subtitle: 'أحسن القصص بأداء عاطفي خاشع',
    surahNumber: 12,
    reciterId: '8',
    badge: 'قصص'
  },
  {
    id: 'baqarah-hussary',
    title: 'سورة البقرة',
    subtitle: 'تحقيق وتجويد تعليمي متقن',
    surahNumber: 2,
    reciterId: '2',
    badge: 'تعليمية'
  },
  {
    id: 'ikhlas-sudais',
    title: 'سورة الإخلاص',
    subtitle: 'تلاوة ندية تعدل ثلث القرآن',
    surahNumber: 112,
    reciterId: '5',
    badge: 'قصيرة'
  }
];

export function buildSurahAudioUrl(surahNumber: number, reciterId: string): string {
  const safeSurah = Math.min(114, Math.max(1, Math.trunc(surahNumber) || 1));
  const reciterBase = RECITER_SURAH_AUDIO_BASE[reciterId] || RECITER_SURAH_AUDIO_BASE['7'];
  const surahPart = safeSurah.toString().padStart(3, '0');
  return `${reciterBase}${surahPart}.mp3`;
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '00:00';
  }

  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${remainingSeconds
      .toString()
      .padStart(2, '0')}`;
  }

  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
}

export function clampAudioVolume(volume: number): number {
  if (!Number.isFinite(volume)) {
    return 0.85;
  }
  return Math.min(1, Math.max(0, Math.round(volume * 100) / 100));
}

export function getNextPlaybackRate(currentRate: number): number {
  const idx = PLAYBACK_SPEED_OPTIONS.findIndex((rate) => Math.abs(rate - currentRate) < 0.01);
  if (idx === -1) {
    return 1;
  }
  return PLAYBACK_SPEED_OPTIONS[(idx + 1) % PLAYBACK_SPEED_OPTIONS.length];
}

export function getSurahAudioTrackMeta(surahNumber: number, reciterId: string) {
  const safeSurahNumber = Math.min(114, Math.max(1, Math.trunc(surahNumber) || 1));
  const surah = surahs.find((item) => item.number === safeSurahNumber) || surahs[0];
  const reciter = reciters.find((item) => item.id === reciterId) || reciters[6] || reciters[0];

  return {
    surahNumber: surah.number,
    surahName: surah.name,
    versesCount: surah.verses,
    reciterId: reciter.id,
    reciterName: reciter.nameArabic,
    reciterStyle: reciter.style,
    audioUrl: buildSurahAudioUrl(surah.number, reciter.id)
  };
}
