import { AudioError } from './audio-error'
import type { Job, Reply } from '../types/audio'

export class AudioEngine {
  private worker?: Worker

  stop() {
    this.worker?.terminate()
    this.worker = undefined
  }

  process(job: Job, signal: AbortSignal) {
    const worker = (this.worker ??= new Worker(new URL('./audio.worker.ts', import.meta.url), {
      type: 'module',
    }))
    return new Promise<Exclude<Reply, { error: string }>>((resolve, reject) => {
      const clean = () => {
        worker.onmessage = worker.onerror = null
        signal.removeEventListener('abort', abort)
      }
      const abort = () => {
        clean()
        this.stop()
        reject(signal.reason)
      }
      signal.addEventListener('abort', abort, { once: true })
      worker.onerror = () => {
        clean()
        this.stop()
        reject(new AudioError('Quá trình xử lý bị gián đoạn. Hãy thử tệp nhỏ hơn hoặc tải lại trang.'))
      }
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        clean()
        if ('error' in data) {
          this.stop()
          reject(new AudioError(data.error))
        } else resolve(data)
      }
      worker.postMessage(job)
    })
  }
}
