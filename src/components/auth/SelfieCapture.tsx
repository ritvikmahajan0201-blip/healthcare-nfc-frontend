import { useEffect, useRef, useState } from 'react'
import { Camera, RotateCcw, Upload } from 'lucide-react'
import { Button } from '../ui/Button'

interface SelfieCaptureProps {
  value: File | null
  onChange: (file: File | null) => void
  error?: string
}

/** Live camera capture (front camera) with a file-upload fallback. Output is a JPEG File. */
export function SelfieCapture({ value, onChange, error }: SelfieCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  useEffect(() => {
    if (!value) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(value)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [value])

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  useEffect(() => stop, [])

  const start = async () => {
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 } }, audio: false })
      streamRef.current = stream
      setCameraOn(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => undefined)
        }
      })
    } catch {
      setCameraError('Camera not available. Allow camera access, or upload a photo instead.')
    }
  }

  const capture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (blob) onChange(new File([blob], 'selfie.jpg', { type: 'image/jpeg' }))
      stop()
    }, 'image/jpeg', 0.92)
  }

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] max-w-sm mx-auto rounded-xl bg-gray-100 overflow-hidden flex items-center justify-center">
        {cameraOn ? (
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover -scale-x-100" aria-label="Camera preview" />
        ) : preview ? (
          <img src={preview} alt="Your selfie" className="w-full h-full object-cover" />
        ) : (
          <div className="text-center text-gray-500 p-6">
            <Camera className="mx-auto w-10 h-10 mb-2" />
            <p className="text-sm">Face the camera in good light. Remove glasses and hats.</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {cameraOn ? (
          <>
            <Button type="button" onClick={capture} leftIcon={<Camera className="w-4 h-4" />}>Take photo</Button>
            <Button type="button" variant="secondary" onClick={stop}>Cancel</Button>
          </>
        ) : (
          <>
            <Button type="button" onClick={start} leftIcon={value ? <RotateCcw className="w-4 h-4" /> : <Camera className="w-4 h-4" />}>
              {value ? 'Retake' : 'Open camera'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} leftIcon={<Upload className="w-4 h-4" />}>
              Upload photo
            </Button>
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png"
          capture="user"
          className="sr-only"
          aria-label="Upload selfie"
          onChange={(e) => {
            const f = e.target.files?.[0]
            // Same limits the server applies, so a bad photo is caught here and not at the final step
            if (f && !/^image\/(jpeg|png)$/.test(f.type)) setUploadError('Use a JPEG or PNG photo')
            else if (f && f.size < 10 * 1024) setUploadError('This photo is too small to verify. Use a clearer, larger photo.')
            else if (f && f.size > 10 * 1024 * 1024) setUploadError('Photo is larger than 10 MB')
            else if (f) { setUploadError(null); onChange(f) }
            e.target.value = ''
          }}
        />
      </div>
      {(uploadError || cameraError || error) && <p className="text-sm text-red-600 text-center">{uploadError || cameraError || error}</p>}
    </div>
  )
}
