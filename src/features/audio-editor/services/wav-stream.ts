import { AudioError } from './audio-error.ts'
import { peakHeight } from '../utils/levels.ts'
import type { Recording } from '../types/audio.ts'
import { withHeader } from '../utils/wav.ts'

// Buffer one small batch at a time. Blobs can be disk-backed by the browser,
// unlike a full PCM file kept in WASM memory or an AudioBuffer.
export class WavStream {
  private batch = new Uint8Array(2 ** 20)
  private used = 0
  private chunks: Blob[] = []
  private bytes = 0
  private header?: ArrayBuffer
  private rate = 0
  private channels = 0
  private peaks: number[] = []
  private peak = 0
  private remaining = 0
  private block = 0

  write(data: Uint8Array) {
    if (this.bytes + data.length > 2 ** 31 - 1) {
      throw new AudioError('Bản ghi sau khi giải mã vượt quá 2 GB. Hãy chọn bản ghi ngắn hơn.')
    }
    this.bytes += data.length
    while (data.length) {
      const count = Math.min(this.batch.length - this.used, data.length)
      this.batch.set(data.subarray(0, count), this.used)
      this.used += count
      data = data.subarray(count)
      if (this.used === this.batch.length) this.flush()
    }
  }

  private flush() {
    if (!this.used) return
    const view = new DataView(this.batch.buffer, 0, this.used)
    let offset = 0
    if (!this.header) {
      offset = 12
      while (view.getUint32(offset) !== 0x64617461) {
        // data
        if (view.getUint32(offset) === 0x666d7420) {
          // fmt
          this.channels = view.getUint16(offset + 10, true)
          this.rate = view.getUint32(offset + 12, true)
        }
        const size = view.getUint32(offset + 4, true)
        offset += 8 + size + (size % 2)
      }
      offset += 8
      this.header = this.batch.buffer.slice(0, offset)
      this.block = this.remaining = Math.max(1, Math.round(this.rate / 200)) * this.channels
    }
    this.chunks.push(new Blob([this.batch.subarray(offset, this.used)]))
    for (let i = offset; i < this.used; i += 2) {
      this.peak = Math.max(this.peak, Math.abs(view.getInt16(i, true)))
      if (--this.remaining === 0) {
        this.peaks.push(peakHeight(this.peak))
        this.peak = 0
        this.remaining = this.block
      }
    }
    this.used = 0
  }

  finish(): Recording {
    this.flush()
    if (!this.header || !this.rate || !this.channels || this.bytes <= this.header.byteLength) {
      throw new AudioError('Không có dữ liệu âm thanh trong tệp này. Hãy chọn một bản ghi khác.')
    }
    if (this.remaining < this.block) this.peaks.push(peakHeight(this.peak))
    return {
      header: this.header,
      sampleRate: this.rate,
      channels: this.channels,
      audio: withHeader(this.header, this.chunks),
      peaks: Float32Array.from(this.peaks),
      duration: (this.bytes - this.header.byteLength) / (2 * this.channels * this.rate),
    }
  }
}
