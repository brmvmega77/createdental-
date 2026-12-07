// One recording at a time, bound to the conversation and the selected draft range.
(() => {
  const selector = '#chat-form #chat-input, #chief-chat-form input[name=text], .staff-chat-compose [data-staff-text], #reply-form #reply';
  const mic = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 10.8v.8a6.5 6.5 0 0 0 13 0v-.8M12 18v3.5m-3 0h6"/></svg>';
  const stop = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  const bridge = window.webkit?.messageHandlers?.clinicState;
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
    if (s.native) bridge.postMessage({dictation:'cancel', id:s.id});
    else if (s.engine) { try { s.engine.abort(); } catch {} }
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
    s.last = s.prefix + addition + s.suffix;
    input.value = s.last;
    input.setSelectionRange(s.prefix.length + addition.length, s.prefix.length + addition.length);
    input.dispatchEvent(new Event('input', {bubbles:true}));
    if (addition.length < before.length + text.length + after.length) finish(s,'Достигнут лимит сообщения.');
  }
  function stopListening(s) {
    if (s.stopping) return;
    s.stopping = true;
    show(s.input, true, 'Завершаем диктовку…');
    s.timer = setTimeout(() => finish(s), 1500);
    if (s.native) bridge.postMessage({dictation:'stop', id:s.id});
    else { try { s.engine.stop(); } catch { finish(s); } }
  }
  function start(input) {
    if (active) {
      if (active.input === input) { stopListening(active); return; }
      finish(active);
    }
    if (input.disabled || input.readOnly) return;
    const BrowserRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const native = Boolean(bridge && window.createDentalNativeDictation);
    if (!native && (bridge || !BrowserRecognition || !window.isSecureContext)) {
      show(input, false, bridge ? 'Обновите приложение для диктовки.' : 'В этом браузере диктовка недоступна. Можно ввести текст вручную.');
      return;
    }
    const s = {input, native, key:context(input), id:crypto.randomUUID(), last:input.value,
      prefix:input.value.slice(0,input.selectionStart), suffix:input.value.slice(input.selectionEnd)};
    active = s;
    show(input, true, 'Включаем микрофон…');
    try {
      if (native) { bridge.postMessage({dictation:'start', id:s.id}); return; }
      const engine = s.engine = new BrowserRecognition();
      engine.lang = 'ru-RU';
      engine.continuous = true;
      engine.interimResults = true;
      engine.onstart = () => { if (active === s && !s.stopping) show(s.input, true, 'Идёт диктовка'); };
      engine.onresult = e => update(s, Array.from(e.results, result => result[0].transcript.trim()).filter(Boolean).join(' '));
      engine.onend = () => finish(s);
      engine.onerror = e => finish(s, ({
        'not-allowed':'Разрешите доступ к микрофону в настройках браузера.',
        'audio-capture':'Проверьте, подключён ли микрофон.',
        'no-speech':'Речь не распознана. Попробуйте ещё раз.',
        'network':'Нет связи с распознаванием речи. Попробуйте ещё раз.'
      })[e.error] || 'Диктовка прервалась. Можно продолжить вручную.');
      engine.start();
    } catch { finish(s,'Не удалось включить диктовку. Проверьте разрешения микрофона.'); }
  }
  window.addEventListener('clinic-dictation', e => {
    const s = active, data = e.detail;
    if (!s?.native || data?.id !== s.id) return;
    if (data.text) update(s, data.text);
    if (data.done) finish(s, data.error || '');
    else if (!s.stopping && active === s) show(s.input, true, 'Идёт диктовка');
  });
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
      e.preventDefault(); e.stopImmediatePropagation(); stopListening(active);
    }
  }, true);
  document.addEventListener('keydown', e => {
    if (active && e.target === active.input && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); e.stopImmediatePropagation(); stopListening(active);
    }
  }, true);
  window.addEventListener('pagehide', () => { if (active) finish(active); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active) finish(active); });
  const observer = new MutationObserver(sync);
  observer.observe(document.getElementById('app') || document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['disabled','readonly','class','data-dictation-peer','hidden']});
  sync();
})();
