// Convert the hardware sample rate to mono 16 kHz PCM without changing the microphone's clock.
class DictationPcm extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.buffer=new Int16Array(options?.processorOptions?.assistant ? 3840 : 6400);
    this.used=0;
    this.phase=0;
    this.sum=0;
    this.count=0;
    this.done=false;
    this.port.onmessage=()=>{
      if (this.used) this.emit();
      this.done=true;
      this.port.postMessage('flushed');
    };
  }
  emit() {
    const bytes=this.buffer.slice(0,this.used).buffer;
    this.port.postMessage(bytes,[bytes]);
    this.used=0;
  }
  process(inputs) {
    if (this.done) return false;
    const channel=inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.sum+=sample;this.count++;this.phase+=16000;
      if (this.phase<sampleRate) continue;
      this.phase-=sampleRate;
      this.buffer[this.used++]=Math.round(32767*Math.max(-1,Math.min(1,this.sum/this.count)));
      this.sum=0;this.count=0;
      if (this.used===this.buffer.length) this.emit();
    }
    return true;
  }
}
registerProcessor('cd-dictation-pcm',DictationPcm);
