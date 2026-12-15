// src/engines/backgroundChange/backgroundSegmenter.ts

export type BackgroundReplacement =
  | { type: 'color'; color: string }
  | { type: 'gradient'; from: string; to: string; angleDeg?: number }
  | { type: 'image'; image: HTMLImageElement | HTMLCanvasElement | ImageBitmap }
  | { type: 'blur'; blurPx?: number }

export interface BackgroundSegmenterOptions {
  /** 0 = general (256x256), 1 = landscape/faster (144x256, recommended for real-time video) */
  modelSelection?: 0 | 1
  /** Mask edge softness in px (default: 2) */
  edgeFeatherPx?: number
}

interface MediaPipeResults {
  image: CanvasImageSource
  segmentationMask: CanvasImageSource
}

interface MediaPipeSelfieSegmentationInstance {
  setOptions(options: { modelSelection: 0 | 1 }): void
  onResults(callback: (results: MediaPipeResults) => void): void
  send(input: { image: HTMLVideoElement | HTMLCanvasElement }): Promise<void>
  close(): Promise<void>
}

interface MediaPipeSelfieSegmentationConstructor {
  new (config: { locateFile: (file: string) => string }): MediaPipeSelfieSegmentationInstance
}

declare global {
  interface Window {
    SelfieSegmentation?: MediaPipeSelfieSegmentationConstructor
  }
}

const MEDIAPIPE_BASE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation'
let scriptLoadPromise: Promise<MediaPipeSelfieSegmentationConstructor> | null = null

async function loadSelfieSegmentationConstructor(): Promise<MediaPipeSelfieSegmentationConstructor> {
  if (typeof window === 'undefined') {
    throw new Error('SelfieSegmentation requires a browser environment.')
  }

  if (window.SelfieSegmentation) {
    return window.SelfieSegmentation
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise
  }

  scriptLoadPromise = new Promise<MediaPipeSelfieSegmentationConstructor>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-mediapipe-selfie-segmentation="true"]'
    )

    const onReady = () => {
      if (window.SelfieSegmentation) {
        resolve(window.SelfieSegmentation)
      } else {
        scriptLoadPromise = null
        reject(new Error('MediaPipe SelfieSegmentation loaded without global constructor.'))
      }
    }

    const onFail = () => {
      scriptLoadPromise = null
      reject(new Error('Failed to load MediaPipe SelfieSegmentation script.'))
    }

    if (existing) {
      existing.addEventListener('load', onReady, { once: true })
      existing.addEventListener('error', onFail, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = `${MEDIAPIPE_BASE_URL}/selfie_segmentation.js`
    script.async = true
    script.dataset.mediapipeSelfieSegmentation = 'true'
    script.onload = onReady
    script.onerror = onFail
    document.head.appendChild(script)
  })

  return scriptLoadPromise
}

export class VideoBackgroundChanger {
  private segmenter: MediaPipeSelfieSegmentationInstance | null = null
  private initPromise: Promise<MediaPipeSelfieSegmentationInstance> | null = null
  private maskCanvas: HTMLCanvasElement
  private maskCtx: CanvasRenderingContext2D
  private fgCanvas: HTMLCanvasElement
  private fgCtx: CanvasRenderingContext2D
  private pendingResolve: ((results: MediaPipeResults) => void) | null = null
  private modelSelection: 0 | 1
  private edgeFeatherPx: number
  private isClosed = false

  constructor(options: BackgroundSegmenterOptions = {}) {
    this.modelSelection = options.modelSelection ?? 1
    this.edgeFeatherPx = options.edgeFeatherPx ?? 2

    this.maskCanvas = document.createElement('canvas')
    const mCtx = this.maskCanvas.getContext('2d')
    if (!mCtx) throw new Error('Could not create 2D mask canvas.')
    this.maskCtx = mCtx

    this.fgCanvas = document.createElement('canvas')
    const fCtx = this.fgCanvas.getContext('2d')
    if (!fCtx) throw new Error('Could not create 2D foreground canvas.')
    this.fgCtx = fCtx
  }

  private async ensureSegmenter(): Promise<MediaPipeSelfieSegmentationInstance> {
    if (this.segmenter) return this.segmenter
    if (this.initPromise) return this.initPromise

    this.initPromise = (async () => {
      const Ctor = await loadSelfieSegmentationConstructor()
      const seg = new Ctor({
        locateFile: (file) => `${MEDIAPIPE_BASE_URL}/${file}`,
      })
      seg.setOptions({ modelSelection: this.modelSelection })
      seg.onResults((results) => {
        if (this.pendingResolve) {
          const resolve = this.pendingResolve
          this.pendingResolve = null
          resolve(results)
        }
      })
      this.segmenter = seg
      return seg
    })()

    return this.initPromise
  }

  /**
   * Segments the person from `source` (HTMLVideoElement / HTMLCanvasElement)
   * and composites them cleanly onto `background` inside `outputCanvas`.
   */
  public async renderFrameWithBackground(
    source: HTMLVideoElement | HTMLCanvasElement,
    outputCanvas: HTMLCanvasElement,
    background: BackgroundReplacement
  ): Promise<void> {
    if (this.isClosed) return

    const width =
      source instanceof HTMLVideoElement ? source.videoWidth || outputCanvas.width : source.width
    const height =
      source instanceof HTMLVideoElement ? source.videoHeight || outputCanvas.height : source.height
    if (!width || !height) return

    if (outputCanvas.width !== width || outputCanvas.height !== height) {
      outputCanvas.width = width
      outputCanvas.height = height
    }
    if (this.maskCanvas.width !== width || this.maskCanvas.height !== height) {
      this.maskCanvas.width = width
      this.maskCanvas.height = height
      this.fgCanvas.width = width
      this.fgCanvas.height = height
    }

    const segmenter = await this.ensureSegmenter()
    if (this.isClosed) return

    const results = await new Promise<MediaPipeResults>((resolve) => {
      this.pendingResolve = resolve
      void segmenter.send({ image: source })
    })

    const outCtx = outputCanvas.getContext('2d')
    if (!outCtx) return

    // 1. Prepare feathered person segmentation mask
    this.maskCtx.save()
    this.maskCtx.clearRect(0, 0, width, height)
    if (this.edgeFeatherPx > 0) {
      this.maskCtx.filter = `blur(${this.edgeFeatherPx}px)`
    }
    this.maskCtx.drawImage(results.segmentationMask, 0, 0, width, height)
    this.maskCtx.restore()

    // 2. Cut out person foreground using mask
    this.fgCtx.save()
    this.fgCtx.clearRect(0, 0, width, height)
    this.fgCtx.globalCompositeOperation = 'source-over'
    this.fgCtx.drawImage(results.image, 0, 0, width, height)
    this.fgCtx.globalCompositeOperation = 'destination-in'
    this.fgCtx.drawImage(this.maskCanvas, 0, 0, width, height)
    this.fgCtx.restore()

    // 3. Draw chosen replacement background on output canvas
    outCtx.save()
    outCtx.clearRect(0, 0, width, height)
    this.drawReplacementBackground(outCtx, width, height, background, results.image)

    // 4. Composite segmented person on top
    outCtx.globalCompositeOperation = 'source-over'
    outCtx.drawImage(this.fgCanvas, 0, 0, width, height)
    outCtx.restore()
  }

  private drawReplacementBackground(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    bg: BackgroundReplacement,
    originalImage: CanvasImageSource
  ): void {
    if (bg.type === 'color') {
      ctx.fillStyle = bg.color
      ctx.fillRect(0, 0, width, height)
      return
    }

    if (bg.type === 'gradient') {
      const grad = ctx.createLinearGradient(0, 0, width, height)
      grad.addColorStop(0, bg.from)
      grad.addColorStop(1, bg.to)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, width, height)
      return
    }

    if (bg.type === 'blur') {
      ctx.save()
      ctx.filter = `blur(${bg.blurPx ?? 14}px)`
      ctx.drawImage(originalImage, 0, 0, width, height)
      ctx.restore()
      return
    }

    if (bg.type === 'image') {
      const imgW =
        bg.image instanceof HTMLImageElement ? bg.image.naturalWidth : bg.image.width
      const imgH =
        bg.image instanceof HTMLImageElement ? bg.image.naturalHeight : bg.image.height
      if (!imgW || !imgH) return

      const scale = Math.max(width / imgW, height / imgH)
      const drawW = imgW * scale
      const drawH = imgH * scale
      const dx = (width - drawW) / 2
      const dy = (height - drawH) / 2
      ctx.drawImage(bg.image, dx, dy, drawW, drawH)
    }
  }

  public async dispose(): Promise<void> {
    this.isClosed = true
    this.pendingResolve = null
    if (this.segmenter) {
      await this.segmenter.close().catch(() => {})
      this.segmenter = null
    }
  }
}

/**
 * Convenience one-shot helper for single video frame segmentation + background replace.
 */
let sharedSegmenter: VideoBackgroundChanger | null = null

export async function replaceVideoFrameBackground(
  videoOrCanvas: HTMLVideoElement | HTMLCanvasElement,
  outputCanvas: HTMLCanvasElement,
  background: BackgroundReplacement
): Promise<void> {
  if (!sharedSegmenter) {
    sharedSegmenter = new VideoBackgroundChanger({ modelSelection: 1, edgeFeatherPx: 2 })
  }
  await sharedSegmenter.renderFrameWithBackground(videoOrCanvas, outputCanvas, background)
}