import { api } from './api.js';
import { h, openModal, closeModal, toast, COMPONENT_TYPES } from './util.js';

// Opens a modal to create (or edit, if `existing` passed) a component.
// Resolves with the saved component object, or null if cancelled.
export function openComponentForm({ presetName = '', existing = null } = {}) {
  return new Promise((resolve) => {
    const fields = {
      name: existing?.name ?? presetName,
      type: existing?.type ?? '',
      value: existing?.value ?? '',
      unit: existing?.unit ?? '',
      package: existing?.package ?? '',
      tolerance: existing?.tolerance ?? '',
      voltage: existing?.voltage ?? '',
      current: existing?.current ?? '',
      power: existing?.power ?? '',
      material: existing?.material ?? '',
      manufacturer: existing?.manufacturer ?? '',
      mpn: existing?.mpn ?? '',
      link: existing?.link ?? '',
      comment: existing?.comment ?? '',
    };

    const inputs = {};
    function row(label, key, opts = {}) {
      let input;
      if (opts.select) {
        input = h('select', { class: 'form-control' }, [
          h('option', { value: '' }, '—'),
          ...opts.select.map((v) => h('option', { value: v, selected: fields[key] === v || undefined }, v)),
        ]);
        input.value = fields[key] || '';
      } else {
        input = h('input', { class: 'form-control', type: 'text', value: fields[key] || '' });
      }
      input.addEventListener('input', () => { fields[key] = input.value; });
      inputs[key] = input;
      return h('div', { class: 'form-row' }, [h('label', {}, label), input]);
    }

    const form = h('div', { class: 'component-form' }, [
      existing ? h('div', { class: 'hint' }, `Код ЛИС: ${existing.lis_code}`)
               : h('div', { class: 'hint' }, 'Код ЛИС будет присвоен автоматически'),
      row('Название / PartNumber *', 'name'),
      row('Тип компонента', 'type', { select: COMPONENT_TYPES }),
      row('Номинал', 'value'),
      row('Единица измерения', 'unit'),
      row('Типоразмер/Корпус', 'package'),
      row('Точность, % (допуск ±)', 'tolerance'),
      row('Напряжение, U(В)', 'voltage'),
      row('Ток, I(А)', 'current'),
      row('Мощность, W(Вт)', 'power'),
      row('Материал', 'material'),
      row('Производитель/Бренд', 'manufacturer'),
      row('MPN', 'mpn'),
      row('Ссылка', 'link'),
      row('Комментарий', 'comment'),
      h('div', { class: 'form-actions' }, [
        h('button', { class: 'btn btn-secondary', onclick: () => { closeModal(); resolve(null); } }, 'Отмена'),
        h('button', {
          class: 'btn btn-primary',
          onclick: async () => {
            if (!fields.name.trim()) { toast('Укажите название компонента', 'error'); return; }
            try {
              const saved = existing
                ? await api.updateComponent(existing.id, fields)
                : await api.createComponent(fields);
              closeModal();
              toast(existing ? 'Компонент обновлён' : `Компонент добавлен, код ЛИС ${saved.lis_code}`, 'success');
              resolve(saved);
            } catch (e) {
              toast(e.message, 'error');
            }
          },
        }, existing ? 'Сохранить' : 'Добавить компонент'),
      ]),
    ]);

    openModal(existing ? 'Редактировать компонент' : 'Добавить компонент', form, { onClose: () => resolve(null) });
  });
}
