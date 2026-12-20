import createCore, { type Core } from '@ffmpeg/core'
import wasmURL from '@ffmpeg/core/wasm?url'
import type { Job, Reply } from '../types/audio'
import { detectIntervals } from '../utils/regions'
import { AudioError } from './audio-error'
import { WavStream } from './wav-stream'

let stream: WavStream | undefined

async function initialize() {
  const core = await createCore({
    mainScriptUrlOrBlob:
      '#' +
      btoa(
        JSON.stringify({
          wasmURL: new URL(wasmURL, self.location.href).href,
        }),
      ),
  })
  const fs = core.FS
  fs.mkdir('/input')
  // A non-seekable Emscripten device drains PCM as FFmpeg decodes it.
  fs.registerDevice(80 << 8, {
    open(file) {
      file.seekable = false
    },
    write(_file, data, offset, length) {
      stream?.write(data.subarray(offset, offset + length))
      return length
    },
  })
  fs.mkdev('/audio.wav', 80 << 8)
  return core
}

const engine = initialize()

function run(core: Core, job: Job): Reply {
  const fs = core.FS
  fs.mount(fs.filesystems.WORKERFS, { blobs: [{ name: 'source', data: job.input }] }, '/input')
  const args = [
    '-hide_banner',
    '-nostats',
    '-xerror',
    '-protocol_whitelist',
    'file',
    '-i',
    '/input/source',
    '-map',
    '0:a:0',
    '-map_metadata',
    '-1',
  ]
  try {
    if (job.kind === 'mp3') {
      if (job.channels > 2) args.push('-ac', '2')
      if (core.exec(...args, '-c:a', 'libmp3lame', '-q:a', '2', '/edited.mp3') !== 0) {
        throw new AudioError('Không tạo được tệp MP3. Hãy chọn WAV hoặc thử bản ghi ngắn hơn.')
      }
      const mp3 = new Blob([fs.readFile('/edited.mp3')], { type: 'audio/mpeg' })
      fs.unlink('/edited.mp3')
      return { mp3 }
    }

    const detector = detectIntervals()
    core.setLogger(({ message }) => detector.read(message))
    const { threshold, minimum } = job.settings
    args.push('-af', `silencedetect=noise=${threshold}dB:d=${minimum}`)
    if (job.kind === 'import') {
      stream = new WavStream()
      args.push('-c:a', 'pcm_s16le', '-f', 'wav', '/audio.wav')
    } else {
      args.push('-f', 'null', '-')
    }
    if (core.exec(...args) !== 0) {
      throw new AudioError(
        'Không đọc được bản ghi. Tệp có thể bị hỏng. Hãy chọn tệp MP3, WAV, M4A hoặc FLAC khác.',
      )
    }
    const recording = stream?.finish()
    const duration = job.kind === 'detect' ? job.duration : recording!.duration
    return { recording, silence: detector.finish(duration) }
  } finally {
    stream = undefined
    core.setLogger(() => {})
    core.reset()
    fs.unmount('/input')
  }
}

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  let loaded = false
  try {
    const core = await engine
    loaded = true
    const result = run(core, data)
    const transfer = 'recording' in result && result.recording ? [result.recording.peaks.buffer] : []
    self.postMessage(result, { transfer })
  } catch (error) {
    const reason = !loaded
      ? 'Không tải được công cụ xử lý âm thanh. Hãy kiểm tra kết nối mạng rồi thử lại.'
      : error instanceof RangeError || /memory|aborted/i.test(String(error))
        ? 'Máy không đủ bộ nhớ. Hãy đóng các trang khác hoặc chọn bản ghi ngắn hơn.'
        : error instanceof AudioError
          ? error.message
          : 'Không xử lý được âm thanh. Hãy thử một tệp khác.'
    self.postMessage({ error: reason })
  }
}
