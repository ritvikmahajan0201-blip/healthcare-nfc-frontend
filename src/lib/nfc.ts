// Web NFC helpers. Supported in Chrome on Android over HTTPS (or localhost); elsewhere callers fall back
// to the virtual card, QR code, or manual entry.

export const NFC_CARD_RE = /^NFC-[A-Z0-9][A-Z0-9-]{6,22}[A-Z0-9]$/

export const isWebNfcSupported = (): boolean => typeof window !== 'undefined' && 'NDEFReader' in window

/** Write the card ID to a physical tag/wristband as a plain text record */
export async function writeCardToTag(cardId: string, signal?: AbortSignal): Promise<void> {
  if (!window.NDEFReader) throw new Error('NFC is not supported on this device')
  const writer = new window.NDEFReader()
  await writer.write({ records: [{ recordType: 'text', data: cardId, lang: 'en' }] }, { overwrite: true, signal })
}

/** Wait for one tag tap and return the first valid card ID found on it */
export function readCardFromTag(signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!window.NDEFReader) {
      reject(new Error('NFC is not supported on this device'))
      return
    }
    const reader = new window.NDEFReader()
    reader.onreading = (event) => {
      for (const record of event.message.records) {
        if (record.recordType !== 'text' || !record.data) continue
        const text = new TextDecoder(record.encoding || 'utf-8').decode(record.data).trim().toUpperCase()
        if (NFC_CARD_RE.test(text)) {
          resolve(text)
          return
        }
      }
      reject(new Error('This tag does not hold a HealthNFC card ID'))
    }
    reader.onreadingerror = () => reject(new Error('Could not read the tag. Hold it still and try again.'))
    reader.scan({ signal }).catch(reject)
    signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')))
  })
}
