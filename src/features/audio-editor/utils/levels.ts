// Use one absolute dBFS scale for both the waveform and the threshold.
// The quietest non-zero 16-bit PCM sample is about -90 dBFS.
const floor = -90

export function levelFraction(db: number) {
  return Math.max(0, Math.min(1, (db - floor) / -floor))
}

export function peakHeight(peak: number) {
  return levelFraction(20 * Math.log10(peak / 32768))
}
