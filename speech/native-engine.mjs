import {cpus} from 'node:os';
import {existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';

// The binary was built for the production Zen 3 host. Keep the portable engine on other hosts.
export const nativeAvailable = process.platform === 'linux' && process.arch === 'x64'
  && cpus().some(cpu => cpu.model.includes('EPYC 7763'))
  && Boolean(process.report.getReport().header.glibcVersionRuntime) && existsSync('/usr/bin/python3');

// One persistent process shares the read-only model between independent sessions.
export function createNativeEngine() {
  const script = fileURLToPath(new URL('./native-recognizer.py', import.meta.url));
  const child = spawn('/usr/bin/python3', ['-I', '-B', '-u', script], {
    stdio: ['pipe', 'pipe', 'inherit'], env: {PATH: process.env.PATH}
  });
  const events = new EventEmitter();
  const lines = createInterface({input: child.stdout});
  lines.on('line', line => {
    try { events.emit('message', JSON.parse(line)); }
    catch { child.kill('SIGKILL'); }
  });
  child.stdin.on('error', () => child.kill('SIGKILL'));
  child.once('error', error => events.emit('error', error));
  child.once('close', () => events.emit('exit'));
  events.postMessage = ({op, id, bytes, call}) => {
    child.stdin.write(JSON.stringify({op, id, call, audio: bytes?.toString('base64')}) + '\n');
  };
  events.terminate = () => child.kill('SIGKILL');
  for (const method of ['ref', 'unref']) {
    events[method] = () => {
      child[method]();
      child.stdin[method]();
      child.stdout[method]();
    };
  }
  return events;
}
