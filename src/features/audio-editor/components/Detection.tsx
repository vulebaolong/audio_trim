import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Slider } from '../../../components/Controls'
import type { Editor } from '../hooks/useEditor'
import { defaults } from '../utils/regions'

const controls = [
  {
    field: 'threshold',
    label: 'Mức âm thanh',
    min: -80,
    max: 0,
    step: 1,
    unit: 'dB',
    hint: 'Phần sóng nằm giữa hai đường màu cam có âm lượng dưới ngưỡng. Bấm “Tìm khoảng lặng” để cập nhật các đoạn cắt.',
  },
  {
    field: 'minimum',
    label: 'Độ dài tối thiểu',
    min: 0.1,
    max: 5,
    step: 0.1,
    unit: 'giây',
    hint: 'Chỉ cắt khoảng lặng dài ít nhất bằng thời gian này.',
  },
  {
    field: 'padding',
    label: 'Khoảng nghỉ',
    min: 0,
    max: 1000,
    step: 10,
    unit: 'ms',
    hint: 'Giữ một chút im lặng trước và sau mỗi đoạn có tiếng. 200 ms bằng 0,2 giây.',
  },
] as const

export function Detection({ editor }: { editor: Editor }) {
  const { settings, setSettings, showThreshold } = editor
  const [draft, setDraft] = useState<{ field: string; text: string }>()
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!showThreshold) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    panel.current?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'instant' : 'smooth' })
  }, [showThreshold])

  return (
    <section id="silence-settings" ref={panel} hidden={!showThreshold} className="panel detection">
      <h2>Cài đặt tìm khoảng lặng</h2>
      <div className="control-list">
        {controls.map(({ field, label, min, max, step, unit, hint }) => {
          const value = settings[field]
          const set = (next: number) => setSettings({ ...settings, [field]: next })
          const formatted = String(value).replace('.', ',')
          return (
            <div className="setting" key={field}>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={field}>{label}</label>
                <div className="value-box">
                  <input
                    id={field}
                    type="text"
                    inputMode={field === 'threshold' ? 'text' : 'decimal'}
                    aria-label={label + ' (' + unit + ')'}
                    aria-describedby={field + '-hint'}
                    value={draft?.field === field ? draft.text : formatted}
                    onChange={(e) => {
                      const text = e.currentTarget.value
                      setDraft({ field, text })
                      if (field === 'threshold' && /^-?\d+$/.test(text)) {
                        const db = Number(text)
                        if (db >= min && db <= max) set(db)
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur()
                    }}
                    onBlur={(e) => {
                      const input = e.currentTarget
                      const raw = input.value.trim().replace(',', '.')
                      const next = Math.max(min, Math.min(max, Math.round(Number(raw) / step) * step))
                      if (raw && Number.isFinite(next)) set(Number(next.toFixed(1)))
                      setDraft(undefined)
                    }}
                  />
                  <span>{unit}</span>
                </div>
              </div>
              <Slider label={label} value={value} min={min} max={max} step={step} onChange={set} />
              <p id={field + '-hint'}>{hint}</p>
            </div>
          )
        })}
      </div>
      <button className="text-button" onClick={() => setSettings(defaults)}>
        <RotateCcw /> Đặt lại thông số ban đầu
      </button>
    </section>
  )
}
