const contents = document.querySelector('.contents');
const list = contents.querySelector('ol');
const toggle = contents.querySelector('button');
const sections = Array.from(document.querySelectorAll('article section'));
const narrow = matchMedia('(max-width: 56rem)');
const printButton = document.querySelector('.print');

printButton.hidden = false;
printButton.addEventListener('click', () => window.print());

const links = sections.map(section => {
  const heading = section.querySelector('h2');
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = '#' + (section.id || heading.id);
  link.textContent = heading.textContent.replace(/^\d+\.\s*/, '');
  item.append(link);
  list.append(item);
  return link;
});
contents.hidden = false;

function expand(open) {
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', () => expand(toggle.getAttribute('aria-expanded') !== 'true'));
list.addEventListener('click', event => {
  if (event.target.closest('a')) expand(false);
});
contents.addEventListener('keydown', event => {
  if (event.key === 'Escape' && narrow.matches) {
    expand(false);
    toggle.focus();
  }
});
narrow.addEventListener('change', () => expand(false));

let current;
function markSection() {
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  let index = sections.length - 1;
  const threshold = Math.max(84, innerHeight * 0.22);
  while (!atEnd && index > 0 && sections[index].getBoundingClientRect().top > threshold) index--;
  const next = links[index];
  if (next === current) return;
  current?.removeAttribute('aria-current');
  current = next;
  current.setAttribute('aria-current', 'location');
}
window.addEventListener('scroll', markSection, {passive: true});
window.addEventListener('resize', markSection);
document.fonts.ready.then(markSection);

function collapseOutside(event) {
  if (toggle.getAttribute('aria-expanded') === 'true' && !contents.contains(event.target)) expand(false);
}
document.addEventListener('click', collapseOutside);
document.addEventListener('focusin', collapseOutside);
