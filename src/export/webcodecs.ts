import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4Target } from 'mp4-muxer'
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmTarget } from 'webm-muxer'

function videoEncoderSupported(): boolean {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined'
}

type FrameSink = {
  encode: (canvas: HTMLCanvasElement) => void
  finish: () => Promise<Blob>
}

export function createMp4Sink(opts: { width: number; height: number; fps: number }): FrameSink {
  if (!videoEncoderSupported()) {
    throw new Error('このブラウザは WebCodecs に対応していません')
  }

  const target = new Mp4Target()
  const muxer = new Mp4Muxer({
    target,
    video: { codec: 'avc', width: opts.width, height: opts.height },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  })
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      throw error
    },
  })
  encoder.configure({
    codec: 'avc1.640028',
    width: opts.width,
    height: opts.height,
    bitrate: 8_000_000,
    framerate: opts.fps,
  })

  const duration = Math.round(1_000_000 / opts.fps)
  let index = 0

  return {
    encode(canvas) {
      const frame = new VideoFrame(canvas, { timestamp: index * duration, duration })
      encoder.encode(frame, { keyFrame: index % (opts.fps * 2) === 0 })
      frame.close()
      index += 1
    },
    async finish() {
      await encoder.flush()
      muxer.finalize()
      return new Blob([target.buffer], { type: 'video/mp4' })
    },
  }
}

export function createWebmSink(opts: {
  width: number
  height: number
  fps: number
  alpha: boolean
}): FrameSink {
  if (!videoEncoderSupported()) {
    throw new Error('このブラウザは WebCodecs に対応していません')
  }

  const target = new WebmTarget()
  const muxer = new WebmMuxer({
    target,
    video: {
      codec: 'V_VP9',
      width: opts.width,
      height: opts.height,
      alpha: opts.alpha,
    },
    firstTimestampBehavior: 'offset',
  })
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (error) => {
      throw error
    },
  })
  encoder.configure({
    codec: 'vp09.00.10.08',
    width: opts.width,
    height: opts.height,
    bitrate: 6_000_000,
    framerate: opts.fps,
    alpha: opts.alpha ? 'keep' : 'discard',
  } as VideoEncoderConfig)

  const duration = Math.round(1_000_000 / opts.fps)
  let index = 0

  return {
    encode(canvas) {
      const frame = new VideoFrame(canvas, { timestamp: index * duration, duration })
      encoder.encode(frame, { keyFrame: index % (opts.fps * 2) === 0 })
      frame.close()
      index += 1
    },
    async finish() {
      await encoder.flush()
      muxer.finalize()
      return new Blob([target.buffer], { type: 'video/webm' })
    },
  }
}
