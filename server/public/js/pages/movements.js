import { api } from '../api.js';
import { h, fmtNum, toast, OPERATION_TYPES } from '../util.js';
import { mountComponentPicker } from '../componentPicker.js';

function opBadgeClass(op) {
  if (op === 'Приход') return 'badge-in';
  if (op === 'Расход') return 'badge-out';
  return 'badge-adj';
}

function opSelect(value, onChange) {
  const sel = h('select', {}, [
    h('option', { value: '' }, '—'),
    ...OPERATION_TYPES.map((o) => h('option', { value: o }, o)),
  ]);
  sel.value = value || '';
  sel.className = value ? opBadgeClass(value) : '';
  sel.addEventListener('change', () => {
    sel.className = sel.value ? opBadgeClass(sel.value) : '';
    onChange(sel.value);
  });
  return sel;
}

async function placeSelect(value, onChange) {
  const locations = await api.listLocations();
  const sel = h('select', {}, [
    h('option', { value: '' }, '—'),
    ...locations.map((l) => h('option', { value: l.name }, l.name)),
    h('option', { value: '__new__' }, '+ добавить место…'),
  ]);
  sel.value = value || '';
  sel.addEventListener('change', async () => {
    if (sel.value === '__new__') {
      const name = window.prompt('Название нового места хранения:');
      sel.value = value || '';
      if (name && name.trim()) {
        const loc = await api.addLocation(name.trim());
        const opt = h('option', { value: loc.name }, loc.name);
        sel.insertBefore(opt, sel.lastElementChild);
        sel.value = loc.name;
        onChange(loc.name);
      }
      return;
    }
    onChange(sel.value);
  });
  return sel;
}

function textInput(value, onChange, opts = {}) {
  const inp = h('input', { type: opts.type || 'text', value: value ?? '' });
  inp.addEventListener('change', () => onChange(inp.value));
  return inp;
}

async function reload(app) {
  await renderMovements(app);
}

async function buildExistingRow(mov, app) {
  const save = async (patch) => {
    try {
      await api.updateComponentMovement(mov.id, { ...mov, ...patch });
      await reload(app);
    } catch (e) { toast(e.message, 'error'); }
  };

  const compCell = h('td', {});
  mountComponentPicker(compCell, {
    initial: { name: mov.component_name, lis_code: mov.component_lis_code, mpn: mov.component_mpn },
    onSelect: (comp) => save({ lis_code: comp.lis_code }),
  });

  return h('tr', {}, [
    h('td', {}, String(mov.id)),
    h('td', {}, textInput(mov.date, (v) => save({ date: v }), { type: 'date' })),
    h('td', {}, opSelect(mov.operation_type, (v) => save({ operation_type: v }))),
    h('td', { class: 'num' }, textInput(mov.qty, (v) => save({ qty: v }), { type: 'number' })),
    h('td', {}, textInput(mov.who, (v) => save({ who: v }))),
    h('td', {}, await placeSelect(mov.place, (v) => save({ place: v }))),
    h('td', { class: 'num readonly' }, fmtNum(mov.signed_qty)),
    h('td', {}, textInput(mov.order_no, (v) => save({ order_no: v }))),
    h('td', {}, textInput(mov.comment, (v) => save({ comment: v }))),
    compCell,
    h('td', { class: 'readonly-val' }, mov.component_mpn || ''),
    h('td', {}, h('button', {
      class: 'row-del', onclick: async () => {
        await api.deleteComponentMovement(mov.id);
        await reload(app);
      },
    }, '✕')),
  ]);
}

async function buildNewRow(app) {
  const draft = { date: new Date().toISOString().slice(0, 10), operation_type: 'Приход', qty: 0, who: '', place: '', order_no: '', comment: '' };
  let pickedComponent = null;

  const compCell = h('td', {});
  mountComponentPicker(compCell, {
    initial: null,
    onSelect: (comp) => { pickedComponent = comp; },
  });

  const saveBtn = h('button', { class: 'btn btn-primary btn-sm' }, 'Сохранить');
  saveBtn.addEventListener('click', async () => {
    if (!pickedComponent) { toast('Выберите или добавьте компонент', 'error'); return; }
    try {
      await api.addComponentMovement({ ...draft, lis_code: pickedComponent.lis_code });
      await reload(app);
    } catch (e) { toast(e.message, 'error'); }
  });

  return h('tr', { class: 'new-row' }, [
    h('td', {}, '—'),
    h('td', {}, textInput(draft.date, (v) => { draft.date = v; }, { type: 'date' })),
    h('td', {}, opSelect(draft.operation_type, (v) => { draft.operation_type = v; })),
    h('td', { class: 'num' }, textInput(draft.qty, (v) => { draft.qty = v; }, { type: 'number' })),
    h('td', {}, textInput(draft.who, (v) => { draft.who = v; })),
    h('td', {}, await placeSelect(draft.place, (v) => { draft.place = v; })),
    h('td', { class: 'num readonly' }, ''),
    h('td', {}, textInput(draft.order_no, (v) => { draft.order_no = v; })),
    h('td', {}, textInput(draft.comment, (v) => { draft.comment = v; })),
    compCell,
    h('td', {}, ''),
    h('td', {}, saveBtn),
  ]);
}

export async function renderMovements(app) {
  const movements = await api.listComponentMovements();
  app.innerHTML = '';

  const table = h('table', { class: 'grid' }, [
    h('thead', {}, h('tr', {}, ['№', 'Дата', 'Тип операции', 'Кол-во', 'Кто', 'Место', 'Знак*Кол', 'Заказ №', 'Комментарий', 'Компонент (поиск/добавление)', 'MPN', ''].map((t) => h('th', {}, t)))),
    h('tbody', {}),
  ]);
  const tbody = table.querySelector('tbody');
  for (const mov of movements) {
    tbody.appendChild(await buildExistingRow(mov, app));
  }
  tbody.appendChild(await buildNewRow(app));

  app.appendChild(h('div', {}, [
    h('h1', { class: 'page-title' }, 'Движение компонентов'),
    h('div', { class: 'section' }, [
      h('div', { class: 'section-header' }, 'Журнал движения'),
      h('div', { class: 'section-body' }, table),
    ]),
  ]));
}
