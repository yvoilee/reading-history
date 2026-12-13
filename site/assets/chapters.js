(() => {
  // The menu lists every volume of the book. The chapters of the volume the reader is in are in the page;
  // the chapters of any other volume are loaded from chapters-<volume>.js the first time the reader
  // opens them, so that no page carries the chapters of every volume.
  const registry = window.readingChapters = window.readingChapters || {};
  const loading = {};

  function element(tag, attributes, text) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes || {})) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function item(href, text) {
    const node = document.createElement('li');
    node.append(element('a', { href }, text));
    return node;
  }

  function show(list, data) {
    // The same lists as the chapters of the current volume: a reign above its years, then the guide.
    for (const reign of data.reigns) {
      if (!reign.years.length) {
        list.append(item(`${data.page}#${reign.id}`, reign.title));
        continue;
      }
      const years = element('ul');
      for (const year of reign.years) years.append(item(`${data.page}#${year.id}`, year.label));
      const node = element('li');
      node.append(element('span', { class: 'reign' }, reign.title), years);
      list.append(node);
    }
    list.append(item(`${data.page}#guide`, '专题解读'));
    // The script switch has already read the page; the chapters that arrive now take the script in use.
    document.dispatchEvent(new CustomEvent('reading-content', { detail: list }));
  }

  function load(volume, list) {
    if (registry[volume]) return show(list, registry[volume]);
    (loading[volume] ||= []).push(() => show(list, registry[volume]));
    if (loading[volume].length > 1) return;
    const script = document.createElement('script');
    script.src = `chapters-${volume}.js`;
    script.onload = () => {
      for (const open of loading[volume] || []) open();
      delete loading[volume];
    };
    script.onerror = () => {
      delete loading[volume];
      list.append(element('li', {}, '章节没有载入，请打开这一卷查看。'));
    };
    document.head.append(script);
  }

  function toggle(button) {
    const list = document.getElementById(button.getAttribute('aria-controls'));
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.textContent = open ? '收起' : '章节';
    list.hidden = !open;
    if (open && !list.childElementCount) load(button.dataset.volume, list);
  }

  // Without scripts the button stays hidden and the link into the volume is all there is.
  for (const button of document.querySelectorAll('.chapters-toggle')) {
    button.hidden = false;
    button.addEventListener('click', () => toggle(button));
  }
})();
