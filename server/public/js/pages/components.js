import { api } from '../api.js';
import { h, fmtNum, debounce, toast } from '../util.js';
import { openComponentForm } from '../componentForm.js';

const COLUMNS = [
  ['lis_code', 'Код ЛИС'],
  ['name', 'Название / PartNumber'],
  ['type', 'Тип'],
  ['value', 'Номинал'],
  ['unit', 'Ед. изм.'],
  ['package', 'Типоразмер/Корпус'],
  ['tolerance', 'Точность, %'],
  ['voltage', 'U, В'],
  ['current', 'I, А'],
  ['power', 'W, Вт'],
  ['material', 'Материал'],
  ['manufacturer', 'Производитель'],
  ['stock_qty', 'Кол-во, склад'],
  ['smd_station_no', '№ на SMD'],
  ['mpn', 'MPN'],
  ['purchased', 'Закуплено'],
];

async function refresh(container, q) {
  const rows = await api.searchComponents(q);
  const tbody = container.querySelector('tbody');
  tbody.innerHTML = '';
  if (!rows.length) {
    tbody.appendChild(h('tr', {}, h('td', { colspan: String(COLUMNS.length + 1) }, h('div', { class: 'empty' }, 'Ничего не найдено'))));
    return;
  }
  rows.forEach((row) => {
    const tr = h('tr', {}, [
      ...COLUMNS.map(([key]) => h('td', { class: ['stock_qty', 'purchased'].includes(key) ? 'num' : '' },
        key === 'stock_qty' || key === 'purchased' ? fmtNum(row[key]) : (row[key] ?? ''))),
      h('td', {}, h('button', {
        class: 'btn btn-sm btn-secondary', onclick: async () => {
          const saved = await openComponentForm({ existing: row });
          if (saved) await refresh(container, container.querySelector('.search').value);
        },
      }, 'Изм.')),
    ]);
    tbody.appendChild(tr);
  });
}

export async function renderComponents(app) {
  app.innerHTML = '';
  const search = h('input', { class: 'search', placeholder: 'Поиск по коду ЛИС, названию, MPN, номиналу…' });
  const addBtn = h('button', { class: 'btn btn-primary' }, '+ Добавить компонент');

  const table = h('table', { class: 'grid' }, [
    h('thead', {}, h('tr', {}, [...COLUMNS.map(([, label]) => h('th', {}, label)), h('th', {}, '')])),
    h('tbody', {}),
  ]);

  const wrap = h('div', {}, [
    h('div', { class: 'toolbar' }, [
      h('h1', { class: 'page-title', style: 'margin:0;flex:1' }, 'Склад компонентов'),
      search,
      addBtn,
    ]),
    h('div', { class: 'section' }, [
      h('div', { class: 'section-header' }, 'Каталог компонентов'),
      h('div', { class: 'section-body' }, table),
    ]),
  ]);

  app.appendChild(wrap);

  addBtn.addEventListener('click', async () => {
    const saved = await openComponentForm({});
    if (saved) await refresh(wrap, search.value);
  });

  const debouncedRefresh = debounce((q) => refresh(wrap, q), 200);
  search.addEventListener('input', () => debouncedRefresh(search.value));

  await refresh(wrap, '');
}
