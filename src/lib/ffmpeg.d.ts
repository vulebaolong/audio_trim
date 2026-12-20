// Only the single-threaded FFmpeg.wasm core APIs used by our worker.
declare module '@ffmpeg/core' {
  interface FileSystem {
    filesystems: { WORKERFS: unknown }
    mkdir(path: string): void
    mount(fs: unknown, options: { blobs: { name: string; data: Blob }[] }, path: string): void
    unmount(path: string): void
    unlink(path: string): void
    readFile(path: string): Uint8Array<ArrayBuffer>
    mkdev(path: string, device: number): void
    registerDevice(
      device: number,
      handlers: {
        open(stream: { seekable: boolean }): void
        write(stream: unknown, buffer: Uint8Array, offset: number, length: number): number
      },
    ): void
  }

  export interface Core {
    FS: FileSystem
    exec(...args: string[]): number
    reset(): void
    setLogger(fn: (data: { message: string }) => void): void
  }

  export default function createCore(options: { mainScriptUrlOrBlob: string }): Promise<Core>
}
