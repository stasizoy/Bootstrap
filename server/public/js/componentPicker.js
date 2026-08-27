import { api } from './api.js';
import { h, debounce } from './util.js';
import { openComponentForm } from './componentForm.js';

// Renders a creatable search combobox for picking a component.
// options.initial: component object or null
// options.onSelect(component): called when a component is chosen or created
export function mountComponentPicker(container, { initial = null, onSelect }) {
  let current = initial;
  const wrap = h('div', { class: 'combo' });
  const input = h('input', {
    class: 'form-control combo-input',
    type: 'text',
    placeholder: 'Название / MPN / код ЛИС…',
    value: current ? `${current.name}${current.lis_code ? ' · ' + current.lis_code : ''}` : '',
  });
  const list = h('div', { class: 'combo-list hidden' });
  wrap.appendChild(input);
  wrap.appendChild(list);
  container.innerHTML = '';
  container.appendChild(wrap);

  function hideList() { list.classList.add('hidden'); list.innerHTML = ''; }

  function selectComponent(comp) {
    current = comp;
    input.value = `${comp.name}${comp.lis_code ? ' · ' + comp.lis_code : ''}`;
    hideList();
    onSelect && onSelect(comp);
  }

  async function runSearch(q) {
    const results = q.trim() ? await api.searchComponents(q.trim()) : await api.searchComponents('');
    list.innerHTML = '';
    results.slice(0, 20).forEach((comp) => {
      const item = h('div', { class: 'combo-item' }, [
        h('span', { class: 'combo-item-code' }, comp.lis_code),
        h('span', { class: 'combo-item-name' }, comp.name),
        h('span', { class: 'combo-item-meta' }, [comp.value, comp.unit, comp.package].filter(Boolean).join(' ')),
      ]);
      item.addEventListener('mousedown', (e) => { e.preventDefault(); selectComponent(comp); });
      list.appendChild(item);
    });
    const addItem = h('div', { class: 'combo-item combo-item-add' }, `+ Добавить компонент${q.trim() ? ` «${q.trim()}»` : ''}`);
    addItem.addEventListener('mousedown', async (e) => {
      e.preventDefault();
      const saved = await openComponentForm({ presetName: q.trim() });
      if (saved) selectComponent(saved);
    });
    list.appendChild(addItem);
    list.classList.remove('hidden');
  }

  const debouncedSearch = debounce((q) => runSearch(q), 200);

  input.addEventListener('input', () => {
    current = null;
    debouncedSearch(input.value);
  });
  input.addEventListener('focus', () => runSearch(input.value));
  input.addEventListener('blur', () => setTimeout(hideList, 150));

  return {
    getComponent: () => current,
    setComponent: (comp) => selectComponent(comp),
  };
}
