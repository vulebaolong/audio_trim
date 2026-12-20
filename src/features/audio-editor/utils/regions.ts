import type { Cut, Interval, Settings } from '../types/audio.ts'

export const defaults: Settings = { threshold: -40, minimum: 1, padding: 200 }

export function cutName(cut: Cut, number: number) {
  return (cut.source === 'manual' ? 'Đoạn tự chọn ' : 'Khoảng lặng ') + number
}

export function detectIntervals() {
  const intervals: Interval[] = []
  let start: number | undefined

  return {
    read(message: string) {
      if (!message.includes('silencedetect')) return
      const match = /silence_(start|end):\s*([\d.e+-]+)/.exec(message)
      if (!match) return
      const value = Number(match[2])
      if (!Number.isFinite(value)) return
      if (match[1] === 'start') start = Math.max(0, value)
      else if (start !== undefined) {
        intervals.push({ start, end: value })
        start = undefined
      }
    },
    finish(duration: number) {
      if (start !== undefined) intervals.push({ start, end: duration })
      // FFmpeg rounds logged times to six significant digits.
      const tolerance = Math.max(0.00001, 0.5 * 10 ** (Math.floor(Math.log10(duration)) - 5))
      return intervals.map(({ start, end }) => ({
        start,
        end: end >= duration - tolerance ? duration : end,
      }))
    },
  }
}

export function silenceCuts(intervals: Interval[], duration: number, padding: number): Cut[] {
  return intervals
    .map(({ start, end }, i): Cut => ({
      start: start === 0 ? 0 : start + padding / 1000,
      end: end >= duration ? duration : end - padding / 1000,
      source: 'silence',
      enabled: true,
      id: 'silence-' + i,
    }))
    .filter((cut) => cut.end > cut.start)
}

// Keep distinct, editable regions in history. Only merge them when deriving the audio.
export function keptIntervals(cuts: Cut[], duration: number): Interval[] {
  const kept: Interval[] = []
  let cursor = 0
  for (const cut of cuts.filter((c) => c.enabled).sort((a, b) => a.start - b.start)) {
    if (cut.start > cursor) kept.push({ start: cursor, end: cut.start })
    cursor = Math.max(cursor, cut.end)
  }
  if (cursor < duration) kept.push({ start: cursor, end: duration })
  return kept
}

export function timeLabel(seconds: number, decimals = 1) {
  const scale = 10 ** decimals
  const ticks = Math.round(seconds * scale)
  const whole = Math.floor(ticks / scale)
  const pad = (n: number) => String(n).padStart(2, '0')
  const hours = whole >= 3600 ? pad(Math.floor(whole / 3600)) + ':' : ''
  const fraction = decimals ? ',' + String(ticks % scale).padStart(decimals, '0') : ''
  return hours + pad(Math.floor(whole / 60) % 60) + ':' + pad(whole % 60) + fraction
}

export function fileSize(bytes: number) {
  return bytes >= 1048576
    ? (bytes / 1048576).toFixed(1).replace('.', ',') + ' MB'
    : Math.ceil(bytes / 1024) + ' KB'
}

export function durationLabel(seconds: number) {
  const ticks = Math.round(seconds * 100)
  const hours = Math.floor(ticks / 360000)
  const minutes = Math.floor(ticks / 6000) % 60
  const rest = (ticks % 6000) / 100
  const parts: string[] = []
  if (hours) parts.push(hours + ' giờ')
  if (minutes) parts.push(minutes + ' phút')
  if (rest || !parts.length) parts.push(String(rest).replace('.', ',') + ' giây')
  return parts.join(' ')
}
