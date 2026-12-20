import type { Interval, Recording } from '../types/audio.ts'

// The FFmpeg stream is 16-bit PCM. Keep its fmt chunk (including channel layout)
// and fill in the lengths that a non-seekable WAV output cannot know up front.
export function withHeader(header: ArrayBuffer, parts: Blob[]) {
  const bytes = parts.reduce((sum, part) => sum + part.size, 0)
  const view = new DataView(header.slice(0))
  view.setUint32(4, bytes + header.byteLength - 8, true)
  view.setUint32(header.byteLength - 4, bytes, true)
  return new Blob([view, ...parts], { type: 'audio/wav' })
}

export function editedAudio(source: Recording, keep: Interval[]): Recording {
  const { audio, header, channels, sampleRate, peaks, duration } = source
  if (keep.length === 1 && keep[0].start === 0 && keep[0].end === duration) return source
  const offset = (time: number) => header.byteLength + Math.round(time * sampleRate) * channels * 2
  const parts = keep.map(({ start, end }) => audio.slice(offset(start), offset(end)))
  const result = withHeader(header, parts)
  const peakAt = (time: number) => Math.round((time * peaks.length) / duration)
  const segments = keep.map(({ start, end }) => peaks.subarray(peakAt(start), peakAt(end)))
  const edited = new Float32Array(
    Math.max(
      1,
      segments.reduce((n, part) => n + part.length, 0),
    ),
  )
  let position = 0
  for (const segment of segments) {
    edited.set(segment, position)
    position += segment.length
  }
  return {
    ...source,
    audio: result,
    peaks: edited,
    duration: (result.size - header.byteLength) / (channels * 2 * sampleRate),
  }
}
