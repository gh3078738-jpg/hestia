import { createElement as h, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { moduleConfig } from '../data/mockData';

export function formatCpf(value) {
  const digits = String(value ?? '').replace(/[^0-9]/g, '').slice(0, 11);
  return digits.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
}
export function validCpf(value) {
  return /^[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}$/.test(value);
}
function todayKey() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export default function RecordModal({ moduleId, role, mode, row, records, user, onClose, onSave }) {
  const config = moduleConfig[moduleId];
  const readOnly = mode === 'view';
  const [values, setValues] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const initial = Object.fromEntries(config.fields.map((field) => [field.key, field.key === 'cpf' ? formatCpf(row?.cpf) : (row?.[field.key] ?? '')]));
    setValues({ ...row, ...initial });
    setFormError('');
  }, [config, row]);

  if (!config) return null;
  const title = mode === 'create' ? config.addLabel : mode === 'edit' ? `Editar ${config.title.toLocaleLowerCase('pt-BR')}` : `Detalhes · ${config.title.toLocaleLowerCase('pt-BR')}`;
  const fixedForRole = (field) => (moduleId === 'reservations' && role === 'resident' && field.key === 'resident')
    || (moduleId === 'vehicles' && role === 'resident' && field.key === 'unit')
    || (mode === 'edit' && moduleId === 'accounts' && field.key === 'profile')
    || (mode === 'edit' && moduleId === 'residents' && field.key === 'unit');
  const optionsFor = (field) => {
    if (moduleId === 'units' && field.key === 'block') return (records?.blocks || []).filter((item) => item.status !== 'Inativo').map((item) => item.name);
    if (moduleId === 'units' && field.key === 'resident') return ['—', ...(records?.residents || []).filter((item) => item.status === 'Ativo').map((item) => item.name)];
    if (moduleId === 'reservations' && field.key === 'space') return (records?.spaces || []).filter((item) => item.status === 'Ativo').map((item) => item.name);
    if (moduleId === 'reservations' && field.key === 'unit') return role === 'resident'
      ? (user?.units || []).map((item) => `${item.block} · ${item.number}`)
      : (records?.units || []).filter((item) => item.status !== 'Inativa').map((item) => `${item.block} · ${item.unit}`);
    if (moduleId === 'reservations' && field.key === 'resident') return role === 'resident'
      ? [`${user?.name || 'Morador'}${user?.units?.[0] ? ` · ${user.units[0].block} · ${user.units[0].number}` : ''}`]
      : (records?.residents || []).filter((item) => item.status === 'Ativo').map((item) => item.name);
    if (field.key === 'unit' && ['residents', 'visitors', 'packages', 'maintenance', 'vehicles'].includes(moduleId)) {
      const units = [
        ...(records?.units || []).filter((item) => item.status !== 'Inativa').map((item) => `${item.block} · ${item.unit}`),
        ...(user?.units || []).map((item) => `${item.block} · ${item.number}`),
      ];
      const unique = [...new Set(units)];
      if (moduleId === 'maintenance') unique.unshift('Área comum');
      return unique.length ? unique : field.options || [];
    }
    return field.options || [];
  };

  return h('div', { className: 'modal-backdrop', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose(); } },
    h('section', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'record-modal-title' },
      h('div', { className: 'modal-heading' },
        h('div', null,
          h('span', { className: 'eyebrow' }, config.eyebrow),
          h('h2', { id: 'record-modal-title' }, title),
          h('p', null, 'As informações serão gravadas no sistema após a confirmação.'),
        ),
        h('button', { className: 'icon-button', 'aria-label': 'Fechar', onClick: onClose }, h(X, { size: 20 })),
      ),
      h('form', { onSubmit: (event) => {
        event.preventDefault();
        if (readOnly) return;
        if (['residents', 'employees', 'accounts'].includes(moduleId) && values.password !== values.password_confirmation) {
          setFormError('A confirmação da senha não confere.');
          return;
        }
        if (moduleId === 'residents' && !validCpf(values.cpf)) {
          setFormError('Informe um CPF com 11 dígitos.');
          return;
        }
        if (moduleId === 'reservations' && (!values.date || values.date < todayKey())) {
          setFormError('Escolha a data de hoje ou uma data futura.');
          return;
        }
        setFormError('');
        onSave(values);
      } },
        h('div', { className: 'form-grid' }, config.fields
          .filter((field) => !(field.type === 'password' && mode !== 'create'
            && !(moduleId === 'employees' && !row?.user_id))
            && !(mode === 'edit' && ['status', 'arrival', 'received', 'opened'].includes(field.key)))
          .filter((field) => !(moduleId === 'reservations' && role === 'resident' && (field.key === 'resident' || (!readOnly && field.key === 'status'))))
          .filter((field) => !(moduleId === 'reservations' && role === 'resident' && field.key === 'unit' && user?.units?.length === 1))
          .map((field) => {
            const selectField = field.type === 'select' || (moduleId === 'units' && field.key === 'resident')
              || (moduleId === 'reservations' && field.key === 'resident')
              || (moduleId === 'reservations' && field.key === 'unit')
              || (field.key === 'unit' && ['visitors', 'packages', 'maintenance', 'vehicles'].includes(moduleId));
            const disabled = readOnly || fixedForRole(field);
            const common = {
              required: mode === 'create' || (moduleId === 'employees' && mode === 'edit' && !row?.user_id)
                ? (field.required || (moduleId === 'reservations' && field.key === 'unit' && role === 'resident' && user?.units?.length !== 1)) : false,
              disabled: selectField ? disabled : undefined,
              readOnly: !selectField ? disabled : undefined,
              placeholder: field.placeholder,
              value: values[field.key] ?? '',
              onChange: (event) => setValues((current) => ({ ...current, [field.key]: field.key === 'cpf' ? formatCpf(event.target.value) : event.target.value })),
            };
            let control;
            if (selectField) {
              control = h('select', common,
                h('option', { value: '' }, 'Selecione'),
                [...new Set([...optionsFor(field), ...(readOnly && values[field.key] ? [values[field.key]] : [])])].map((option) => h('option', { value: option, key: option }, option)),
              );
            } else if (field.type === 'textarea') {
              control = h('textarea', { ...common, rows: 4 });
            } else {
              control = h('input', {
                ...common,
                type: field.type || 'text',
                minLength: field.key === 'cpf' ? 14 : field.minLength,
                maxLength: field.key === 'cpf' ? 14 : undefined,
                inputMode: field.key === 'cpf' ? 'numeric' : undefined,
                pattern: field.key === 'cpf' ? '[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}\\-[0-9]{2}' : undefined,
                min: moduleId === 'reservations' && field.key === 'date' && !readOnly ? todayKey() : undefined,
                autoComplete: field.type === 'password' ? 'new-password' : undefined,
              });
            }
            return h('label', { className: `form-field ${field.type === 'textarea' ? 'form-field-wide' : ''}`, key: field.key },
              h('span', null, field.label, field.required && mode === 'create' && h('em', null, ' *')),
              control,
            );
          })),
        formError && h('p', { className: 'form-error', role: 'alert' }, formError),
        h('div', { className: 'modal-actions' },
          h('button', { type: 'button', className: 'button button-quiet', onClick: onClose }, readOnly ? 'Fechar' : 'Cancelar'),
          !readOnly && h('button', { type: 'submit', className: 'button button-primary' }, mode === 'create' ? 'Salvar cadastro' : 'Salvar alterações'),
        ),
      ),
    ),
  );
}
