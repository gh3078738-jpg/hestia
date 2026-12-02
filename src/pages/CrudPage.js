import { createElement as h, useEffect, useMemo, useState } from 'react';
import { Eye, Filter, KeyRound, Pencil, Plus, Search, Trash2 } from 'lucide-react';

function Badge({ value }) {
  const normalized = value.toLocaleLowerCase('pt-BR');
  const tone = normalized.includes('inativ') || normalized.includes('bloquead') || normalized.includes('cancelad') || normalized.includes('aberta')
    ? 'badge-amber'
    : normalized.includes('andamento') || normalized.includes('aguardando') || normalized.includes('pendente')
      ? 'badge-blue'
      : normalized.includes('conclu') || normalized.includes('retirada') || normalized.includes('encerrada') || normalized.includes('confirmada') || normalized.includes('ativ') || normalized.includes('ocupada')
        ? 'badge-green' : 'badge-neutral';
  return h('span', { className: `status-badge ${tone}` }, h('span'), value);
}

export default function CrudPage({ moduleId, config, rows, role, onCreate, onView, onEdit, onDelete, onTransition, onResetPassword }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [page, setPage] = useState(1);
  const pageSize = window.innerWidth <= 760 ? 3 : 5;
  const statuses = useMemo(() => Array.from(new Set(rows.map((row) => row.status).filter(Boolean))), [rows]);
  const filtered = useMemo(() => rows.filter((row) => {
    const matchesQuery = Object.values(row).join(' ').toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'));
    return matchesQuery && (statusFilter === 'Todos' || row.status === statusFilter);
  }), [rows, query, statusFilter]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstItem = filtered.length ? (currentPage - 1) * pageSize : 0;
  const visibleRows = filtered.slice(firstItem, firstItem + pageSize);
  useEffect(() => { setPage(1); }, [moduleId, query, statusFilter]);
  const activeCount = rows.filter((row) => !row.status?.toLocaleLowerCase('pt-BR').includes('inativ')).length;
  const canManage = role === 'admin';
  const hasFilters = Boolean(query) || statusFilter !== 'Todos';

  return h('div', { className: 'page-stack list-page' },
    h('section', { className: 'page-heading' },
      h('div', null, h('span', { className: 'eyebrow' }, config.eyebrow), h('h1', null, config.title), h('p', null, config.description)),
      h('button', { className: 'button button-primary', onClick: onCreate }, h(Plus, { size: 17 }), config.addLabel),
    ),
    h('section', { className: 'summary-strip' },
      h('div', null, h('span', { className: 'summary-dot summary-dot-rose' }), h('strong', null, rows.length), h('span', null, 'registros no total')),
      h('span', { className: 'summary-divider' }),
      h('div', null, h('span', { className: 'summary-dot summary-dot-sage' }), h('strong', null, activeCount), h('span', null, 'em acompanhamento')),
      h('span', { className: 'summary-spacer' }), h('span', { className: 'data-updated' }, 'Sincronizado com o sistema'),
    ),
    h('section', { className: 'panel-card table-panel' },
      h('div', { className: 'table-toolbar' },
        h('div', { className: 'table-toolbar-title' }, h('h2', null, 'Todos os registros'), h('span', { className: 'count-pill' }, filtered.length)),
        h('div', { className: 'table-tools' },
          h('label', { className: 'search-box' }, h(Search, { size: 16 }), h('input', { 'aria-label': config.searchPlaceholder, placeholder: config.searchPlaceholder, value: query, onChange: (event) => setQuery(event.target.value) })),
          statuses.length > 0 && h('label', { className: 'filter-select' }, h(Filter, { size: 15 }), h('select', { 'aria-label': 'Filtrar por situação', value: statusFilter, onChange: (event) => setStatusFilter(event.target.value) }, h('option', null, 'Todos'), ...statuses.map((status) => h('option', { key: status }, status)))),
        ),
      ),
      filtered.length > 0
        ? h('div', { className: 'table-scroll' }, h('table', { className: 'data-table' },
          h('thead', null, h('tr', null, ...config.columns.map((column) => h('th', { key: column.key }, column.label)), h('th', { className: 'actions-heading' }, 'Ações'))),
          h('tbody', null, ...visibleRows.map((row) => h('tr', { key: row.id },
            ...config.columns.map((column) => h('td', { className: column.compact ? 'cell-compact' : '', 'data-label': column.label, key: column.key },
              column.key === 'status' ? h(Badge, { value: row[column.key] ?? '—' })
                : ['name', 'title', 'item'].includes(column.key) ? h('strong', { className: 'cell-primary' }, row[column.key] ?? '—')
                  : h('span', null, row[column.key] ?? '—'))),
            h('td', { className: 'row-actions', 'data-label': 'Ações' },
              h('button', { className: 'row-action', 'aria-label': `Ver ${row.name ?? row.title ?? row.item ?? 'registro'}`, title: 'Visualizar', onClick: () => onView(row) }, h(Eye, { size: 15 })),
              canManage && h('button', { className: 'row-action', 'aria-label': 'Editar', title: 'Editar', onClick: () => onEdit(row) }, h(Pencil, { size: 15 })),
              canManage && ['residents', 'employees'].includes(moduleId) && row.user_id && h('button', { className: 'row-action', 'aria-label': 'Redefinir senha', title: 'Redefinir senha', onClick: () => onResetPassword(row) }, h(KeyRound, { size: 15 })),
              moduleId === 'visitors' && row.status === 'Em andamento' && h('button', { className: 'inline-action', onClick: () => onTransition(row, 'Encerrada') }, 'Registrar saída'),
              moduleId === 'packages' && row.status === 'Aguardando retirada' && h('button', { className: 'inline-action', onClick: () => onTransition(row, 'Retirada') }, 'Registrar retirada'),
              moduleId === 'maintenance' && row.status !== 'Concluída' && h('button', { className: 'inline-action', onClick: () => onTransition(row, 'Concluída') }, 'Concluir'),
              canManage && h('button', { className: 'row-action row-action-danger', 'aria-label': 'Inativar ou remover', title: 'Inativar ou remover', onClick: () => onDelete(row) }, h(Trash2, { size: 15 })),
            ),
          ))),
        ))
        : h('div', { className: 'empty-state' }, h('span', { className: 'empty-icon' }, h(Search, { size: 22 })),
          h('strong', null, hasFilters ? 'Nenhum registro encontrado' : 'Nenhum registro cadastrado'),
          h('p', null, hasFilters ? 'Tente mudar os termos da busca ou limpe os filtros aplicados.' : 'Os registros criados neste módulo aparecerão aqui.'),
          hasFilters && h('button', { className: 'button button-quiet button-small', onClick: () => { setQuery(''); setStatusFilter('Todos'); } }, 'Limpar filtros'),
        ),
      h('div', { className: 'table-footer' },
        h('span', null, 'Mostrando ', h('strong', null, filtered.length ? `${firstItem + 1}–${Math.min(firstItem + pageSize, filtered.length)}` : '0'), ' de ', h('strong', null, filtered.length), ' registros'),
        h('div', { className: 'pagination-controls' },
          h('button', { disabled: currentPage === 1, onClick: () => setPage((value) => Math.max(1, value - 1)) }, 'Anterior'),
          ...Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => h('button', {
            className: `page-index ${number === currentPage ? 'page-index-active' : ''}`,
            onClick: () => setPage(number), 'aria-label': `Página ${number}`, key: number,
          }, number)),
          h('button', { disabled: currentPage === pageCount, onClick: () => setPage((value) => Math.min(pageCount, value + 1)) }, 'Próxima'),
        ),
      ),
    ),
    h('p', { className: 'prototype-footnote' }, 'Os registros e as ações disponíveis respeitam seu perfil de acesso.'),
  );
}
