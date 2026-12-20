export interface Interval {
  start: number
  end: number
}

export interface Cut extends Interval {
  id: string
  source: 'manual' | 'silence'
  enabled: boolean
}

export interface Settings {
  threshold: number
  minimum: number
  padding: number
}

export interface Recording {
  audio: Blob
  peaks: Float32Array
  duration: number
  sampleRate: number
  channels: number
  header: ArrayBuffer
}

export interface Analysis {
  recording?: Recording
  silence: Interval[]
}

export type Job =
  | { kind: 'import'; input: Blob; settings: Settings }
  | { kind: 'detect'; input: Blob; settings: Settings; duration: number }
  | { kind: 'mp3'; input: Blob; channels: number }

export type Reply = Analysis | { mp3: Blob } | { error: string }
