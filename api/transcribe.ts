// api/transcribe.ts
// Vercel Serverless Function — Multi-Key Groq Whisper Auto-Rotation & Failover

export const config = {
  api: {
    bodyParser: false,
  },
}

interface NodeLikeRequest extends AsyncIterable<Uint8Array | string> {
  method?: string
  url?: string
  headers: Record<string, string | string[] | undefined>
  body?: unknown
}

interface NodeLikeResponse {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body?: string): void
}

// Warm-instance rotation state (persists across requests on the same Vercel instance)
let roundRobinCursor = 0
const keyCooldownUntil = new Map<string, number>()

function sendJson(
  res: NodeLikeResponse,
  status: number,
  payload: Record<string, unknown>,
  extraHeaders?: Record<string, string>
) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v)
    }
  }
  res.end(JSON.stringify(payload))
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name.toLowerCase()] ?? headers[name]
  if (Array.isArray(val)) return (val[0] || '').trim()
  return (val || '').trim()
}

/**
 * Collects all shared Groq keys from Vercel Environment Variables:
 * - GROQ_API_KEYS="gsk_key1,gsk_key2,gsk_key3" (comma or newline separated)
 * - GROQ_API_KEY
 * - GROQ_API_KEY_1 ... GROQ_API_KEY_10
 */
function loadSharedGroqKeys(): string[] {
  const rawList: string[] = []
  const env = process.env

  if (env.GROQ_API_KEYS) {
    rawList.push(...env.GROQ_API_KEYS.split(/[\s,;]+/))
  }
  if (env.GROQ_API_KEY) {
    rawList.push(env.GROQ_API_KEY)
  }
  for (let i = 1; i <= 10; i++) {
    const numbered = env[`GROQ_API_KEY_${i}`]
    if (numbered) rawList.push(numbered)
  }

  const seen = new Set<string>()
  const unique: string[] = []
  for (const item of rawList) {
    const clean = item.trim()
    if (!clean || seen.has(clean)) continue
    seen.add(clean)
    unique.push(clean)
  }
  return unique
}

async function readRawAudioBytes(req: NodeLikeRequest): Promise<Uint8Array> {
  if (req.body instanceof Uint8Array) {
    return req.body
  }
  const chunks: Uint8Array[] = []
  let totalLength = 0

  for await (const chunk of req) {
    const bytes =
      typeof chunk === 'string'
        ? new TextEncoder().encode(chunk)
        : chunk instanceof Uint8Array
          ? chunk
          : new Uint8Array(chunk)
    chunks.push(bytes)
    totalLength += bytes.byteLength
  }

  const merged = new Uint8Array(totalLength)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.byteLength
  }
  return merged
}

async function callGroqWhisper(params: {
  apiKey: string
  audioBytes: Uint8Array
  language: string
  mode: string
  task: string
  model: string
}): Promise<Response> {
  const { apiKey, audioBytes, language, mode, task, model } = params
  const isTranslate = task === 'translate'
  const endpoint = isTranslate
    ? 'https://api.groq.com/openai/v1/audio/translations'
    : 'https://api.groq.com/openai/v1/audio/transcriptions'

  // Groq whisper-large-v3-turbo does not support /audio/translations; auto-use whisper-large-v3
  const safeModel = isTranslate ? 'whisper-large-v3' : model || 'whisper-large-v3-turbo'

  const form = new FormData()
  const audioCopy = new Uint8Array(audioBytes.byteLength)
  audioCopy.set(audioBytes)
  const wavBlob = new Blob([audioCopy.buffer], { type: 'audio/wav' })

  form.append('file', wavBlob, 'audio.wav')
  form.append('model', safeModel)
  form.append('response_format', 'verbose_json')
  form.append('temperature', '0')

  if (!isTranslate) {
    form.append('timestamp_granularities[]', 'word')
    form.append('timestamp_granularities[]', 'segment')
    if (language === 'hi' || language === 'gu' || language === 'en') {
      form.append('language', language)
    }
  }

  if (mode === 'song') {
    form.append('prompt', 'Song lyrics and clear vocal lines.')
  }

  return fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  })
}

export default async function handler(req: NodeLikeRequest, res: NodeLikeResponse) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-user-groq-key')

  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' })
    return
  }

  const parsedUrl = new URL(req.url || '/api/transcribe', 'http://localhost')
  const language = parsedUrl.searchParams.get('language') || 'auto'
  const mode = parsedUrl.searchParams.get('mode') || 'speech'
  const task = parsedUrl.searchParams.get('task') || 'transcribe'
  const model = parsedUrl.searchParams.get('model') || 'whisper-large-v3-turbo'

  const audioBytes = await readRawAudioBytes(req)
  if (!audioBytes.byteLength) {
    sendJson(res, 400, { error: 'Empty audio payload received.' })
    return
  }

  // 1. User BYOK key takes priority (does not touch shared rotation pool)
  const userKey = getHeader(req.headers, 'x-user-groq-key')
  if (userKey) {
    try {
      const upstream = await callGroqWhisper({
        apiKey: userKey,
        audioBytes,
        language,
        mode,
        task,
        model,
      })
      const text = await upstream.text()
      const retryAfter = upstream.headers.get('retry-after')
      res.statusCode = upstream.status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      if (retryAfter) res.setHeader('Retry-After', retryAfter)
      res.end(text)
      return
    } catch (err) {
      sendJson(res, 502, {
        error: err instanceof Error ? err.message : 'Failed to reach Groq API.',
      })
      return
    }
  }

  // 2. Shared Multi-Key Rotation Pool
  const sharedKeys = loadSharedGroqKeys()
  if (sharedKeys.length === 0) {
    sendJson(res, 500, {
      error:
        'Server Groq API keys not configured. Add GROQ_API_KEYS in Vercel Environment Variables.',
    })
    return
  }

  const now = Date.now()
  const total = sharedKeys.length
  const startIdx = roundRobinCursor % total
  roundRobinCursor = (roundRobinCursor + 1) % total

  // Build round-robin ordered list: healthy keys first, cooled-down keys skipped unless needed
  const healthyKeys: string[] = []
  let earliestRecoveryMs = Infinity

  for (let i = 0; i < total; i++) {
    const key = sharedKeys[(startIdx + i) % total]
    const until = keyCooldownUntil.get(key) || 0
    if (until <= now) {
      healthyKeys.push(key)
    } else if (until < earliestRecoveryMs) {
      earliestRecoveryMs = until
    }
  }

  if (healthyKeys.length === 0) {
    const waitSec = Math.max(5, Math.ceil((earliestRecoveryMs - now) / 1000))
    sendJson(
      res,
      429,
      {
        error: `All ${total} shared Cloud AI keys are temporarily busy. Retry in ~${waitSec}s or add your own free Groq API key.`,
      },
      { 'Retry-After': String(waitSec) }
    )
    return
  }

  let lastStatus = 502
  let lastBody = JSON.stringify({ error: 'All shared Groq keys failed.' })
  let minRetryAfterSec = 60

  for (const key of healthyKeys) {
    try {
      const upstream = await callGroqWhisper({
        apiKey: key,
        audioBytes,
        language,
        mode,
        task,
        model,
      })

      const bodyText = await upstream.text()

      if (upstream.ok) {
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.setHeader('X-Groq-Pool-Size', String(total))
        res.end(bodyText)
        return
      }

      lastStatus = upstream.status
      lastBody = bodyText

      // Rotate immediately to next key on Rate Limit (429), Invalid Key (401/403), or Server Error (5xx)
      if (upstream.status === 429) {
        const retryHeader = upstream.headers.get('retry-after')
        const parsedRetry = retryHeader ? parseInt(retryHeader, 10) : NaN
        const cooldownSec = Number.isFinite(parsedRetry) && parsedRetry > 0 ? parsedRetry : 60
        minRetryAfterSec = Math.min(minRetryAfterSec, cooldownSec)
        keyCooldownUntil.set(key, Date.now() + cooldownSec * 1000)
        continue
      }

      if (upstream.status === 401 || upstream.status === 403) {
        keyCooldownUntil.set(key, Date.now() + 10 * 60 * 1000)
        continue
      }

      if (upstream.status >= 500) {
        keyCooldownUntil.set(key, Date.now() + 20 * 1000)
        continue
      }

      // 400 Bad Request etc. — return directly (retrying another key won't fix a bad request)
      res.statusCode = upstream.status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(bodyText)
      return
    } catch (err) {
      lastStatus = 502
      lastBody = JSON.stringify({
        error: err instanceof Error ? err.message : 'Network error calling Groq API.',
      })
      keyCooldownUntil.set(key, Date.now() + 15 * 1000)
    }
  }

  // Every healthy key failed (e.g. all hit 429) -> triggers BYOK popup cleanly on frontend
  res.statusCode = lastStatus
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (lastStatus === 429) {
    res.setHeader('Retry-After', String(minRetryAfterSec))
  }
  res.end(lastBody)
}