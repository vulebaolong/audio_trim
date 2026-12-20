import { memo, useMemo, useState } from 'react'
import { CheckSquare, Pencil, Scissors, Square, Trash2 } from 'lucide-react'
import { IconButton } from '../../../components/Controls'
import type { Editor } from '../hooks/useEditor'
import type { Cut } from '../types/audio'
import { cutName, timeLabel } from '../utils/regions'
import { EditRegion } from './EditRegion'

type RowProps = Pick<Editor, 'select' | 'remove' | 'update'> & {
  cut: Cut
  number: number
  selected: boolean
  seek: (time: number) => void
  edit: (cut: Cut) => void
}

const RegionRow = memo(function RegionRow({
  cut, number, selected, select, seek, edit, update, remove,
}: RowProps) {
  return (
    <div className={'region-row' + (selected ? ' selected' : '')}>
      <label className="check">
        <input
          type="checkbox"
          aria-label={'Cắt đoạn ' + number}
          checked={cut.enabled}
          onChange={(e) => update(cut.id, { enabled: e.target.checked })}
        />
      </label>
      <button
        className="region-name"
        aria-pressed={selected}
        title="Chuyển đến đầu đoạn"
        onClick={() => {
          select(cut.id)
          seek(cut.start)
        }}
      >
        <strong>{cutName(cut, number)}</strong>
        <span>
          {timeLabel(cut.start, 2)} – {timeLabel(cut.end, 2)}
        </span>
      </button>
      <button
        className="button outline-button"
        aria-label={'Sửa đoạn ' + number}
        onClick={() => {
          select(cut.id)
          edit(cut)
        }}
      >
        <Pencil /> Sửa
      </button>
      <IconButton label={'Xóa dấu cắt đoạn ' + number} onClick={() => remove(cut.id)}>
        <Trash2 />
      </IconButton>
    </div>
  )
})

type ListProps = { editor: Editor; seek: (time: number) => void }

export function RegionList({ editor, seek }: ListProps) {
  const { cuts, selected, preview, select, remove, update } = editor
  const [editing, setEditing] = useState<Cut>()
  const all = cuts.every((c) => c.enabled)
  const rows = useMemo(() => cuts.map((cut, i) => (
    <RegionRow
      key={cut.id}
      cut={cut}
      number={i + 1}
      selected={selected?.id === cut.id}
      select={select}
      seek={seek}
      edit={setEditing}
      update={update}
      remove={remove}
    />
  )), [cuts, selected, select, seek, update, remove])

  return (
    <section className="panel regions">
      <div className="section-head">
        <h2>
          <Scissors /> Danh sách đoạn cắt <span className="count">{cuts.length}</span>
        </h2>
        {preview ? (
          <button className="button outline-button" onClick={() => editor.setPreview(false)}>
            Về bản gốc
          </button>
        ) : cuts.length > 0 && (
          <p>Chỉ các đoạn có dấu chọn mới bị cắt.</p>
        )}
      </div>
      {!cuts.length ? (
        <div className="empty-list">
          <h3>Chưa có đoạn nào để cắt</h3>
          <p>Kéo trên sóng âm của bản gốc để chọn đoạn cần cắt hoặc bấm “Tìm khoảng lặng”.</p>
        </div>
      ) : (
        <>
          <div className="region-caption">
            {preview ? (
              <p>Bạn đang nghe thử bản đã cắt. Chọn “Về bản gốc” để chỉnh sửa.</p>
            ) : (
              <>
                <button className="text-button" onClick={() => editor.toggleAll(!all)}>
                  {all ? <Square /> : <CheckSquare />}
                  {all ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </button>
                <button className="text-button clear-cuts" onClick={editor.removeAll}>
                  <Trash2 /> Xóa tất cả
                </button>
              </>
            )}
          </div>
          <div className="region-list" inert={preview}>
            {rows}
          </div>
        </>
      )}
      {editing && (
        <EditRegion
          cut={editing}
          duration={editor.duration}
          close={() => setEditing(undefined)}
          update={(bounds) => update(editing.id, bounds)}
        />
      )}
    </section>
  )
}
