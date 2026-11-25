import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURATED_RECITATIONS,
  buildSurahAudioUrl,
  clampAudioVolume,
  formatAudioTime,
  getNextPlaybackRate,
  getSurahAudioTrackMeta
} from './audio-recitations';

test('buildSurahAudioUrl pads surah numbers and falls back safely for unknown reciters', () => {
  assert.equal(buildSurahAudioUrl(1, '1'), 'https://server7.mp3quran.net/basit/001.mp3');
  assert.equal(buildSurahAudioUrl(18, '7'), 'https://server11.mp3quran.net/yasser/018.mp3');
  assert.equal(buildSurahAudioUrl(114, 'unknown'), 'https://server11.mp3quran.net/yasser/114.mp3');
  assert.equal(buildSurahAudioUrl(999, '4'), 'https://server6.mp3quran.net/ghamdi/114.mp3');
});

test('formatAudioTime formats mm:ss and hh:mm:ss cleanly and handles invalid numbers', () => {
  assert.equal(formatAudioTime(0), '00:00');
  assert.equal(formatAudioTime(-5), '00:00');
  assert.equal(formatAudioTime(Number.NaN), '00:00');
  assert.equal(formatAudioTime(65), '01:05');
  assert.equal(formatAudioTime(3661), '1:01:01');
});

test('clampAudioVolume and getNextPlaybackRate bound values deterministically', () => {
  assert.equal(clampAudioVolume(-0.4), 0);
  assert.equal(clampAudioVolume(1.7), 1);
  assert.equal(clampAudioVolume(0.556), 0.56);
  assert.equal(clampAudioVolume(Number.NaN), 0.85);

  assert.equal(getNextPlaybackRate(1), 1.25);
  assert.equal(getNextPlaybackRate(1.5), 0.75);
  assert.equal(getNextPlaybackRate(2), 1);
});

test('CURATED_RECITATIONS entries resolve valid track metadata and audio URLs', () => {
  assert.ok(CURATED_RECITATIONS.length >= 6);
  CURATED_RECITATIONS.forEach((entry) => {
    const meta = getSurahAudioTrackMeta(entry.surahNumber, entry.reciterId);
    assert.equal(meta.surahNumber, entry.surahNumber);
    assert.equal(meta.reciterId, entry.reciterId);
    assert.ok(meta.audioUrl.endsWith('.mp3'));
  });
});
