import { api } from '../api.js';
import { h, openModal, closeModal, toast } from '../util.js';

async function reload(app) {
  await renderProjects(app);
}

function openAddProjectModal(app) {
  const nameInput = h('input', { class: 'form-control', placeholder: 'WIFI6' });
  const form = h('div', {}, [
    h('div', { class: 'form-row' }, [h('label', {}, 'Название проекта'), nameInput]),
    h('div', { class: 'form-actions' }, [
      h('button', { class: 'btn btn-secondary', onclick: closeModal }, 'Отмена'),
      h('button', {
        class: 'btn btn-primary', onclick: async () => {
          if (!nameInput.value.trim()) { toast('Укажите название', 'error'); return; }
          await api.createProject({ name: nameInput.value.trim() });
          closeModal();
          await reload(app);
        },
      }, 'Создать'),
    ]),
  ]);
  openModal('Новый проект', form);
}

function openAddProductModal(app, project) {
  const nameInput = h('input', { class: 'form-control', placeholder: 'Продукт 1 Точка доступа внешняя' });
  const form = h('div', {}, [
    h('div', { class: 'form-row' }, [h('label', {}, 'Название продукта'), nameInput]),
    h('div', { class: 'form-actions' }, [
      h('button', { class: 'btn btn-secondary', onclick: closeModal }, 'Отмена'),
      h('button', {
        class: 'btn btn-primary', onclick: async () => {
          if (!nameInput.value.trim()) { toast('Укажите название', 'error'); return; }
          await api.addProduct(project.id, { name: nameInput.value.trim() });
          closeModal();
          await reload(app);
        },
      }, 'Добавить'),
    ]),
  ]);
  openModal('Новый продукт', form);
}

async function openAddBoardToProductModal(app, product) {
  const boards = await api.listBoards();
  const boardSelect = h('select', { class: 'form-control' }, [
    h('option', { value: '' }, '— свободный текст —'),
    ...boards.map((b) => h('option', { value: b.id }, `${b.code} — ${b.name}`)),
  ]);
  const freeTextInput = h('input', { class: 'form-control', placeholder: 'Название платы (если ещё нет спецификации)' });
  const versionInput = h('input', { class: 'form-control', placeholder: '.01 / Вер. 1.02 2024' });
  const commentInput = h('input', { class: 'form-control' });

  const form = h('div', {}, [
    h('div', { class: 'form-row' }, [h('label', {}, 'Плата из списка'), boardSelect]),
    h('div', { class: 'form-row' }, [h('label', {}, 'Или свободное название'), freeTextInput]),
    h('div', { class: 'form-row' }, [h('label', {}, 'Версия/исполнение'), versionInput]),
    h('div', { class: 'form-row' }, [h('label', {}, 'Комментарий'), commentInput]),
    h('div', { class: 'form-actions' }, [
      h('button', { class: 'btn btn-secondary', onclick: closeModal }, 'Отмена'),
      h('button', {
        class: 'btn btn-primary', onclick: async () => {
          if (!boardSelect.value && !freeTextInput.value.trim()) { toast('Выберите плату или введите название', 'error'); return; }
          await api.addProductBoard(product.id, {
            board_id: boardSelect.value || null,
            free_text_name: freeTextInput.value.trim() || null,
            version: versionInput.value.trim(),
            comment: commentInput.value.trim(),
          });
          closeModal();
          await reload(app);
        },
      }, 'Добавить'),
    ]),
  ]);
  openModal('Добавить плату в продукт', form);
}

function productBoardRow(app, pb) {
  const label = pb.board_id
    ? h('a', { href: `#/boards/${pb.board_id}` }, `${pb.board_code} — ${pb.board_name}`)
    : h('span', {}, pb.free_text_name || '(без названия)');
  return h('div', { class: 'product-board-row' }, [
    label,
    pb.version ? h('span', { class: 'pb-version' }, pb.version) : null,
    h('span', { class: 'pb-comment' }, pb.comment || ''),
    h('button', {
      class: 'row-del', onclick: async () => {
        await api.deleteProductBoard(pb.id);
        await reload(app);
      },
    }, '✕'),
  ]);
}

function productBlock(app, product) {
  return h('div', { class: 'product-block' }, [
    h('div', { class: 'product-title' }, [
      product.name,
      h('button', {
        class: 'btn btn-sm btn-add', style: 'float:right', onclick: () => openAddBoardToProductModal(app, product),
      }, '+ плата'),
      h('button', {
        class: 'row-del', style: 'float:right;margin-right:8px', onclick: async () => {
          await api.deleteProduct(product.id);
          await reload(app);
        },
      }, '✕'),
    ]),
    h('div', { class: 'product-boards' }, product.boards.length
      ? product.boards.map((pb) => productBoardRow(app, pb))
      : h('div', { class: 'empty' }, 'Нет плат')),
  ]);
}

function projectBlock(app, project) {
  return h('div', { class: 'project-block' }, [
    h('div', { class: 'project-title' }, [
      project.name,
      h('button', { class: 'btn btn-sm btn-add', style: 'margin-left:12px', onclick: () => openAddProductModal(app, project) }, '+ продукт'),
      h('button', {
        class: 'row-del', style: 'margin-left:8px', onclick: async () => {
          await api.deleteProject(project.id);
          await reload(app);
        },
      }, '✕'),
    ]),
    ...(project.products.length ? project.products.map((p) => productBlock(app, p)) : [h('div', { class: 'empty' }, 'Нет продуктов')]),
  ]);
}

export async function renderProjects(app) {
  const projects = await api.listProjects();
  app.innerHTML = '';

  app.appendChild(h('div', {}, [
    h('div', { class: 'toolbar' }, [
      h('h1', { class: 'page-title', style: 'margin:0;flex:1' }, 'Проекты'),
      h('button', { class: 'btn btn-primary', onclick: () => openAddProjectModal(app) }, '+ Новый проект'),
    ]),
    ...(projects.length ? projects.map((p) => projectBlock(app, p)) : [h('div', { class: 'empty' }, 'Пока нет проектов.')]),
  ]));
}
