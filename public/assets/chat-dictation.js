// One recording at a time, bound to the conversation and the selected draft range.
(() => {
  const selector = '#order-ai-input textarea, #chat-form #chat-input, #chief-chat-form input[name=text], .staff-chat-compose [data-staff-text], #reply-form #reply';
  const mic = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 10.8v.8a6.5 6.5 0 0 0 13 0v-.8M12 18v3.5m-3 0h6"/></svg>';
  const stop = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  let active;
  function context(input) {
    const form = input.form;
    const peer = form.dataset.dictationPeer || document.querySelector('#chief-chat-bubbles')?.dataset.conversationId || '';
    const order = form.querySelector('.clinic-chat-order-context strong,.staff-compose-order strong')?.textContent || '';
    return JSON.stringify([location.pathname, form.id, peer, order]);
  }
  function show(input, recording, message) {
    const button = input.parentElement.querySelector('.dictate-button');
    if (!button) return;
    button.setAttribute('aria-pressed', String(recording));
    button.title = recording ? 'Остановить диктовку' : 'Диктовать сообщение';
    button.setAttribute('aria-label', button.title);
    const icon = recording ? 'stop' : 'mic';
    if (button.dataset.icon !== icon) {
      button.dataset.icon = icon;
      button.innerHTML = recording ? stop : mic;
    }
    const label = input.parentElement.querySelector('.dictate-status');
    if (label.textContent !== message) label.textContent = message;
    label.hidden = !message;
  }
  function finish(s, message = '') {
    if (active !== s) return;
    active = null;
    clearTimeout(s.timer);
    if (s.input.isConnected) show(s.input, false, message);
    closeCapture(s);
    s.chunks.length=0;
    if (s.remote) void request(s,'cancel').catch(()=>{});

  }
  function update(s, text) {
    if (active !== s || !s.input.isConnected || context(s.input) !== s.key) return;
    const input = s.input;
    if (input.value !== s.last || input.disabled) { finish(s); return; }
    text = text.trim();
    if (!text) return;
    const before = s.prefix && !/\s$/.test(s.prefix) && !/^[.,!?;:]/.test(text) ? ' ' : '';
    const after = /^[\p{L}\p{N}]/u.test(s.suffix) ? ' ' : '';
    const space = input.maxLength < 0 ? Infinity : input.maxLength - s.prefix.length - s.suffix.length;
    const addition = (before + text + after).slice(0, Math.max(0, space));
    const next = s.prefix + addition + s.suffix;
    if (next === s.last && addition.length === before.length + text.length + after.length) return;
    s.last = next;
    input.value = s.last;
    input.setSelectionRange(s.prefix.length + addition.length, s.prefix.length + addition.length);
    if(input.form?.id==='order-ai-input')input.dispatchEvent(new CustomEvent('clinic-transcript',{detail:{mixed:Boolean(s.prefix.trim()||s.suffix.trim())}}));
    input.dispatchEvent(new Event('input', {bubbles:true}));
    if (addition.length < before.length + text.length + after.length) finish(s,'Достигнут лимит сообщения.');
  }
  function closeCapture(s) {
    s.stream?.getTracks().forEach(track=>track.stop());
    s.stream=null;
    s.source?.disconnect();
    s.node?.disconnect();
    if (s.audio && s.audio.state!=='closed') void s.audio.close().catch(()=>{});
    s.audio=null;
  }
  async function request(s, op, bytes) {
    const headers={...s.headers};
    if (op==='start' && s.input.form?.id==='order-ai-input') headers['X-Dictation-Mode']='order-assistant';
    if (s.remote) headers['X-Dictation-Id']=s.remote;
    if (op==='audio' || op==='finish') headers['X-Dictation-Seq']=String(s.seq);
    if (bytes) headers['Content-Type']='application/octet-stream';
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),20000);
    try {
      const response=await fetch('/api/chat-dictation/'+op,{method:'POST',headers,body:bytes,signal:controller.signal,cache:'no-store'});
      const result=await response.json();
      if (!response.ok) throw Error(result.error||'Сервис диктовки временно недоступен.');
      return result;
    } catch (error) {
      if (error.name==='AbortError' || error instanceof TypeError) throw Error('Нет связи с диктовкой. Уже набранный текст сохранён.');
      throw error;
    } finally {clearTimeout(timeout);}
  }
  async function drain(s) {
    if (active!==s || !s.remote || s.sending) return;
    s.sending=true;
    try {
      while (active===s && s.chunks.length) {
        const frames=s.chunks.splice(0,5);
        const size=frames.reduce((n,f)=>n+f.byteLength,0);
        const bytes=new Uint8Array(size);
        let offset=0;
        for (const frame of frames) { bytes.set(new Uint8Array(frame),offset); offset+=frame.byteLength; }
        const {text}=await request(s,'audio',bytes);
        s.seq++;update(s,text);
      }
      if (active===s && s.flushed) {
        const {text}=await request(s,'finish');
        update(s,text);
        const form=s.input.form;
        const proceed=active===s&&s.submitAfterFinish&&form?.isConnected&&s.input.value.trim()&&context(s.input)===s.key;
        finish(s,text?'':'Речь не распознана. Попробуйте ещё раз.');
        if(proceed)form.requestSubmit();
      }
    } catch(error) {finish(s,error.message);}
    finally {s.sending=false;}
  }
  async function listen(s) {
    try {
      // Resume within the tap gesture (required by iOS) and use the audio device's native sample rate.
      s.audio=new AudioContext();
      const resume=s.audio.resume();
      const mic=navigator.mediaDevices.getUserMedia({audio:{channelCount:1},video:false}).then(stream=>{
        if (active!==s) stream.getTracks().forEach(track=>track.stop());
        else s.stream=stream;
      });
      const module=s.audio.audioWorklet.addModule('/assets/chat-dictation-pcm.js?v=2');
      await Promise.all([resume,mic,module]);
      if (active!==s) return;
      const audio=s.audio;
      s.source=audio.createMediaStreamSource(s.stream);
      s.node=new AudioWorkletNode(audio,'cd-dictation-pcm',{channelCount:1,channelCountMode:'explicit',
        processorOptions:{assistant:s.input.form?.id==='order-ai-input'}});
      s.node.port.onmessage=({data})=>{
        if (active!==s) return;
        if (data==='flushed') {s.flushed=true;closeCapture(s);}
        else {
          if(s.input.form?.id==='order-ai-input'){
            const pcm=new Int16Array(data);
            let sum=0;
            for(let i=0;i<pcm.length;i+=8)sum+=(pcm[i]/32768)**2;
            const rms=Math.sqrt(sum/Math.max(1,Math.ceil(pcm.length/8)));
            s.input.dispatchEvent(new CustomEvent('clinic-mic-level',{detail:Math.min(1,rms*8)}));
          }
          s.chunks.push(data);
          if (s.chunks.length>(s.input.form?.id==='order-ai-input'?150:90)) {finish(s,'Сервер не успевает распознавать речь. Уже набранный текст сохранён.');return;}
        }
        void drain(s);
      };
      s.node.onprocessorerror=()=>finish(s,'Не удалось обработать звук. Можно продолжить вручную.');
      s.stream.getAudioTracks()[0].addEventListener('ended',()=>{if (active===s && !s.stopping) stopListening(s);});
      const silent=audio.createGain();silent.gain.value=0;
      s.source.connect(s.node).connect(silent).connect(audio.destination);
      show(s.input,true,'Идёт диктовка');
      // Keep the first syllables while the server opens the recognition session.
      const opened=await request(s,'start');
      s.remote=opened.id;
      if (active!==s) {void request(s,'cancel').catch(()=>{});return;}
      void drain(s);
    } catch(error) {
      const message=error.name==='NotAllowedError'?'Разрешите доступ к микрофону для диктовки.':
        error.name==='NotFoundError'?'Микрофон не найден. Проверьте подключение.':error.message;
      finish(s,message||'Не удалось включить диктовку.');
    }
  }
  function stopListening(s) {
    if (s.stopping) return;
    s.stopping=true;
    if (!s.node) {finish(s);return;}
    show(s.input,true,'Завершаем диктовку…');
    s.node.port.postMessage('flush');
    s.timer=setTimeout(()=>finish(s,'Связь прервалась. Уже набранный текст сохранён.'),55000);
  }
  function start(input) {
    if (!input || input.disabled || input.readOnly) return;
    if (active) {
      if (active.input===input) {stopListening(active);return;}
      finish(active);
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      show(input,false,'Диктовке нужен современный браузер с доступом к микрофону.');
      return;
    }
    const key='create-dental-portal-token';
    const headers=input.form.id==='reply-form'?
      {'X-Support-Token':sessionStorage.getItem('create-dental-support-token')||''}:
      {'X-Portal-Token':localStorage.getItem(key)||sessionStorage.getItem(key)||''};
    const s={input,headers,key:context(input),last:input.value,chunks:[],seq:0,
      prefix:input.value.slice(0,input.selectionStart),suffix:input.value.slice(input.selectionEnd)};
    active=s;show(input,true,'Включаем микрофон…');void listen(s);
  }
  function sync() {
    const inputs = [...document.querySelectorAll(selector)];
    for (const input of inputs) {
      const row = input.parentElement;
      const send = row.querySelector('.send-btn,button.primary');
      if (!send) continue;
      let button = row.querySelector('.dictate-button');
      if (!button) {
        const label = document.createElement('span');
        label.className = 'dictate-status';
        label.setAttribute('role','status');
        label.hidden = true;
        row.insertBefore(label, row.querySelector('.chat-attach-button') || input);
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'dictate-button';
        send.before(button);
        button.onmousedown = e => e.preventDefault();
        button.onclick = () => start(row.querySelector(selector));
        show(input, false, '');
      }
      const disabled = input.disabled || input.readOnly;
      if (button.disabled !== disabled) button.disabled = disabled;
    }
    if (!active) return;
    const s = active;
    const current = inputs.find(input => context(input) === s.key && input.getClientRects().length && !input.disabled);
    if (!current || current.value !== s.last) { finish(s); return; }
    if (s.input !== current) {
      s.input = current;
      show(current, true, s.stopping ? 'Завершаем диктовку…' : 'Идёт диктовка');
    }
  }
  // Existing messenger handlers own drafts and sending. Manual edits always win.
  document.addEventListener('beforeinput', e => { if (active?.input === e.target) finish(active); }, true);
  document.addEventListener('submit', e => {
    if (active && e.target === active.input.form) {
      e.preventDefault(); e.stopImmediatePropagation();
      if(active.input.form?.dataset.finishDictation==='continue')active.submitAfterFinish=true;
      stopListening(active);
    }
  }, true);
  document.addEventListener('keydown', e => {
    if (active && e.target === active.input && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); e.stopImmediatePropagation();
      if(active.input.form?.dataset.finishDictation==='continue')active.submitAfterFinish=true;
      stopListening(active);
    }
  }, true);
  window.addEventListener('pagehide', () => { if (active) finish(active); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active) finish(active); });
  const observer = new MutationObserver(sync);
  document.addEventListener('clinic-assistant-composer',sync);
  observer.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['disabled','readonly','class','data-dictation-peer','hidden']});
  sync();
})();
