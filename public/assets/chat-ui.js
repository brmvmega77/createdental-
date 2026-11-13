const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function orderMessageReference(message,chief=false){
  if(!message.orderId)return '';
  const id=escape(message.orderParentId||message.orderId),label=escape(message.orderLabel||String(message.orderId).replace(/^CD-/i,''));
  return `<div class="clinic-message-order"><button type="button" ${chief?'data-tech-order-parent':'data-order'}="${id}" aria-label="Открыть заказ ${label}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3H5v18h14V3h-3M9 2h6v4H9zM8 11h8M8 15h6"/></svg><span>Заказ ${label}</span></button><button type="button" ${chief?`data-tech-reply-order="${id}"`:`data-action="chat-order-reply" data-value="${id}"`} aria-label="Ответить по этому заказу"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5-6 6 6 6M3 11h10a7 7 0 0 1 7 7"/></svg></button></div>`;
}
