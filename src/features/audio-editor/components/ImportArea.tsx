import { FolderOpen, FileMusic } from 'lucide-react'

// Branded side illustration for the file picker, separate from the audio canvas.
function SoundBars({ right = false }: { right?: boolean }) {
  const heights = [
    8, 14, 19, 12, 25, 16, 30, 48, 26, 20, 29, 43, 74, 54, 35, 58, 95, 64, 112, 89, 59, 37, 74, 50, 26, 42,
    31, 20, 13, 32, 52, 37, 60, 86, 120, 82, 53, 72, 100, 64, 45, 73, 52, 42, 23, 37, 29, 51, 31, 19, 27, 14,
    10, 17, 9, 6, 11, 8, 6, 4, 6, 4,
  ]
  return (
    <svg
      className={'sound-bars ' + (right ? 'right-0 -scale-x-100' : 'left-0')}
      viewBox="0 0 432 150"
      aria-hidden="true"
    >
      {heights.map((height, i) => {
        const h = right ? heights[(i + 13) % heights.length] : height
        return <rect x={i * 7} y={75 - h / 2} width="3.5" height={h} rx="1.75" key={i} />
      })}
    </svg>
  )
}

export function ImportArea({ choose }: { choose: () => void }) {
  return (
    <div className="import-area" onClick={choose}>
      <SoundBars />
      <SoundBars right />
      <div className="relative flex flex-col items-center">
        <div className="file-symbol">
          <FileMusic size={50} strokeWidth={1.7} />
        </div>
        <button
          className="button primary mt-5"
          onClick={(event) => {
            event.stopPropagation()
            choose()
          }}
        >
          <FolderOpen /> Chọn tệp âm thanh
        </button>
        <p className="drop-hint">Hoặc kéo thả tệp vào đây</p>
        <p className="file-types">MP3, WAV, M4A hoặc FLAC</p>
      </div>
    </div>
  )
}
