// null means follow the latest message. A number is a reader's position in history.
export function chatReadingPosition(log) {
  if (!log || !log.clientHeight || log.scrollHeight - log.clientHeight - log.scrollTop < 64) return null;
  return log.scrollTop;
}

const trackedLogs = new WeakMap();

export function restoreChatPosition(log, top = null) {
  if (!log) return;
  log.scrollTop = top ?? log.scrollHeight;
  if (!log.isConnected) return;

  let state = trackedLogs.get(log);
  if (!state) {
    state = {follow: true};
    trackedLogs.set(log, state);
    const align = () => {
      if (state.follow && log.isConnected && log.clientHeight) log.scrollTop = log.scrollHeight;
    };
    log.addEventListener('scroll', () => {
      if (log.clientHeight) state.follow = chatReadingPosition(log) === null;
    }, {passive: true});
    // Images, web fonts and the mobile keyboard can change layout after rendering.
    log.addEventListener('load', align, true);
    document.fonts?.ready.then(align);
    const observer = new ResizeObserver(() => {
      if (log.isConnected) align();
      else observer.disconnect();
    });
    observer.observe(log);
  }
  state.follow = top === null;
}
