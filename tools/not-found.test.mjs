import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {once} from 'node:events';
import {spawn} from 'node:child_process';

test('missing pages show the illustrated 404 while API and file requests keep JSON errors', async t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-not-found-'));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  for (const file of ['404.html', 'index.html', 'landing.html', 'landing.css', 'public/assets/404-artem-v1.webp']) {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.copyFileSync(path.resolve(file), target);
  }
  const port = 48000 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, [path.resolve('server.js')], {
    cwd, env:{HOST:'127.0.0.1', PORT:String(port)}, stdio:['ignore', 'pipe', 'inherit']
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  });
  await once(child.stdout, 'data', {signal:AbortSignal.timeout(10000)});
  const get = (route, accept, method='GET') =>
    fetch('http://127.0.0.1:' + port + route, {method, headers:{accept}});

  for (const route of ['/m', '/missing/nested?test=1', '/assets/legal/missing.html']) {
    const page = await get(route, 'text/html,application/xhtml+xml,*/*;q=0.8');
    assert.equal(page.status, 404);
    assert.match(page.headers.get('content-type'), /^text\/html/);
    assert.equal(await page.text(), fs.readFileSync('404.html', 'utf8'));
  }
  const head = await get('/m', 'text/html', 'HEAD');
  assert.equal(head.status, 404);
  assert.equal(await head.text(), '');
  for (const [route, accept] of [['/api/missing','text/html'], ['/m','application/json'], ['/missing.js','*/*'], ['/assets/missing.webp','image/webp']]) {
    const missing = await get(route, accept);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, 'Не найдено');
  }
  for (const route of ['/', '/login', '/assets/404-artem-v1.webp', '/landing.css']) {
    const found = await get(route, '*/*');
    assert.equal(found.status, 200, route);
    await found.arrayBuffer();
  }
});
