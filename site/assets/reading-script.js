(() => {
  const controls = document.querySelector('.script-switch');
  const key = 'reading-history.script';
  const original = document.querySelector('article [lang="zh-Hant"]');
  const variants = {
    'zh-Hans': OpenCC.Converter({ from: 't', to: 'cn' }),
    'zh-Hant': OpenCC.Converter({ from: 'cn', to: 't' }),
  };

  // Keep the transcription and its notes verbatim when returning to traditional script.
  const entries = [];
  function collect(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!/\p{Script=Han}/u.test(node.data) || parent.closest('script, style, .script-switch')) continue;
      // A node collected again carries new text, such as a menu button that was clicked: keep the latest only.
      const entry = {
        node, source: node.data,
        verbatim: (original?.contains(node) && !parent.closest('.translation')) ||
          Boolean(parent.closest('.note-text, blockquote')),
      };
      const known = entries.findIndex(candidate => candidate.node === node);
      if (known === -1) entries.push(entry);
      else entries[known] = entry;
    }
  }
  collect(document.documentElement);
  const labels = [...document.querySelectorAll('[aria-label]')].map(element => ({
    element, source: element.getAttribute('aria-label'),
  }));

  function apply(script) {
    const convert = variants[script];
    for (const { node, source, verbatim } of entries) {
      node.data = verbatim && script === 'zh-Hant' ? source : convert(source);
    }
    for (const { element, source } of labels) element.setAttribute('aria-label', convert(source));
    document.documentElement.lang = script;
    if (original) original.lang = script;
    for (const button of controls.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.script === script));
    }
  }

  let preference;
  try {
    preference = localStorage.getItem(key);
  } catch (error) {
    if (error.name !== 'SecurityError') throw error;
  }
  apply(preference === 'zh-Hans' ? preference : 'zh-Hant');
  controls.hidden = false;
  // Chapters opened from the menu arrive after this script has run; they take the script in use.
  document.addEventListener('reading-content', event => {
    collect(event.detail);
    apply(document.documentElement.lang);
  });

  controls.addEventListener('click', event => {
    const script = event.target.closest('button')?.dataset.script;
    if (!script || script === document.documentElement.lang) return;
    // Hold the first visible reading block in place if line breaks change.
    const headingBottom = document.querySelector('header').getBoundingClientRect().bottom;
    const block = [...document.querySelectorAll('article p, article :is(h2,h3,h4), article li')]
      .find(el => el.getBoundingClientRect().bottom > headingBottom);
    const top = block?.getBoundingClientRect().top;
    apply(script);
    if (block && scrollY > 0) window.scrollBy(0, block.getBoundingClientRect().top - top);
    try {
      localStorage.setItem(key, script);
    } catch (error) {
      if (error.name !== 'SecurityError' && error.name !== 'QuotaExceededError') throw error;
    }
  });
})();
