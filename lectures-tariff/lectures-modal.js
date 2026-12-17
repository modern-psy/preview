/* =====================================================================
   Окно с формой заявки на тариф «Лекции в записи». МАКЕТ, в Тильду не ушло.

   Что делает:
   - кнопка «Оставить заявку» в карточке лекций блока цены открывает окно
     с формой вместо перехода к форме внизу страницы;
   - окно закрывается крестиком, клавишей Esc и нажатием мимо окна
     (мимо — только когда окно не на весь экран, то есть от 768 px);
   - после закрытия фокус возвращается на кнопку, с которой окно открыли.

   Блок цены этот скрипт не меняет: только слушает нажатие на его кнопку
   (у неё есть метка data-price-auto-tariff="lectures"). Если скрипт не
   загрузился или браузер не умеет окна <dialog>, кнопка работает как
   обычная ссылка и ведёт к форме на странице.

   Перед открытием окно сообщает событие lectures-modal:open с кнопкой
   в detail.trigger: по нему страница может поменять текст под заголовком.
   Повторный запуск скрипта безопасен: старые обработчики снимаются.
   ===================================================================== */
(function () {
  'use strict';

  if (typeof window.__lecturesModalCleanup === 'function') window.__lecturesModalCleanup();

  var dialog = document.querySelector('[data-js="lectures-modal"]');
  if (!dialog || typeof dialog.showModal !== 'function') return;

  // Что открывает окно: кнопка карточки лекций и любая кнопка с data-lectures-modal-open
  var TRIGGERS = 'a[data-price-auto-tariff="lectures"], [data-lectures-modal-open]';
  // От этой ширины окно стоит по центру и вокруг есть «мимо окна»
  var windowed = window.matchMedia('(min-width: 48rem)');
  var trigger = null;
  var pressedOutside = false;

  // Нажатие мимо формы: на затемнение или на прозрачную полосу над формой
  function isOutside(target) {
    return windowed.matches && !target.closest('.request-form_component, [data-lectures-modal-close]');
  }

  function open(from) {
    if (dialog.open) return;
    trigger = from || null;
    dialog.dispatchEvent(new CustomEvent('lectures-modal:open', { detail: { trigger: trigger } }));
    dialog.showModal();
  }

  function onDocumentClick(event) {
    // Ctrl/Cmd/Shift + клик и средняя кнопка — как у обычной ссылки
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var from = event.target.closest && event.target.closest(TRIGGERS);
    if (!from) return;
    event.preventDefault();
    open(from);
  }

  // Закрываем, только если и нажали, и отпустили мимо формы:
  // выделение текста в поле, отпущенное на затемнении, окно не закрывает
  function onPointerDown(event) {
    pressedOutside = isOutside(event.target);
  }

  function onDialogClick(event) {
    if (event.target.closest('[data-lectures-modal-close]') || (pressedOutside && isOutside(event.target))) dialog.close();
    pressedOutside = false;
  }

  function onClose() {
    if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    trigger = null;
  }

  document.addEventListener('click', onDocumentClick);
  dialog.addEventListener('pointerdown', onPointerDown);
  dialog.addEventListener('click', onDialogClick);
  dialog.addEventListener('close', onClose);

  window.__lecturesModalCleanup = function () {
    document.removeEventListener('click', onDocumentClick);
    dialog.removeEventListener('pointerdown', onPointerDown);
    dialog.removeEventListener('click', onDialogClick);
    dialog.removeEventListener('close', onClose);
    if (dialog.open) dialog.close();
    window.__lecturesModalCleanup = undefined;
  };
})();
