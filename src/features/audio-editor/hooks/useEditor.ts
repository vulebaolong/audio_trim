import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Cut, Interval, Recording, Settings } from '../types/audio'
import { defaults, keptIntervals, silenceCuts } from '../utils/regions'
import { editedAudio } from '../utils/wav'
import { AudioError } from '../services/audio-error'
import { AudioEngine } from '../services/engine'

interface Track {
  source: Recording
  file: File
  silence: Interval[]
  settings: Settings
}

type History = { past: Cut[][]; cuts: Cut[]; future: Cut[][] }
const initialHistory: History = { past: [], cuts: [], future: [] }

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function useEditor() {
  const [engine] = useState(() => new AudioEngine())
  const manualCount = useRef(0)
  const pending = useRef<AbortController | null>(null)
  const [track, setTrack] = useState<Track>()
  const [settings, setSettings] = useState(defaults)
  const [history, setHistory] = useState(initialHistory)
  const [selection, select] = useState<string>()
  const [showThreshold, setShowThreshold] = useState(false)
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [exportOpen, setExportOpen] = useState(false)
  const { past, future } = history
  const cuts = useMemo(() => history.cuts.toSorted((a, b) => a.start - b.start), [history.cuts])
  const selectedIndex = selection ? cuts.findIndex((cut) => cut.id === selection) : -1
  const selected = cuts[selectedIndex]
  const source = track?.source
  const duration = source?.duration ?? 0
  const keep = useMemo(() => keptIntervals(cuts, duration), [cuts, duration])
  const editedDuration = source
    ? keep.reduce(
        (sum, cut) =>
          sum + Math.round(cut.end * source.sampleRate) - Math.round(cut.start * source.sampleRate),
        0,
      ) / source.sampleRate
    : 0

  // Slice the PCM only when previewing or exporting, never while dragging.
  const needsRender = preview || exportOpen
  const edited = useMemo(
    () => (needsRender && source && editedDuration > 0 ? editedAudio(source, keep) : undefined),
    [needsRender, source, keep, editedDuration],
  )
  const current = preview ? edited : source

  useEffect(
    () => () => {
      pending.current?.abort()
      engine.stop()
    },
    [engine],
  )

  function cancel() {
    pending.current?.abort()
    pending.current = null
    setBusy('')
  }

  async function process(label: string, action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setError('')
    setBusy(label)
    try {
      await action(controller.signal)
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(
          e instanceof AudioError ? e.message : 'Không xử lý được tệp này. Hãy thử một bản ghi ngắn hơn.',
        )
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setBusy('')
      }
    }
  }

  function open(file: File) {
    if (!/\.(mp3|wav|m4a|flac)$/i.test(file.name) || !file.size) {
      setError('Tệp trống hoặc không đúng định dạng. Hãy chọn tệp MP3, WAV, M4A hoặc FLAC.')
      return
    }
    void process('Đang mở bản ghi và tìm khoảng lặng…', async (signal) => {
      const result = await engine.process({ kind: 'import', input: file, settings }, signal)
      if (!('recording' in result) || !result.recording)
        throw new AudioError('Không đọc được tệp này. Hãy chọn một bản ghi khác.')
      const { recording, silence } = result
      const detected = silenceCuts(silence, recording.duration, settings.padding)
      setTrack({ file, source: recording, silence, settings })
      setHistory({ ...initialHistory, cuts: detected })
      select(undefined)
      setPreview(false)
    })
  }

  const change = useCallback((apply: (cuts: Cut[]) => Cut[], id?: string) => {
    setPreview(false)
    select(id)
    setHistory(({ past, cuts }) => ({ past: [...past.slice(-59), cuts], cuts: apply(cuts), future: [] }))
  }, [])

  function step(back: boolean) {
    if (!(back ? past : future).length) return
    // Undo can restore thousands of rows. Let React yield to playback and pointer input.
    startTransition(() => {
      setPreview(false)
      select(undefined)
      setHistory((history) => {
        const { past, cuts, future } = history
        const next = (back ? past : future).at(-1)
        if (!next) return history
        return back
          ? { past: past.slice(0, -1), cuts: next, future: [...future, cuts] }
          : { past: [...past, cuts], cuts: next, future: future.slice(0, -1) }
      })
    })
  }

  function detect() {
    if (!track) return
    void process('Đang tìm khoảng lặng…', async (signal) => {
      let silence = track.silence
      if (settings.threshold !== track.settings.threshold || settings.minimum !== track.settings.minimum) {
        const result = await engine.process(
          { kind: 'detect', input: track.source.audio, settings, duration },
          signal,
        )
        if (!('silence' in result)) throw new AudioError('Không tìm được khoảng lặng. Hãy thử lại.')
        silence = result.silence
      }
      const detected = silenceCuts(silence, duration, settings.padding)
      setTrack({ ...track, settings, silence })
      change((cuts) => [...cuts.filter((cut) => cut.source === 'manual'), ...detected])
    })
  }

  function add({ start, end }: Interval) {
    if (!duration || end <= start || start < 0 || end > duration) return
    const id = 'manual-' + ++manualCount.current
    change((cuts) => [...cuts, { start, end, id, source: 'manual', enabled: true }], id)
  }

  const update = useCallback((id: string, values: Partial<Interval & { enabled: boolean }>) => {
    change(
      (cuts) => cuts.map((cut) => (cut.id === id ? { ...cut, ...values } : cut)),
      id,
    )
  }, [change])

  const remove = useCallback((id: string) => {
    change((cuts) => cuts.filter((cut) => cut.id !== id))
  }, [change])

  function removeAll() {
    change(() => [])
  }

  function toggleAll(enabled: boolean) {
    change((cuts) => cuts.map((cut) => (cut.enabled === enabled ? cut : { ...cut, enabled })))
  }

  function save(format: 'mp3' | 'wav') {
    if (!track || !edited) return
    setExportOpen(false)
    const name = track.file.name.replace(/\.[^.]+$/, '') + '-da-cat.' + format
    if (format === 'wav') {
      download(edited.audio, name)
      return
    }
    void process('Đang tạo tệp MP3…', async (signal) => {
      const result = await engine.process(
        { kind: 'mp3', input: edited.audio, channels: edited.channels },
        signal,
      )
      if ('mp3' in result) download(result.mp3, name)
    })
  }

  return {
    track,
    current,
    settings,
    setSettings,
    showThreshold,
    setShowThreshold,
    cuts,
    selected,
    selectedIndex,
    select,
    preview,
    setPreview,
    busy,
    error,
    setError,
    exportOpen,
    setExportOpen,
    duration,
    editedDuration,
    canUndo: !!past.length,
    canRedo: !!future.length,
    cancel,
    open,
    detect,
    step,
    add,
    update,
    remove,
    removeAll,
    toggleAll,
    save,
  }
}

export type Editor = ReturnType<typeof useEditor>
