import {initializeTheme} from '/theme.js?v=light-1217';

// Auth is a light-only view. Restore the current preference when the cabinet replaces it.
const host = document.querySelector('#owner-app, #login.auth-story') || document.querySelector('#app');
const root = document.documentElement;
const themeColor = document.querySelector('meta[name="theme-color"]');
// Keep titles aligned when navigating from a scrolled registration form.
let previousScrollRestoration;
let previousMode;
function syncAuthScroll(section) {
  if (!section) {
    if (previousScrollRestoration) history.scrollRestoration = previousScrollRestoration;
    previousMode = previousScrollRestoration = null;
    return;
  }
  if (!previousMode) previousScrollRestoration = history.scrollRestoration;
  history.scrollRestoration = 'manual';
  const mode = section.querySelector('form')?.dataset.mode || 'recover';
  if (previousMode && previousMode !== mode) window.scrollTo({top: 0, behavior: 'instant'});
  previousMode = mode;
}

let onAuth = false;
function syncAuthTheme() {
  const visible = host.matches('.auth-story:not([hidden])') || !!host.querySelector(':scope > .auth-story');
  // Stay light through the authenticated loading screen and clinic/worker hand-off.
  const lightOnly = visible || (host.id === 'app' && (root.matches('[data-clinic-ui],[data-worker-ui]') || !!host.querySelector(':scope > .startup-notice')));
  if (host.id === 'app' && (visible || onAuth)) syncAuthScroll(host.querySelector(':scope > .portal-login.auth-story > section'));
  if (lightOnly === onAuth) return;
  onAuth = lightOnly;
  if (onAuth) {
    forceLight();
    themeChanges.observe(root, {attributes: true, attributeFilter: ['data-theme']});
  } else {
    themeChanges.disconnect();
    initializeTheme();
  }
}
function forceLight() {
  if (root.dataset.theme !== 'light') root.dataset.theme = 'light';
  themeColor?.setAttribute('content', '#ffffff');
}
const themeChanges = new MutationObserver(forceLight);
new MutationObserver(syncAuthTheme).observe(host, host.matches('.auth-story')
  ? {attributes: true, attributeFilter: ['hidden']}
  : {childList: true});
syncAuthTheme();
