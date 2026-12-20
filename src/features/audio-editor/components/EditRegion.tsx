import { useState } from 'react'
import { Modal } from '../../../components/Controls'
import type { Cut, Interval } from '../types/audio'

function seconds(value: number) {
  return Number(value.toFixed(3)).toString().replace('.', ',')
}

export function EditRegion({
  cut,
  duration,
  close,
  update,
}: {
  cut: Cut
  duration: number
  close: () => void
  update: (bounds: Interval) => void
}) {
  const [error, setError] = useState('')
  return (
    <Modal title="Sửa đoạn cắt" close={close}>
      <p className="text-muted">Nhập thời gian tính từ đầu bản ghi, từ 0 đến {seconds(duration)} giây.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          function read(field: 'start' | 'end') {
            const raw = String(data.get(field)).trim()
            if (raw === seconds(cut[field])) return cut[field]
            return /^\d+([,.]\d+)?$/.test(raw) ? Number(raw.replace(',', '.')) : NaN
          }
          const start = read('start')
          const end = read('end')
          if (!(start >= 0 && end <= duration && start < end)) {
            setError('Hãy nhập hai mốc thời gian trong bản ghi. Mốc bắt đầu phải nhỏ hơn mốc kết thúc.')
            return
          }
          if (start !== cut.start || end !== cut.end) update({ start, end })
          close()
        }}
      >
        <div className="bounds">
          {(['start', 'end'] as const).map((side) => (
            <label key={side}>
              {side === 'start' ? 'Bắt đầu' : 'Kết thúc'} (giây)
              <input name={side} inputMode="decimal" defaultValue={seconds(cut[side])} />
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button className="button outline-button grow" type="button" onClick={close}>
            Hủy
          </button>
          <button className="button primary grow" type="submit">
            Lưu thay đổi
          </button>
        </div>
      </form>
    </Modal>
  )
}
