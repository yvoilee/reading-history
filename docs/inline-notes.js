(() => {
  const buttons = document.querySelectorAll('.note-toggle');

  function setOpen(button, open) {
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }

  for (const button of buttons) {
    button.hidden = false;
    setOpen(button, false);
    button.addEventListener('click', () => setOpen(button, button.getAttribute('aria-expanded') === 'false'));
    button.addEventListener('keydown', event => {
      if (event.key === 'Escape') setOpen(button, false);
    });
  }

  // Old links to endnotes now open the annotation beside its source.
  function openLinkedNote() {
    const match = location.hash.match(/^#fn(\d+)$/);
    const button = match && document.getElementById('fnref' + match[1]);
    if (button) setOpen(button, true);
  }
  openLinkedNote();
  window.addEventListener('hashchange', openLinkedNote);
})();
