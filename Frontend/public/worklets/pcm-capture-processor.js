const TARGET_SAMPLE_RATE = 16000;
const CHUNK_SAMPLE_COUNT = 1600;

class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.isMuted = false;
    this.buffer = new Int16Array(CHUNK_SAMPLE_COUNT);
    this.bufferIndex = 0;
    this.resampleCursor = 0;
    this.resampleStep = sampleRate / TARGET_SAMPLE_RATE;

    this.port.onmessage = (event) => {
      const data = event?.data;
      if (data && data.type === 'set_muted') {
        this.isMuted = Boolean(data.muted);
        if (this.isMuted) {
          this.bufferIndex = 0;
          this.resampleCursor = 0;
        }
      }
    };
  }

  floatToInt16(sample) {
    const clamped = sample < -1 ? -1 : sample > 1 ? 1 : sample;
    return clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  pushSample(sample) {
    this.buffer[this.bufferIndex] = this.floatToInt16(sample);
    this.bufferIndex += 1;

    if (this.bufferIndex >= CHUNK_SAMPLE_COUNT) {
      const out = this.buffer;
      this.buffer = new Int16Array(CHUNK_SAMPLE_COUNT);
      this.bufferIndex = 0;
      this.port.postMessage({ buffer: out.buffer }, [out.buffer]);
    }
  }

  process(inputs) {
    if (this.isMuted) {
      return true;
    }

    const inputGroup = inputs[0];
    if (!inputGroup || inputGroup.length === 0) {
      return true;
    }

    const channel = inputGroup[0];
    if (!channel || channel.length === 0) {
      return true;
    }

    if (sampleRate === TARGET_SAMPLE_RATE) {
      for (let i = 0; i < channel.length; i += 1) {
        this.pushSample(channel[i]);
      }
      return true;
    }

    const step = this.resampleStep;
    let cursor = this.resampleCursor;
    const len = channel.length;

    while (cursor < len) {
      const idx = Math.floor(cursor);
      const frac = cursor - idx;
      const current = channel[idx];
      const next = idx + 1 < len ? channel[idx + 1] : current;
      const interpolated = current + (next - current) * frac;
      this.pushSample(interpolated);
      cursor += step;
    }

    this.resampleCursor = cursor - len;
    return true;
  }
}

registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
