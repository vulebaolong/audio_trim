import test from 'node:test'
import assert from 'node:assert/strict'
import type { Cut } from '../src/features/audio-editor/types/audio.ts'
import {
  detectIntervals,
  durationLabel,
  keptIntervals,
  silenceCuts,
  timeLabel,
} from '../src/features/audio-editor/utils/regions.ts'
import { levelFraction, peakHeight } from '../src/features/audio-editor/utils/levels.ts'
import { editedAudio } from '../src/features/audio-editor/utils/wav.ts'
import { WavStream } from '../src/features/audio-editor/services/wav-stream.ts'

test('padding only borders audible audio, even at the start or end', () => {
  const detector = detectIntervals()
  for (const label of ['start: 0', 'end: 1.5 | silence_duration: 1.5', 'start: 5', 'end: 6', 'start: 8']) {
    detector.read('[silencedetect @ 0xab] silence_' + label)
  }
  const cuts = silenceCuts(detector.finish(10), 10, 200)
  assert.deepEqual(keptIntervals(cuts, 10), [
    { start: 1.3, end: 5.2 },
    { start: 5.8, end: 8.2 },
  ])
  assert.deepEqual(silenceCuts([{ start: 2, end: 2.1 }], 3, 200), [])
  assert.deepEqual(keptIntervals(silenceCuts([{ start: 0, end: 1 }], 1, 200), 1), [])
})

test('overlapping, touching, nested and excluded cuts are combined only for playback', () => {
  const cuts = [
    [7, 8],
    [1, 4],
    [1, 2],
    [3, 7],
    [9, 10],
  ].map(([start, end], i): Cut => ({
    id: String(i),
    start,
    end,
    enabled: i !== 4,
    source: 'manual',
  }))
  assert.deepEqual(keptIntervals(cuts, 10), [
    { start: 0, end: 1 },
    { start: 8, end: 10 },
  ])
  assert.equal(cuts[0].start, 7)
  assert.deepEqual(keptIntervals([], 10), [{ start: 0, end: 10 }])
})

test('WAV stream joins exact PCM sample frames across batch boundaries', async () => {
  const input = new Uint8Array(44 + 2 ** 20 + 64)
  const view = new DataView(input.buffer)
  view.setUint32(12, 0x666d7420)
  view.setUint32(16, 16, true)
  view.setUint16(22, 2, true)
  view.setUint32(24, 48000, true)
  view.setUint32(36, 0x64617461)
  for (let i = 44; i < input.length; i++) input[i] = i % 251
  const stream = new WavStream()
  stream.write(input.subarray(0, 12))
  stream.write(input.subarray(12))
  const source = stream.finish()
  const edited = editedAudio(source, [
    { start: 0, end: 1 },
    { start: 3, end: source.duration },
  ])
  const output = new Uint8Array(await edited.audio.arrayBuffer())
  const frameBytes = 48000 * 4
  assert.equal(new DataView(output.buffer).getUint32(40, true), output.length - 44)
  assert.deepEqual(output.slice(44, 44 + frameBytes), input.slice(44, 44 + frameBytes))
  assert.deepEqual(output.slice(44 + frameBytes), input.slice(44 + 3 * frameBytes))
  assert.equal(edited.duration, (input.length - 44 - 2 * frameBytes) / frameBytes)
  assert.equal(source.audio.size, input.length)
})

test('time labels handle rounding and hours', () => {
  assert.equal(timeLabel(59.999), '01:00,0')
  assert.equal(timeLabel(3659.999, 2), '01:01:00,00')
})

test('summary reads out Vietnamese units and decimal fractions', () => {
  assert.equal(durationLabel(0), '0 giây')
  assert.equal(durationLabel(59.999), '1 phút')
  assert.equal(durationLabel(3661.25), '1 giờ 1 phút 1,25 giây')
})

test('waveform peaks and silence thresholds use the same absolute dB scale', () => {
  assert.equal(peakHeight(0), 0)
  assert.equal(peakHeight(32768), 1)
  for (const db of [-80, -60, -40, -20, 0]) {
    const amplitude = 32768 * 10 ** (db / 20)
    assert.ok(Math.abs(peakHeight(amplitude) - levelFraction(db)) < 1e-10)
  }
  assert.ok(levelFraction(-80) < levelFraction(-40))
  assert.ok(levelFraction(-40) < levelFraction(0))
})
