// src/utils/safeWorkerCall.ts
export interface SafeWorkerCallOptions {
  timeoutMs?: number
  onProgress?: (data: any) => void
  transfer?: Transferable[]
}

const PROGRESS_STATUSES = new Set(['loading', 'transcribing', 'aligning', 'progress'])

export function safeWorkerCall<T = any>(
  worker: Worker,
  message: any,
  options: SafeWorkerCallOptions = {}
): Promise<T> {
  const { timeoutMs = 120000, onProgress, transfer } = options

  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> = setTimeout(onTimeout, timeoutMs)

    function onTimeout() {
      cleanup()
      reject(
        new Error(
          `Worker timeout: ${Math.round(timeoutMs / 1000)}s ma response na aavyo. ` +
            `Shakya karan: file bahu moti chhe, ke device RAM khatam thai gai.`
        )
      )
    }

    function resetTimer() {
      clearTimeout(timer)
      timer = setTimeout(onTimeout, timeoutMs)
    }

    function cleanup() {
      clearTimeout(timer)
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      worker.removeEventListener('messageerror', onMessageError)
    }

    function onMessage(e: MessageEvent) {
      const data = e.data

      if (data?.type === 'progress' || PROGRESS_STATUSES.has(data?.status)) {
        resetTimer()
        onProgress?.(data)
        return
      }

      cleanup()

      if (data?.type === 'error' || data?.status === 'error') {
        reject(new Error(data?.error || data?.message || 'Worker andar unknown error aavi.'))
      } else {
        resolve(data as T)
      }
    }

    function onError(e: ErrorEvent) {
      cleanup()
      reject(new Error(`Worker crash thayu: ${e.message || 'Low device RAM or worker error.'}`))
    }

    function onMessageError() {
      cleanup()
      reject(new Error('Worker response decode na thai sakyu (messageerror).'))
    }

    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    worker.addEventListener('messageerror', onMessageError)

    if (transfer && transfer.length > 0) {
      worker.postMessage(message, transfer)
    } else {
      worker.postMessage(message)
    }
  })
}