const lastScene = new Map();

function nextScene(action) {
  const key = 'create-dental-loader-' + action;
  let previous = lastScene.get(action);
  try { previous = localStorage.getItem(key) || previous; } catch {}
  const guitar = previous ? previous === 'drums' : action === 'cabinet';
  const scene = guitar ? 'guitar' : 'drums';
  lastScene.set(action, scene);
  try { localStorage.setItem(key, scene); } catch {}
  return scene;
}

customElements.define('artem-loader', class extends HTMLElement {
  connectedCallback() {
    if (this.firstChild || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (this.dataset.action === 'cabinet') this.startedAt = Date.now();
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    image.onerror = () => image.remove();
    image.src = nextScene(this.dataset.action) === 'guitar'
      ? '/assets/artem-guitar-1.webp' : '/assets/artem-drums-1.webp';
    this.append(image);
  }

  async finishFirstVisit(subjectId) {
    if (!this.firstChild || this.startedAt == null || document.visibilityState !== 'visible') return;
    const key = 'create-dental-cabinet-day-' + subjectId;
    const today = new Date().toDateString();
    try {
      if (localStorage.getItem(key) === today) return;
      localStorage.setItem(key, today);
    } catch { return; }
    const remaining = this.startedAt + 1200 - Date.now();
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, Math.min(1200, remaining)));
  }
});
