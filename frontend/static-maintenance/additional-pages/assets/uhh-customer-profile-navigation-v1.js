(() => {
  'use strict';

  const editor = document.getElementById('account-app');
  if (!editor) return;

  function focusField() {
    const id = window.location.hash.slice(1);
    if (!/^field-[a-z0-9_]+$/.test(id)) return true;

    const field = document.getElementById(id);
    if (!(field instanceof HTMLElement) || !editor.contains(field)) return false;

    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: 'center' });
    return true;
  }

  const observer = new MutationObserver(() => {
    if (focusField()) observer.disconnect();
  });

  function followProfileLink() {
    observer.disconnect();
    if (!focusField()) observer.observe(editor, { childList: true, subtree: true });
  }

  window.addEventListener('hashchange', followProfileLink);
  followProfileLink();
})();
