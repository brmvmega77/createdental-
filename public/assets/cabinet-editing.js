// Background refreshes must leave a live editor (including its FileList) in the DOM.
const dialogSelector = 'dialog[open],[role="dialog"]:not(dialog),.tech-dialog-backdrop,.cad-preview-backdrop,.urgent-work-backdrop,[contenteditable="true"]';
const visible = element => element.getClientRects().length > 0;

function changed(field) {
  if (field.disabled || field.closest('dialog:not([open])')) return false;
  if (field.type === 'file') return field.files.length > 0;
  if (field.type === 'checkbox' || field.type === 'radio') return field.checked !== field.defaultChecked;
  if (field.tagName === 'SELECT') {
    const options = Array.from(field.options);
    if (field.multiple) return options.some(option => option.selected !== option.defaultSelected);
    const initial = options.filter(option => option.defaultSelected).at(-1) ?? options.find(option => !option.matches(':disabled'));
    return field.selectedIndex !== (initial?.index ?? -1);
  }
  return field.value !== field.defaultValue;
}

export function hasCabinetEditor(scope = document, {protectForms = false} = {}) {
  const active = document.activeElement;
  if (scope.contains(active) && active?.matches('input,textarea,select,[contenteditable="true"]')) return true;
  const selectors = protectForms ? dialogSelector + ',form' : dialogSelector;
  if (Array.from(scope.querySelectorAll(selectors)).some(visible)) return true;
  return Array.from(scope.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]),textarea,select')).some(changed);
}
