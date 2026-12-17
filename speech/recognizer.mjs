// Server-only tinyasr 4171b3adb0b5fbeb99864435910d21cc40057652. Audio stays in RAM.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {parentPort} from 'node:worker_threads';

const asset = name => readFileSync(new URL('./vendor/' + name, import.meta.url));
const wasm = new WebAssembly.Instance(new WebAssembly.Module(asset('tinyasr.wasm')), {
  env: {now: () => performance.now() / 1000}
}).exports;
function put(bytes) {
  const pointer = wasm.tinyasr_alloc(bytes.length);
  new Uint8Array(wasm.memory.buffer, pointer, bytes.length).set(bytes);
  return [pointer, bytes.length];
}
function stringAt(pointer) {
  const bytes = new Uint8Array(wasm.memory.buffer);
  return new TextDecoder().decode(bytes.subarray(pointer, bytes.indexOf(0, pointer)));
}
const weights = put(gunzipSync(asset('en-ru-uk.tzf.gz')));
const vad = put(gunzipSync(asset('silero_vad.onnx.gz')));
const errorBuffer = wasm.tinyasr_alloc(256);
const model = wasm.tinyasr_load(...weights, ...vad, errorBuffer, 256);
if (!model) throw Error(stringAt(errorBuffer));
wasm.tinyasr_dealloc(...weights);
wasm.tinyasr_dealloc(...vad);
wasm.tinyasr_dealloc(errorBuffer, 256);
const [language] = put(Buffer.from('ru\0'));
const sessions = new Map();

function apply(session, pointer) {
  for (const event of JSON.parse(stringAt(pointer))) {
    if (event.type === 'partial') session.partial = [...event.open, ...event.tail];
    if (event.type === 'commit' || event.type === 'replace') {
      if (event.type === 'replace') session.words = [];
      session.words.push(...event.words);
      session.partial = [];
    }
  }
  return [...session.words, ...session.partial].map((w, index) => (index && !w.join ? ' ' : '') + w.text).join('');
}
function recognize({op, id, bytes}) {
  if (op === 'start') {
    const handle = wasm.tinyasr_session_new(model, language, 0, wasm.tinyasr_clock(), 4, 0);
    if (!handle) throw Error('Session allocation failed');
    sessions.set(id, {handle, words:[], partial:[]});
    return '';
  }
  const session = sessions.get(id);
  if (!session) return '';
  if (op === 'audio') {
    const pcm = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const n = pcm.length / 2;
    const p = wasm.tinyasr_alloc(n * 4);
    try {
      const samples = new Float32Array(wasm.memory.buffer, p, n);
      for (let i=0; i<n; i++) samples[i] = pcm.readInt16LE(i*2) / 32768;
      return apply(session, wasm.tinyasr_session_push(session.handle, p, n));
    } finally { wasm.tinyasr_dealloc(p, n*4); }
  }
  try {
    return op === 'finish' ? apply(session, wasm.tinyasr_session_finish(session.handle)) : '';
  } finally { wasm.tinyasr_session_free(session.handle); sessions.delete(id); }
}
parentPort.on('message', message => {
  const text = recognize(message);
  parentPort.postMessage({call:message.call, text});
});
