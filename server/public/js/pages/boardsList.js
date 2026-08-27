import { api } from '../api.js';
import { h, openModal, closeModal, toast } from '../util.js';

function openNewBoardModal(onCreated) {
  const fields = { code: '', name: '', target_qty: 0 };
  const codeInput = h('input', { class: 'form-control', placeholder: 'РЕЦМ.468383.011' });
  const nameInput = h('input', { class: 'form-control', placeholder: 'Плата индикации' });
  const qtyInput = h('input', { class: 'form-control', type: 'number', value: '0' });
  codeInput.addEventListener('input', () => { fields.code = codeInput.value; });
  nameInput.addEventListener('input', () => { fields.name = nameInput.value; });
  qtyInput.addEventListener('input', () => { fields.target_qty = qtyInput.value; });

  const form = h('div', {}, [
    h('div', { class: 'form-row' }, [h('label', {}, 'Код изделия *'), codeInput]),
    h('div', { class: 'form-row' }, [h('label', {}, 'Название *'), nameInput]),
    h('div', { class: 'form-row' }, [h('label', {}, 'Плановое кол-во к выпуску'), qtyInput]),
    h('div', { class: 'form-actions' }, [
      h('button', { class: 'btn btn-secondary', onclick: closeModal }, 'Отмена'),
      h('button', {
        class: 'btn btn-primary',
        onclick: async () => {
          if (!fields.code.trim() || !fields.name.trim()) { toast('Заполните код и название', 'error'); return; }
          try {
            const board = await api.createBoard(fields);
            closeModal();
            onCreated(board);
          } catch (e) { toast(e.message, 'error'); }
        },
      }, 'Создать'),
    ]),
  ]);
  openModal('Новая плата', form);
}

export async function renderBoardsList(app) {
  const boards = await api.listBoards();
  app.innerHTML = '';

  const list = h('div', { class: 'board-list' }, boards.map((b) => h('a', { class: 'board-card', href: `#/boards/${b.id}` }, [
    h('div', { class: 'code' }, b.code),
    h('div', { class: 'name' }, b.name),
  ])));

  app.appendChild(h('div', {}, [
    h('div', { class: 'toolbar' }, [
      h('h1', { class: 'page-title', style: 'margin:0;flex:1' }, 'Платы'),
      h('button', { class: 'btn btn-primary', onclick: () => openNewBoardModal((b) => { location.hash = `#/boards/${b.id}`; }) }, '+ Новая плата'),
    ]),
    boards.length ? list : h('div', { class: 'empty' }, 'Пока нет плат. Добавьте первую.'),
  ]));
}
