import { useEffect, useEffectEvent, useRef, useState } from 'react'
import WaveSurfer from 'wavesurfer.js'
import Regions from 'wavesurfer.js/plugins/regions'
import Timeline from 'wavesurfer.js/plugins/timeline'
import type { Editor } from './useEditor'
import { timeLabel } from '../utils/regions'
import { createRegionLabels } from '../utils/regionLabels'

const overlay = 'rgba(234, 88, 94, 0.31)'

export function useWaveform(editor: Editor) {
  const container = useRef<HTMLDivElement>(null)
  const [player, setPlayer] = useState<{
    wave: WaveSurfer
    regions: InstanceType<typeof Regions>
    labels: ReturnType<typeof createRegionLabels>
  }>()
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [zoom, setZoom] = useState(0)
  const [scale, setScale] = useState(0)
  const { current, preview, cuts, selected, busy, exportOpen, setError, select } = editor
  const wave = player?.wave
  const onAdd = useEffectEvent(editor.add)
  const onUpdate = useEffectEvent(editor.update)
  const maxZoom = Math.max(2, Math.min(12, Math.ceil(Math.log2(current?.duration || 1))))

  useEffect(() => {
    if (!current || !container.current) return
    const regions = Regions.create()
    const labels = createRegionLabels()
    const timeline = Timeline.create({
      height: 32,
      insertPosition: 'beforebegin',
      // Use every third adaptive tick. Fixed second intervals can crowd hour-long tracks.
      primaryLabelInterval: current.duration,
      secondaryLabelInterval: current.duration,
      primaryLabelSpacing: 6,
      secondaryLabelSpacing: 3,
      secondaryLabelOpacity: 0.9,
      formatTimeCallback: (seconds) => timeLabel(seconds, 0),
      style: { fontSize: '15px', color: 'var(--color-muted)' },
    })
    const ws = WaveSurfer.create({
      container: container.current,
      plugins: [regions, timeline],
      height: 'auto',
      waveColor: '#6098d9',
      progressColor: '#95c6f2',
      cursorColor: '#dce9ef',
      cursorWidth: 2,
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      barMinHeight: 2,
      normalize: false,
    })

    const measure = () => setScale(ws.getWrapper().clientWidth / current.duration)
    ws.on('redraw', measure)
    ws.on('ready', () => {
      measure()
      setPlayer({ wave: ws, regions, labels })
      if (!preview) regions.enableDragSelection({ id: 'drawing', color: overlay, minLength: 0.001 })
    })
    ws.on('play', () => setPlaying(true))
    ws.on('pause', () => setPlaying(false))
    ws.on('timeupdate', (seconds) => setTime(Math.round(seconds * 20) / 20))
    ws.on('click', () => select(undefined))
    ws.on('error', () => setError('Không phát được âm thanh. Hãy thử tệp khác hoặc dùng trình duyệt khác.'))
    regions.on('region-clicked', (r, event) => {
      event.stopPropagation()
      select(r.id)
      const bounds = ws.getWrapper().getBoundingClientRect()
      ws.setTime(((event.clientX - bounds.left) / bounds.width) * current.duration)
    })
    regions.on('region-update', labels.move)
    regions.on('region-updated', (r) => {
      onUpdate(r.id, { start: r.start, end: r.end })
    })
    regions.on('region-created', (r) => {
      if (r.id === 'drawing') {
        r.remove()
        onAdd({ start: r.start, end: r.end })
      }
    })
    void ws.loadBlob(current.audio, [current.peaks], current.duration).catch(() => {
      setError('Không hiển thị được sóng âm. Hãy chọn bản ghi ngắn hơn.')
    })
    return () => {
      labels.destroy()
      ws.destroy()
      setPlayer(undefined)
      setTime(0)
      setPlaying(false)
      setZoom(0)
    }
  }, [current, preview, select, setError])

  useEffect(() => {
    if (!player || preview) return
    const existing = new Map(player.regions.getRegions().map((r) => [r.id, r]))
    let labelEnd = 0
    for (const [index, cut] of cuts.entries()) {
      const active = cut.id === selected?.id
      const color = !cut.enabled ? 'rgba(155,173,190,0.10)' : active ? 'rgba(234,88,94,0.46)' : overlay
      const options = { start: cut.start, end: cut.end, color, resize: active, drag: active }
      const previous = existing.get(cut.id)
      existing.delete(cut.id)
      const region = previous ?? player.regions.addRegion({
        ...options,
        id: cut.id,
        minLength: 0.001,
        avoidOverlapping: false,
      })
      const unchanged =
        previous && previous.color === color && previous.drag === active &&
        previous.start === cut.start && previous.end === cut.end
      if (previous && !unchanged) previous.setOptions(options)

      // In overlapping cuts, give the selected label priority.
      const overlapsSelection = selected?.enabled && selected.start < cut.end && selected.end > cut.start
      const show = cut.enabled && (active || (!overlapsSelection && cut.start >= labelEnd))
      player.labels.sync(region, cut, index + 1, show)
      if (show) labelEnd = cut.end
      if (unchanged) continue
      if (region.element) {
        region.element.style.borderInlineStyle = cut.enabled ? 'solid' : 'dashed'
        region.element.style.borderInlineColor = cut.enabled ? '#ee8889' : 'var(--color-control)'
        region.element.style.outline = active ? '2px solid var(--color-handle)' : ''
        region.element.style.outlineOffset = '-2px'
        region.element.style.zIndex = active ? '3' : '1'
        region.element.style.cursor = active ? 'grab' : 'pointer'
      }
    }
    existing.forEach((region) => region.remove())
  }, [cuts, player, preview, selected])

  useEffect(() => {
    if (busy || exportOpen) wave?.pause()
  }, [wave, busy, exportOpen])

  function adjustZoom(value: number) {
    if (!wave || !current) return
    const pixels = value === 0 ? 0 : (wave.getWidth() / current.duration) * 2 ** value
    wave.zoom(pixels)
    setZoom(value)
  }

  function play() {
    void wave
      ?.playPause()
      .catch(() => setError('Không phát được âm thanh. Hãy kiểm tra loa hoặc tai nghe rồi thử lại.'))
  }

  return { container, playing, time, wave, zoom, maxZoom, adjustZoom, play, scale }
}
