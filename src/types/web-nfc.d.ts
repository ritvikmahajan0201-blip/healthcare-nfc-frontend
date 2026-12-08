// Minimal Web NFC typings (Chrome on Android). https://w3c.github.io/web-nfc/
interface NDEFRecordInit {
  recordType: 'text' | 'url' | 'mime' | 'empty' | 'unknown'
  data?: string | BufferSource
  mediaType?: string
  lang?: string
}

interface NDEFMessageInit {
  records: NDEFRecordInit[]
}

interface NDEFRecord {
  readonly recordType: string
  readonly mediaType?: string
  readonly encoding?: string
  readonly data?: DataView
}

interface NDEFReadingEvent extends Event {
  readonly serialNumber: string
  readonly message: { records: NDEFRecord[] }
}

declare class NDEFReader extends EventTarget {
  constructor()
  scan(options?: { signal?: AbortSignal }): Promise<void>
  write(message: NDEFMessageInit | string, options?: { overwrite?: boolean; signal?: AbortSignal }): Promise<void>
  onreading: ((this: NDEFReader, ev: NDEFReadingEvent) => void) | null
  onreadingerror: ((this: NDEFReader, ev: Event) => void) | null
}

interface Window {
  NDEFReader?: typeof NDEFReader
}
