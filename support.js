import {chatReadingPosition,restoreChatPosition} from '/assets/chat-scroll.js?v=chat-latest-1';
const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let token = sessionStorage.getItem('create-dental-support-token') || '';
let selected = '';
const replyDrafts = new Map();
let lastMessages = '';

async function request(url, options={}) {
  const response = await fetch(url, {...options, headers:{'Content-Type':'application/json','X-Support-Token':token,...options.headers}});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Ошибка связи');
  return data;
}

let refreshVersion = 0;
let refreshing = false;
async function refresh() {
  if (!token) return;
  const version = ++refreshVersion;
  refreshing = true;
  try {
    const {conversations} = await request('/api/support/conversations');
    if (version !== refreshVersion) return;
    $('#login').hidden = true;
    $('#workspace').hidden = false;
    $('#threads').innerHTML = conversations.length ? conversations.map(chat => `<button class="thread ${selected===chat.id?'active':''}" data-conversation="${chat.id}"><strong>Клиент · ${chat.id.slice(0,8)}</strong><small>${escapeHtml(chat.lastMessage)}</small></button>`).join('') : '<p class="empty" style="padding:20px">Диалогов пока нет</p>';
    if (selected) {
      const {messages} = await request('/api/support/messages?conversation=' + selected);
      if (version !== refreshVersion) return;
      const signature = JSON.stringify(messages);
      if (signature !== lastMessages) {
        const top = lastMessages ? chatReadingPosition($('#messages')) : null;
        lastMessages = signature;
        $('#messages').innerHTML = messages.map(message => `<div class="message ${message.from==='support'?'support':''}">${escapeHtml(message.text)}<time>${new Date(message.time).toLocaleString('ru-RU')}</time></div>`).join('');
        restoreChatPosition($('#messages'), top);
      }
    }
  } catch (error) {
    if (version !== refreshVersion) return;
    if (error.message.includes('ключ') || error.message.includes('настроена')) {
      $('#workspace').hidden = true;
      $('#login').hidden = false;
      $('#login-error').textContent = error.message;
      token = '';
      sessionStorage.removeItem('create-dental-support-token');
    } else {
      $('#chat-title').textContent = error.message;
    }
  } finally {
    if (version === refreshVersion) refreshing = false;
  }
}

$('#login-button').addEventListener('click', async () => {
  token = $('#token').value.trim();
  if (!token) return;
  sessionStorage.setItem('create-dental-support-token', token);
  await refresh();
});
$('#token').addEventListener('keydown', event => { if (event.key === 'Enter') $('#login-button').click(); });
$('#threads').addEventListener('click', event => {
  const button = event.target.closest('[data-conversation]');
  if (!button) return;
  if (selected) replyDrafts.set(selected, $('#reply').value);
  selected = button.dataset.conversation;
  $('#reply-form').dataset.dictationPeer = selected;
  $('#reply').value = replyDrafts.get(selected) || '';
  lastMessages = '';
  $('#chat-title').textContent = 'Диалог · ' + selected.slice(0,8);
  $('#reply').disabled = false;
  $('#reply-form .primary').disabled = false;
  refresh();
});
$('#reply-form').addEventListener('submit', async event => {
  event.preventDefault();
  const conversation = selected;
  const text = $('#reply').value.trim();
  if (!selected || !text) return;
  try {
    await request('/api/support/reply', {method:'POST',body:JSON.stringify({conversation:selected,text})});
    if (replyDrafts.get(conversation)?.trim() === text) replyDrafts.delete(conversation);
    if (selected !== conversation) return;
    if ($('#reply').value.trim() === text) $('#reply').value = '';
    restoreChatPosition($('#messages'));
    await refresh();
  } catch (error) { $('#chat-title').textContent = error.message; }
});
if (token) refresh();
setInterval(() => { if (!refreshing) void refresh(); }, 3000);
