// src/services/vocalSeparation.ts

export type VocalSeparationStage =
  | 'idle'
  | 'uploading'
  | 'queued'
  | 'separating'
  | 'downloading'
  | 'done'
  | 'error'

export interface VocalSeparationProgress {
  stage: VocalSeparationStage
  percent: number
  message: string
}

export interface VocalSeparationResult {
  vocalsBlob: Blob
  vocalsUrl: string
  instrumentalBlob: Blob
  instrumentalUrl: string
  cleanup: () => void
}

export interface VocalSeparationOptions {
  /** Override HF Space URL via VITE_HF_DEMUCS_SPACE_URL or pass directly */
  spaceUrl?: string
  /** Optional HF token for private or higher-rate-limit Spaces */
  hfToken?: string
  /** Gradio API endpoint name (default: 'predict') */
  apiName?: string
  signal?: AbortSignal
  onProgress?: (progress: VocalSeparationProgress) => void
}

const DEFAULT_DEMUCS_SPACE_URL =
  (import.meta.env.VITE_HF_DEMUCS_SPACE_URL as string | undefined) ||
  'https://abidlabs-music-separation.hf.space'

function normalizeSpaceUrl(url: string): string {
  return url.replace(/\/+$/, '')
}

function resolveFileUrl(spaceBase: string, fileRef: unknown): string | null {
  if (typeof fileRef === 'string') {
    if (fileRef.startsWith('http://') || fileRef.startsWith('https://')) return fileRef
    return `${spaceBase}/gradio_api/file=${fileRef.replace(/^\/+/, '')}`
  }
  if (fileRef && typeof fileRef === 'object') {
    const obj = fileRef as { url?: string; path?: string }
    if (obj.url) {
      return obj.url.startsWith('http') ? obj.url : `${spaceBase}${obj.url}`
    }
    if (obj.path) {
      return `${spaceBase}/gradio_api/file=${obj.path.replace(/^\/+/, '')}`
    }
  }
  return null
}

async function fetchAudioBlob(
  url: string,
  headers: Record<string, string>,
  signal?: AbortSignal
): Promise<Blob> {
  const res = await fetch(url, { headers, signal })
  if (!res.ok) {
    throw new Error(`Separated audio download failed (HTTP ${res.status}).`)
  }
  return res.blob()
}

export async function separateVocalsAndInstrumental(
  audioFile: File | Blob,
  options: VocalSeparationOptions = {}
): Promise<VocalSeparationResult> {
  const {
    spaceUrl = DEFAULT_DEMUCS_SPACE_URL,
    hfToken = (import.meta.env.VITE_HF_TOKEN as string | undefined) || '',
    apiName = 'predict',
    signal,
    onProgress,
  } = options

  const base = normalizeSpaceUrl(spaceUrl)
  const authHeaders: Record<string, string> = hfToken
    ? { Authorization: `Bearer ${hfToken}` }
    : {}

  const report = (stage: VocalSeparationStage, percent: number, message: string) => {
    onProgress?.({ stage, percent, message })
  }

  try {
    // Step 1: Upload audio file to Hugging Face Gradio Space
    report('uploading', 12, 'Uploading audio to Demucs AI server...')
    const formData = new FormData()
    const fileName = audioFile instanceof File ? audioFile.name : 'audio.wav'
    formData.append('files', audioFile, fileName)

    const uploadRes = await fetch(`${base}/gradio_api/upload`, {
      method: 'POST',
      headers: authHeaders,
      body: formData,
      signal,
    })

    if (!uploadRes.ok) {
      throw new Error(
        `Hugging Face Space upload failed (HTTP ${uploadRes.status}). Space might be sleeping or busy.`
      )
    }

    const uploadedPaths = (await uploadRes.json()) as string[]
    const uploadedPath = uploadedPaths?.[0]
    if (!uploadedPath) {
      throw new Error('Server did not return an uploaded file path.')
    }

    // Step 2: Enqueue Demucs separation job
    report('queued', 30, 'Audio uploaded. Queuing Demucs vocal separation...')
    const callRes = await fetch(`${base}/gradio_api/call/${apiName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({
        data: [{ path: uploadedPath, orig_name: fileName, meta: { _type: 'gradio.FileData' } }],
      }),
      signal,
    })

    if (!callRes.ok) {
      throw new Error(`Demucs API call failed (HTTP ${callRes.status}).`)
    }

    const { event_id: eventId } = (await callRes.json()) as { event_id?: string }
    if (!eventId) {
      throw new Error('Demucs Space did not return an event ID.')
    }

    // Step 3: Stream Server-Sent Events (SSE) until separation completes
    report('separating', 48, 'Separating vocals & instrumental tracks with Demucs...')
    const sseRes = await fetch(`${base}/gradio_api/call/${apiName}/${eventId}`, {
      headers: authHeaders,
      signal,
    })

    if (!sseRes.ok || !sseRes.body) {
      throw new Error(`Demucs status stream failed (HTTP ${sseRes.status}).`)
    }

    const reader = sseRes.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let currentEvent = ''
    let outputData: unknown[] | null = null

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (line.startsWith('event:')) {
          currentEvent = line.slice(6).trim()
        } else if (line.startsWith('data:')) {
          const payloadStr = line.slice(5).trim()
          if (currentEvent === 'error') {
            throw new Error(`Demucs Space error: ${payloadStr || 'Separation failed.'}`)
          }
          if (currentEvent === 'heartbeat') {
            report('separating', 68, 'Demucs is still processing stems...')
          }
          if (currentEvent === 'complete') {
            try {
              const parsed = JSON.parse(payloadStr)
              if (Array.isArray(parsed)) {
                outputData = parsed
              }
            } catch {
              throw new Error('Could not parse Demucs completion response.')
            }
          }
        }
      }
    }

    if (!outputData || outputData.length < 2) {
      throw new Error(
        'Demucs Space did not return both vocal and instrumental outputs. Verify VITE_HF_DEMUCS_SPACE_URL.'
      )
    }

    const vocalsSrc = resolveFileUrl(base, outputData[0])
    const instSrc = resolveFileUrl(base, outputData[1])
    if (!vocalsSrc || !instSrc) {
      throw new Error('Invalid output audio URLs received from Demucs Space.')
    }

    // Step 4: Download both separated stems as local Blobs
    report('downloading', 85, 'Downloading separated vocal & instrumental stems...')
    const [vocalsBlob, instrumentalBlob] = await Promise.all([
      fetchAudioBlob(vocalsSrc, authHeaders, signal),
      fetchAudioBlob(instSrc, authHeaders, signal),
    ])

    const vocalsUrl = URL.createObjectURL(vocalsBlob)
    const instrumentalUrl = URL.createObjectURL(instrumentalBlob)

    report('done', 100, 'Vocal & instrumental tracks separated successfully!')

    return {
      vocalsBlob,
      vocalsUrl,
      instrumentalBlob,
      instrumentalUrl,
      cleanup: () => {
        URL.revokeObjectURL(vocalsUrl)
        URL.revokeObjectURL(instrumentalUrl)
      },
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Vocal separation failed.'
    report('error', 0, message)
    throw err
  }
}