// Only correct this observed ASR spelling when the following word identifies lithium.
export function normalizeLithium(text) {
  return text.replace(/(?<![\p{L}\p{N}])десятиликат(?=(?:а|у|ом|е)?\s+лития(?![\p{L}\p{N}]))/giu,
    word => word.startsWith('Д') ? 'Дисиликат' : 'дисиликат');
}
