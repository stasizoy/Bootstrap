export function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  const list = Array.isArray(children) ? children : [children];
  for (const c of list) {
    if (c === null || c === undefined) continue;
    node.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
  }
  return node;
}

export function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function fmtNum(n) {
  if (n === null || n === undefined || n === '') return '';
  const num = Number(n);
  if (Number.isNaN(num)) return '';
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

let modalRoot;
export function closeModal() {
  if (modalRoot) {
    modalRoot.remove();
    modalRoot = null;
  }
}

export function openModal(title, contentNode, { onClose } = {}) {
  closeModal();
  modalRoot = h('div', { class: 'modal-overlay', onclick: (e) => { if (e.target === modalRoot) { closeModal(); onClose && onClose(); } } }, [
    h('div', { class: 'modal' }, [
      h('div', { class: 'modal-header' }, [
        h('h3', {}, title),
        h('button', { class: 'modal-close', onclick: () => { closeModal(); onClose && onClose(); } }, '×'),
      ]),
      h('div', { class: 'modal-body' }, contentNode),
    ]),
  ]);
  document.body.appendChild(modalRoot);
  return modalRoot;
}

export function toast(message, kind = 'info') {
  const t = h('div', { class: `toast toast-${kind}` }, message);
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 3000);
}

export const OPERATION_TYPES = ['Приход', 'Расход', 'Корректировка'];
export const BOARD_ACTIONS = ['Сборка', 'Изготовление болванок', 'Выдача на руки', 'Возврат', 'Списание'];
export const PRODUCT_TYPES = ['Плата', 'Болванка'];
export const COMPONENT_TYPES = [
  'Резистор', 'Конденсатор', 'Индуктивность', 'Диод', 'Транзистор', 'Микросхема',
  'Разъём', 'Кварц/Резонатор', 'Предохранитель', 'Светодиод', 'Прочее',
];
