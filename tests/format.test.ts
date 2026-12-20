import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildNoteMarkdown,
  formatBytes,
  formatDuration,
  parseJsonLenient,
} from '../src/utils/format.ts';

test('formatDuration formats MM:SS and HH:MM:SS', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65), '01:05');
  assert.equal(formatDuration(3661), '01:01:01');
});

test('formatBytes formats bytes, KB, MB', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(5 * 1024 * 1024), '5.0 MB');
});

test('parseJsonLenient parses raw, fenced, and noisy JSON', () => {
  assert.deepEqual(parseJsonLenient<{ a: number }>('{"a": 1}'), { a: 1 });
  assert.deepEqual(
    parseJsonLenient<{ a: number }>('```json\n{"a": 2}\n```'),
    { a: 2 }
  );
  assert.deepEqual(
    parseJsonLenient<{ a: number }>('Berikut hasilnya: {"a": 3} selesai.'),
    { a: 3 }
  );
});

test('buildNoteMarkdown includes title, TL;DR, and action items', () => {
  const md = buildNoteMarkdown({
    id: 'n1',
    title: 'Rapat Mingguan',
    createdAt: 1700000000000,
    durationSec: 120,
    audioSizeBytes: 1024,
    audioDeleted: true,
    bookmarks: [],
    status: 'done',
    qaHistory: [],
    analysis: {
      title: 'Rapat Produk Q4',
      tldr: ['Rilis diundur 1 minggu'],
      keyPoints: ['Perlu QA tambahan'],
      decisions: ['Fokus ke bug kritis'],
      actionItems: [
        { id: 'a1', task: 'Fix login', owner: 'Budi', deadline: 'Jumat', done: false },
      ],
      openQuestions: [],
      highlights: [],
      transcript: 'Budi: Kita fix login dulu.',
    },
  });

  assert.match(md, /# Rapat Produk Q4/);
  assert.match(md, /Rilis diundur 1 minggu/);
  assert.match(md, /- \[ \] Fix login \(Budi · Jumat\)/);
  assert.match(md, /Budi: Kita fix login dulu\./);
});
