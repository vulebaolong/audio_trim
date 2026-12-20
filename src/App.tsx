import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CircleHelp, Download, Moon, Sun, Redo2, Undo2, X } from 'lucide-react'
import { IconButton, Modal } from './components/Controls'
import { Detection } from './features/audio-editor/components/Detection'
import { Player, type Playback } from './features/audio-editor/components/Player'
import { RegionList } from './features/audio-editor/components/RegionList'
import { useEditor } from './features/audio-editor/hooks/useEditor'
import { durationLabel } from './features/audio-editor/utils/regions'

const shortcuts = [
  ['Phát hoặc tạm dừng', 'Phím cách'],
  ['Tua 5 giây', '← / →'],
  ['Hoàn tác', 'Ctrl / ⌘ Z'],
  ['Làm lại', 'Ctrl / ⌘ Shift Z'],
  ['Xóa dấu cắt đang chọn', 'Delete'],
  ['Bỏ chọn đoạn', 'Esc'],
]

const steps = [
  ['Chọn bản ghi', 'AudioTrim tự tìm các khoảng lặng trong bản ghi của bạn.'],
  ['Nghe thử', 'Chọn “Bản đã cắt” rồi bấm “Phát” để nghe lại.'],
  ['Tải về máy', 'Lưu tệp MP3 hoặc WAV mới và giữ nguyên bản gốc.'],
]

function Instructions() {
  return (
    <ol className="steps" aria-label="Ba bước cắt khoảng lặng">
      {steps.map(([title, description], i) => (
        <li key={title}>
          <span aria-hidden="true">{i + 1}</span>
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function App() {
  const editor = useEditor()
  const input = useRef<HTMLInputElement>(null)
  const player = useRef<Playback>(null)
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light')
  function toggleTheme() {
    const theme = light ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (bar) bar.content = getComputedStyle(document.documentElement).getPropertyValue('--color-page').trim()
    setLight(!light)
    try {
      localStorage.setItem('audiotrim-theme', theme)
    } catch {
      // The active theme still works when storage is unavailable.
    }
  }

  const [help, setHelp] = useState(false)
  const [format, setFormat] = useState<'mp3' | 'wav'>('mp3')
  const { track, busy, error, selected, preview, exportOpen, setExportOpen, editedDuration } =
    editor
  const choose = () => input.current?.click()
  const seek = useCallback((time: number) => player.current?.seek(time), [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (busy || document.querySelector('dialog[open]') || e.target instanceof HTMLInputElement) return
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault()
          editor.step(!e.shiftKey)
        }
      } else if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLButtonElement) &&
        !(e.target instanceof HTMLElement && e.target.closest('summary'))
      ) {
        e.preventDefault()
        if (!e.repeat) player.current?.play()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        player.current?.skip(e.key === 'ArrowLeft' ? -5 : 5)
      } else if (e.key === 'Escape') {
        editor.select(undefined)
      } else if (selected && !preview && (e.key === 'Delete' || e.key === 'Backspace')) {
        editor.remove(selected.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editor, selected, preview, busy])

  return (
    <>
      <header className="top-bar">
        <div className="shell flex h-full items-center justify-between">
          <div className="brand">
            <img width="40" height="40" src="/favicon.svg" alt="" />
            AudioTrim
          </div>
          <div className="header-actions flex items-center gap-3">
            <IconButton
              label={light ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'}
              onClick={toggleTheme}
            >
              {light ? <Moon /> : <Sun />}
            </IconButton>
            <button className="button outline-button" onClick={() => setHelp(true)}>
              <CircleHelp />
              Hướng dẫn
            </button>
          </div>
        </div>
      </header>
      <main className={track ? 'shell editor' : 'shell welcome'}>
        {track ? (
          <div className="toolbar">
            <h1>Cắt khoảng lặng</h1>
            <div className="edit-actions">
              <button
                className="button outline-button"
                disabled={!!busy || !editor.canUndo}
                onClick={() => editor.step(true)}
              >
                <Undo2 /> Hoàn tác
              </button>
              <button
                className="button outline-button"
                disabled={!!busy || !editor.canRedo}
                onClick={() => editor.step(false)}
              >
                <Redo2 /> Làm lại
              </button>
              <button
                className="button primary download"
                onClick={() => setExportOpen(true)}
                disabled={!!busy || !editedDuration}
              >
                <Download /> Tải về máy
              </button>
            </div>
          </div>
        ) : (
          <div className="intro">
            <h1>Cắt khoảng lặng tự động</h1>
            <p>Rút ngắn bản ghi bằng cách bỏ những đoạn không có tiếng.</p>
          </div>
        )}
        <input
          hidden
          type="file"
          ref={input}
          accept=".mp3,.wav,.m4a,.flac"
          disabled={!!busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) editor.open(file)
            e.target.value = ''
          }}
        />
        {track && !editedDuration && (
          <p className="error" role="alert">
            Bạn đang cắt toàn bộ bản ghi. Hãy bỏ chọn ít nhất một đoạn để giữ lại âm thanh.
          </p>
        )}
        {error && (
          <div role="alert" className="error">
            <AlertCircle />
            <span className="grow">{error}</span>
            <IconButton label="Đóng thông báo" onClick={() => editor.setError('')}>
              <X />
            </IconButton>
          </div>
        )}
        <Player ref={player} editor={editor} choose={choose} />
        {track ? (
          <div inert={!!busy} className="lower-panels">
            <Detection editor={editor} />
            <RegionList editor={editor} seek={seek} />
          </div>
        ) : (
          <Instructions />
        )}
      </main>
      {help && (
        <Modal title="Cách dùng AudioTrim" close={() => setHelp(false)}>
          <Instructions />
          <p className="my-4">
            Ở <strong>Bản gốc</strong>, kéo trên sóng âm để chọn thêm đoạn cần cắt. Các vùng màu đỏ sẽ bị
            cắt. Bỏ dấu chọn để giữ lại đoạn bạn muốn nghe.
          </p>
          <p>
            Bấm <strong>Sửa</strong> để thay đổi thời điểm bắt đầu và kết thúc. Nếu thao tác nhầm, bấm{' '}
            <strong>Hoàn tác</strong>.
          </p>
          <details className="mt-4">
            <summary>Phím tắt trên máy tính</summary>
            {shortcuts.map(([action, key]) => (
              <div key={key} className="flex items-center justify-between gap-2 py-2">
                {action}
                <kbd>{key}</kbd>
              </div>
            ))}
          </details>
          <button className="button primary w-full mt-5" onClick={() => setHelp(false)}>
            Đã hiểu
          </button>
        </Modal>
      )}
      {exportOpen && track && (
        <Modal title="Tải bản ghi về máy" close={() => setExportOpen(false)}>
          <p className="wrap-anywhere font-semibold">{track.file.name}</p>
          <p className="mt-2 text-muted">
            Bản mới dài {durationLabel(editedDuration)}. Tệp gốc vẫn được giữ nguyên.
          </p>
          <div className="my-5 grid gap-3" role="group" aria-label="Định dạng tệp">
            {(['mp3', 'wav'] as const).map((option) => (
              <button
                key={option}
                aria-pressed={option === format}
                className="format"
                onClick={() => setFormat(option)}
              >
                <strong>{option.toUpperCase()}</strong>
                <span>
                  {option === 'mp3' ? 'Tệp nhỏ, dễ gửi cho người khác' : 'Âm thanh không nén, tệp lớn hơn'}
                </span>
              </button>
            ))}
          </div>
          <button className="button primary w-full" onClick={() => editor.save(format)}>
            <Download />
            Tải tệp {format.toUpperCase()}
          </button>
        </Modal>
      )}
    </>
  )
}
