import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import {
  ArrowLeftRight,
  Download,
  FileAudio,
  LoaderCircle,
  Maximize,
  Pause,
  Play,
  Redo2,
  ScanLine,
  SlidersHorizontal,
  SkipBack,
  SkipForward,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { IconButton, Slider } from '../../../components/Controls'
import type { Editor } from '../hooks/useEditor'
import { useWaveform } from '../hooks/useWaveform'
import { levelFraction } from '../utils/levels'
import { cutName, durationLabel, fileSize, timeLabel } from '../utils/regions'
import { ImportArea } from './ImportArea'

export interface Playback {
  play(): void
  seek(time: number): void
  skip(seconds: number): void
}

interface PlayerProps {
  editor: Editor
  choose: () => void
  onExport: () => void
  ref: Ref<Playback>
}

export function Player({ editor, choose, onExport, ref }: PlayerProps) {
  const { current, track, preview, setPreview, busy, cancel, editedDuration, selected } = editor
  const { container, playing, time, wave, zoom, maxZoom, adjustZoom, play, scale } = useWaveform(editor)
  const [dragging, setDragging] = useState(false)
  const disabled = !wave || !!busy
  const duration = current?.duration ?? 0
  const { threshold } = editor.settings
  const filename = track?.file.name ?? ''
  const dot = filename.lastIndexOf('.')
  const extensionStart = dot > 0 ? dot : filename.length
  const metadata = track
    ? fileSize(track.file.size) + ' · ' + (track.source.sampleRate / 1000).toLocaleString('vi-VN') + ' kHz'
    : ''

  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const player = panel.current
    if (!track || !player) return

    // Reserve the actual sticky height when scrolling a focused setting into view.
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.setProperty('--player-height', player.offsetHeight + 'px')
    })
    observer.observe(player, { box: 'border-box' })
    return () => {
      observer.disconnect()
      root.style.removeProperty('--player-height')
    }
  }, [track])

  const status = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (busy) status.current?.scrollIntoView({ block: 'nearest' })
  }, [busy])

  useImperativeHandle(ref, () => ({
    play,
    seek: (time) => wave?.setTime(time),
    skip: (seconds) => wave?.skip(seconds),
  }))

  return (
    <section
      ref={panel}
      aria-label="Trình phát âm thanh"
      className={'panel player ' + (dragging ? 'dragging' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (!busy) setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (!busy && e.dataTransfer.files.length) editor.open(e.dataTransfer.files[0])
      }}
    >
      <div className="player-content" inert={!!busy}>
        {track && current ? (
          <>
            <div className="file-head">
              <div className="file-name flex min-w-0 items-center gap-3">
                <FileAudio className="text-brand" size={24} />
                <div className="min-w-0">
                  <h2 className="flex" title={filename} aria-label={filename}>
                    <span className="truncate">{filename.slice(0, extensionStart)}</span>
                    <span className="shrink-0">{filename.slice(extensionStart)}</span>
                  </h2>
                  <p className="file-meta">{metadata}</p>
                </div>
              </div>
              <div className="edit-actions">
                <button className="button outline-button compact" onClick={choose}>
                  <ArrowLeftRight /> Đổi tệp
                </button>
                <IconButton label="Hoàn tác" disabled={!!busy || !editor.canUndo} onClick={() => editor.step(true)}>
                  <Undo2 />
                </IconButton>
                <IconButton label="Làm lại" disabled={!!busy || !editor.canRedo} onClick={() => editor.step(false)}>
                  <Redo2 />
                </IconButton>
                <button className="button primary download" onClick={onExport} disabled={!!busy || !editedDuration}>
                  <Download /> Tải về máy
                </button>
              </div>
            </div>
            <div className="cut-controls">
              <button
                className="button outline-button detect"
                title="Tìm khoảng lặng"
                aria-label="Tìm khoảng lặng"
                onClick={editor.detect}
              >
                <ScanLine /> <span>Tìm khoảng lặng</span>
              </button>
              <div className="segments" role="group" aria-label="Chọn bản muốn nghe">
                <button aria-pressed={!preview} disabled={disabled} onClick={() => setPreview(false)}>
                  Bản gốc
                </button>
                <button
                  aria-pressed={preview}
                  disabled={disabled || editedDuration <= 0}
                  onClick={() => setPreview(true)}
                >
                  Bản đã cắt
                </button>
              </div>
              <div className="cut-info">
                <dl className="summary" aria-label="Thời lượng bản ghi">
                  {(
                    [
                      ['Bản gốc', editor.duration],
                      ['Cắt bỏ', editor.duration - editedDuration],
                      ['Còn lại', editedDuration],
                    ] as const
                  ).map(([label, seconds]) => {
                    const full = durationLabel(seconds)
                    return (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd title={full} aria-label={full}>
                          {full.length > 10 ? timeLabel(seconds, seconds >= 3600 ? 1 : 2) : full}
                        </dd>
                      </div>
                    )
                  })}
                </dl>
                <button
                  className="icon-button outline-button settings"
                  title="Cài đặt tìm khoảng lặng"
                  aria-label="Cài đặt tìm khoảng lặng"
                  aria-expanded={editor.showThreshold}
                  aria-controls="silence-settings"
                  onClick={() => editor.setShowThreshold(!editor.showThreshold)}
                >
                  <SlidersHorizontal />
                </button>
              </div>
            </div>
            <div className="wave-frame">
              <div
                className="wave"
                ref={container}
                aria-label={preview ? 'Sóng âm bản đã cắt' : 'Sóng âm bản gốc'}
              />
              {!preview && selected?.enabled && scale * (selected.end - selected.start) < 175 && (
                <div className="cut-detail">
                  {cutName(selected, editor.selectedIndex + 1)} · {timeLabel(selected.start, 2)} –{' '}
                  {timeLabel(selected.end, 2)}
                </div>
              )}
              {editor.showThreshold && (
                <div className="threshold-guide">
                  <div className="threshold-band" style={{ height: levelFraction(threshold) * 100 + '%' }}>
                    <span>
                      <span className="hidden sm:inline">Ngưỡng </span>
                      {threshold} dB
                    </span>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <ImportArea choose={choose} />
        )}
        {track && (
          <div className="transport">
            <div className="playback">
              <IconButton label="Về đầu bản ghi" disabled={disabled} onClick={() => wave?.setTime(0)}>
                <SkipBack fill="currentColor" />
              </IconButton>
              <IconButton
                className="play"
                label={playing ? 'Tạm dừng' : 'Phát'}
                disabled={disabled}
                onClick={play}
              >
                {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}{' '}
                <span>{playing ? 'Tạm dừng' : 'Phát'}</span>
              </IconButton>
              <IconButton
                label="Đến cuối bản ghi"
                disabled={disabled}
                onClick={() => {
                  wave?.pause()
                  wave?.setTime(duration)
                }}
              >
                <SkipForward fill="currentColor" />
              </IconButton>
              <div className="timecode">
                <span>{timeLabel(time)}</span>
                <span className="total-time"> / {timeLabel(duration)}</span>
              </div>
            </div>
            <div className="zoom flex items-center gap-2">
              <IconButton
                label="Thu nhỏ"
                disabled={disabled || zoom <= 0}
                onClick={() => adjustZoom(zoom - 1)}
              >
                <ZoomOut />
              </IconButton>
              <Slider
                label="Độ phóng to"
                min={0}
                max={maxZoom}
                value={zoom}
                disabled={disabled}
                onChange={adjustZoom}
              />
              <IconButton
                label="Phóng to"
                disabled={disabled || zoom >= maxZoom}
                onClick={() => adjustZoom(zoom + 1)}
              >
                <ZoomIn />
              </IconButton>
              <div className="divider" />
              <IconButton
                label="Xem toàn bộ sóng âm"
                disabled={disabled || !zoom}
                onClick={() => adjustZoom(0)}
              >
                <Maximize />
              </IconButton>
            </div>
          </div>
        )}
      </div>
      {busy && (
        <div ref={status} className="busy">
          <LoaderCircle className="animate-spin text-brand" size={30} />
          <span role="status">{busy}</span>
          <button className="button outline-button compact" onClick={cancel}>
            Hủy
          </button>
        </div>
      )}
    </section>
  )
}
