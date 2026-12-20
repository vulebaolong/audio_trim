import type { Region } from 'wavesurfer.js/plugins/regions'
import type { Cut } from '../types/audio'
import { cutName, timeLabel } from './regions'

function labelPart(part: string) {
  const span = document.createElement('span')
  span.setAttribute('part', part)
  return span
}

function secondsLabel(seconds: number) {
  return String(Math.round(seconds * 100) / 100).replace('.', ',')
}

type Label = {
  region: Region
  name: string
  number: number
  width: number
  height: number
  start: number
  end: number
  visible: boolean
}

function paint(label: Label) {
  const { region, name, number, width, visible } = label
  const { start, end, element } = region
  if (!element) return

  if (width < 32 || !visible) {
    if (region.content) region.content.hidden = true
    return
  }

  let content = region.content
  if (!content) {
    content = document.createElement('div')
    content.append(labelPart('cut-name'), labelPart('cut-start'), labelPart('cut-end'))
    region.setContent(content)
  }
  content.hidden = false
  const [caption, left, right] = content.children
  const title = width >= name.length * 7 + 14 ? name : '#' + number
  if (caption.textContent !== title) caption.textContent = title

  let from = timeLabel(start, 2)
  let to = timeLabel(end, 2)
  if (width < (from.length + to.length) * 7 + 24 && end < 60) {
    from = secondsLabel(start)
    to = secondsLabel(end)
  }
  const staggered = width < (from.length + to.length) * 7 + 24
  const fits = !staggered || (label.height >= 74 && width > Math.max(from.length, to.length) * 8 + 14)
  left.setAttribute('part', staggered ? 'cut-start staggered' : 'cut-start')
  left.toggleAttribute('hidden', !fits)
  right.toggleAttribute('hidden', !fits)
  if (left.textContent !== from) left.textContent = from
  if (right.textContent !== to) right.textContent = to
}

// WaveSurfer mounts only regions in view. Measure them together after layout, never inside the drag loop.
export function createRegionLabels() {
  const labels = new WeakMap<Element, Label>()
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const label = labels.get(entry.target)
      if (!label) continue
      const box = entry.borderBoxSize[0]
      label.width = box.inlineSize
      label.height = box.blockSize
      // Avoid covering the entire waveform with borders when cuts are less than a pixel wide.
      if (label.region.element) {
        label.region.element.style.borderInlineWidth = label.width >= 5 ? '1px' : '0'
      }
      paint(label)
    }
  })

  function sync(region: Region, cut: Cut, number: number, visible: boolean) {
    const element = region.element
    if (!element) return
    const previous = labels.get(element)
    const name = cutName(cut, number)
    if (
      previous && previous.name === name && previous.start === cut.start &&
      previous.end === cut.end && previous.visible === visible
    ) return

    const label = {
      region, name, number, visible, start: cut.start, end: cut.end,
      width: previous?.width ?? 0, height: previous?.height ?? 0,
    }
    labels.set(element, label)
    element.title = name + ' · ' + timeLabel(cut.start, 2) + ' – ' + timeLabel(cut.end, 2)
    if (previous) {
      paint(label)
    } else {
      element.style.borderInlineWidth = '0'
      observer.observe(element, { box: 'border-box' })
      region.once('remove', () => observer.unobserve(element))
    }
  }

  function move(region: Region) {
    const label = region.element && labels.get(region.element)
    if (label) paint(label)
  }

  return { sync, move, destroy: () => observer.disconnect() }
}
