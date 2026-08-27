import { api } from '../api.js';
import { h, fmtNum, toast, OPERATION_TYPES, BOARD_ACTIONS, PRODUCT_TYPES } from '../util.js';
import { mountComponentPicker } from '../componentPicker.js';

function selectEl(options, value, onChange) {
  const sel = h('select', {}, [
    h('option', { value: '' }, '—'),
    ...options.map((o) => h('option', { value: o }, o)),
  ]);
  sel.value = value || '';
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}

function textInput(value, onChange, opts = {}) {
  const inp = h('input', { type: opts.type || 'text', value: value ?? '' });
  inp.addEventListener('change', () => onChange(inp.value));
  return inp;
}

async function reload(app, boardId) {
  await renderBoardDetail(app, boardId);
}

function buildMovementRow(board, mov, app) {
  const save = async (patch) => {
    try {
      await api.updateBoardMovement(mov.id, { ...mov, ...patch });
      await reload(app, board.id);
    } catch (e) { toast(e.message, 'error'); }
  };
  return h('tr', {}, [
    h('td', {}, String(mov.id)),
    h('td', {}, textInput(mov.date, (v) => save({ date: v }), { type: 'date' })),
    h('td', {}, selectEl(OPERATION_TYPES, mov.operation_type, (v) => save({ operation_type: v }))),
    h('td', {}, selectEl(BOARD_ACTIONS, mov.action, (v) => save({ action: v }))),
    h('td', {}, selectEl(PRODUCT_TYPES, mov.product_type, (v) => save({ product_type: v }))),
    h('td', {}, textInput(mov.version, (v) => save({ version: v }))),
    h('td', { class: 'num' }, textInput(mov.qty, (v) => save({ qty: v }), { type: 'number' })),
    h('td', {}, textInput(mov.employee, (v) => save({ employee: v }))),
    h('td', {}, textInput(mov.comment, (v) => save({ comment: v }))),
    h('td', {}, h('button', {
      class: 'row-del', onclick: async () => {
        await api.deleteBoardMovement(mov.id);
        await reload(app, board.id);
      },
    }, '✕')),
  ]);
}

function buildBomRow(board, item, app) {
  const save = async (patch) => {
    try {
      await api.updateBomItem(item.id, { ...item, ...patch });
      await reload(app, board.id);
    } catch (e) { toast(e.message, 'error'); }
  };

  const lisCell = h('td', {});
  mountComponentPicker(lisCell, {
    initial: item.lis_code ? { name: item.component_name || item.name, lis_code: item.lis_code } : null,
    onSelect: (comp) => save({ lis_code: comp.lis_code, name: comp.name, mpn: comp.mpn }),
  });

  return h('tr', {}, [
    h('td', {}, String(item.row_no ?? item.id)),
    h('td', {}, textInput(item.name, (v) => save({ name: v }))),
    h('td', { class: 'num' }, textInput(item.qty_per_board, (v) => save({ qty_per_board: v }), { type: 'number' })),
    h('td', { class: 'num' }, textInput(item.executed, (v) => save({ executed: v }), { type: 'number' })),
    h('td', { class: 'num readonly' }, fmtNum(item.stock)),
    h('td', { class: 'num readonly' }, fmtNum(item.calc_boards)),
    h('td', { class: 'num readonly' }, fmtNum(item.to_buy)),
    h('td', { class: 'num' }, textInput(item.price, (v) => save({ price: v }), { type: 'number' })),
    h('td', { class: 'num readonly' }, fmtNum(item.sum)),
    h('td', {}, textInput(item.comment, (v) => save({ comment: v }))),
    h('td', {}, textInput(item.link, (v) => save({ link: v }))),
    h('td', {}, textInput(item.lead_time, (v) => save({ lead_time: v }))),
    lisCell,
    h('td', { class: 'readonly-val' }, item.mpn || ''),
    h('td', {}, h('button', {
      class: 'row-del', onclick: async () => {
        await api.deleteBomItem(item.id);
        await reload(app, board.id);
      },
    }, '✕')),
  ]);
}

export async function renderBoardDetail(app, boardId) {
  const board = await api.getBoard(boardId);
  app.innerHTML = '';
  const s = board.summary;

  const header = h('div', {}, [
    h('div', { class: 'breadcrumb' }, [h('a', { href: '#/boards' }, '← Платы')]),
    h('h1', { class: 'page-title' }, `${board.code} — ${board.name}`),
  ]);

  const summary = h('div', { class: 'summary-cards' }, [
    h('div', { class: 'card' }, [h('div', { class: 'card-label' }, 'Изготовлено, плат'), h('div', { class: 'card-value' }, fmtNum(s.Плата.produced))]),
    h('div', { class: 'card' }, [h('div', { class: 'card-label' }, 'Изготовлено, болванок'), h('div', { class: 'card-value' }, fmtNum(s.Болванка.produced))]),
    h('div', { class: 'card' }, [h('div', { class: 'card-label' }, 'Склад, плат'), h('div', { class: 'card-value' }, fmtNum(s.Плата.stock))]),
    h('div', { class: 'card' }, [h('div', { class: 'card-label' }, 'Склад, болванок'), h('div', { class: 'card-value' }, fmtNum(s.Болванка.stock))]),
  ]);

  const movTable = h('table', { class: 'grid' }, [
    h('thead', {}, h('tr', {}, ['ID', 'Дата', 'Тип операции', 'Вид операции', 'Тип продукта', 'Версия', 'Кол-во', 'Сотрудник', 'Комментарий', ''].map((t) => h('th', {}, t)))),
    h('tbody', {}, board.movements.map((m) => buildMovementRow(board, m, app))),
  ]);

  const addMovBtn = h('button', {
    class: 'btn btn-add btn-sm', onclick: async () => {
      await api.addBoardMovement(board.id, { operation_type: 'Приход', product_type: 'Плата', qty: 0, date: new Date().toISOString().slice(0, 10) });
      await reload(app, board.id);
    },
  }, '+ Добавить движение');

  const movementSection = h('div', { class: 'section' }, [
    h('div', { class: 'section-header' }, ['ДВИЖЕНИЕ ПЛАТЫ']),
    h('div', { class: 'section-body' }, [movTable, h('div', { style: 'margin-top:8px' }, addMovBtn)]),
  ]);

  const targetQtyInput = h('input', { type: 'number', class: 'form-control', style: 'width:100px', value: board.target_qty ?? 0 });
  targetQtyInput.addEventListener('change', async () => {
    await api.updateBoard(board.id, { target_qty: targetQtyInput.value });
    await reload(app, board.id);
  });

  const bomTable = h('table', { class: 'grid' }, [
    h('thead', {}, h('tr', {}, ['№', 'Название', 'Кол-во', 'Исполнено', 'Склад, шт', 'Расчётн, плат', 'Докупить', 'Цена', 'Сумма', 'Примечание', 'Ссылка', 'Сроки дост.', 'Компонент (поиск/добавление)', 'MPN', ''].map((t) => h('th', {}, t)))),
    h('tbody', {}, board.bom.map((it) => buildBomRow(board, it, app))),
  ]);

  const addBomBtn = h('button', {
    class: 'btn btn-add btn-sm', onclick: async () => {
      const maxRow = board.bom.reduce((m, r) => Math.max(m, r.row_no || 0), 0);
      await api.addBomItem(board.id, { row_no: maxRow + 1, qty_per_board: 1 });
      await reload(app, board.id);
    },
  }, '+ Добавить компонент в BOM');

  const bomSection = h('div', { class: 'section' }, [
    h('div', { class: 'section-header' }, [
      h('span', {}, 'СПЕЦИФИКАЦИЯ (BOM)'),
      h('span', { style: 'display:flex;align-items:center;gap:8px;font-weight:400;font-size:13px' }, ['Плановое кол-во:', targetQtyInput]),
    ]),
    h('div', { class: 'section-body' }, [bomTable, h('div', { style: 'margin-top:8px' }, addBomBtn)]),
  ]);

  app.appendChild(h('div', {}, [header, summary, movementSection, bomSection]));
}
