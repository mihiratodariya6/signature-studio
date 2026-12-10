export async function extractAudio16kHz(
  file: File,
  vocalFilter = true
): Promise<Float32Array> {
  const arrayBuffer = await file.arrayBuffer()
  const audioCtx = new AudioContext()

  try {
    const decoded = await audioCtx.decodeAudioData(arrayBuffer)
    const targetSampleRate = 16000
    const length = Math.ceil(decoded.duration * targetSampleRate)
    const offlineCtx = new OfflineAudioContext(1, length, targetSampleRate)

    const source = offlineCtx.createBufferSource()
    source.buffer = decoded

    if (vocalFilter) {
      const highpass = offlineCtx.createBiquadFilter()
      highpass.type = 'highpass'
      highpass.frequency.value = 180
      highpass.Q.value = 0.9

      const vocalBoost = offlineCtx.createBiquadFilter()
      vocalBoost.type = 'peaking'
      vocalBoost.frequency.value = 2400
      vocalBoost.Q.value = 1.0
      vocalBoost.gain.value = 6

      const lowpass = offlineCtx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.value = 4000
      lowpass.Q.value = 0.7

      const compressor = offlineCtx.createDynamicsCompressor()
      compressor.threshold.value = -24
      compressor.knee.value = 18
      compressor.ratio.value = 4
      compressor.attack.value = 0.005
      compressor.release.value = 0.15

      source.connect(highpass)
      highpass.connect(vocalBoost)
      vocalBoost.connect(lowpass)
      lowpass.connect(compressor)
      compressor.connect(offlineCtx.destination)
    } else {
      source.connect(offlineCtx.destination)
    }

    source.start(0)
    const rendered = await offlineCtx.startRendering()
    const channelData = rendered.getChannelData(0)

    // Peak normalize so soft singing is crystal clear for Whisper
    let maxAmp = 0
    for (let i = 0; i < channelData.length; i++) {
      const abs = Math.abs(channelData[i])
      if (abs > maxAmp) maxAmp = abs
    }
    if (maxAmp > 0.01) {
      const scale = 0.95 / maxAmp
      for (let i = 0; i < channelData.length; i++) {
        channelData[i] *= scale
      }
    }

    return channelData
  } finally {
    await audioCtx.close()
  }
}