import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function groqDevApiPlugin(groqApiKey: string): Plugin {
  return {
    name: 'signature-studio-groq-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/transcribe', async (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-user-groq-key')
        res.setHeader('Access-Control-Expose-Headers', 'retry-after')

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Method not allowed.' }))
          return
        }

        const rawUserKey = req.headers['x-user-groq-key']
        const userKey = typeof rawUserKey === 'string' ? rawUserKey.trim() : ''
        const activeKey = userKey || groqApiKey

        if (!activeKey) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              error: 'GROQ_API_KEY not found in .env.local. Add it or paste your own free key in Studio.',
            })
          )
          return
        }

        try {
          const chunks: Uint8Array[] = []
          let total = 0
          for await (const chunk of req) {
            const u8 = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk)
            total += u8.byteLength
            chunks.push(u8)
          }
          const merged = new Uint8Array(total)
          let offset = 0
          for (const c of chunks) {
            merged.set(c, offset)
            offset += c.byteLength
          }

          const url = new URL(req.url || '/', 'http://localhost')
          const language = url.searchParams.get('language') || 'hi'
          const task = url.searchParams.get('task') || 'transcribe'
          const requestedModel = url.searchParams.get('model') || 'whisper-large-v3-turbo'

          const isTranslate = task === 'translate'
          const groqModel = isTranslate
            ? 'whisper-large-v3'
            : requestedModel === 'whisper-large-v3'
              ? 'whisper-large-v3'
              : 'whisper-large-v3-turbo'

          const groqEndpoint = isTranslate
            ? 'https://api.groq.com/openai/v1/audio/translations'
            : 'https://api.groq.com/openai/v1/audio/transcriptions'

          const form = new FormData()
          form.append('file', new Blob([merged], { type: 'audio/wav' }), 'audio.wav')
          form.append('model', groqModel)
          form.append('response_format', 'verbose_json')
          form.append('temperature', '0')

          if (!isTranslate) {
            form.append('timestamp_granularities[]', 'word')
            form.append('timestamp_granularities[]', 'segment')
            if (language && language !== 'auto') {
              form.append('language', language)
            }
          }

          const groqRes = await fetch(groqEndpoint, {
            method: 'POST',
            headers: { Authorization: `Bearer ${activeKey}` },
            body: form,
          })

          const retryAfter = groqRes.headers.get('retry-after')
          if (retryAfter) {
            res.setHeader('retry-after', retryAfter)
          }

          const rawText = await groqRes.text()
          res.statusCode = groqRes.status
          res.setHeader('Content-Type', 'application/json')
          res.end(rawText)
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Groq dev proxy failed.',
            })
          )
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss(), groqDevApiPlugin(env.GROQ_API_KEY || '')],
    optimizeDeps: {
      exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util', '@huggingface/transformers'],
    },
    server: {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'credentialless',
      },
    },
  }
})