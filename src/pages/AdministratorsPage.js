import { createElement as h, useEffect, useState } from 'react';
import { KeyRound, Pencil, Plus, ShieldCheck, UserRoundX } from 'lucide-react';

export default function AdministratorsPage({ rows, onCreate, onEdit, onToggle, onReset }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = window.innerWidth <= 760 ? 3 : 5;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const firstItem = rows.length ? (currentPage - 1) * pageSize : 0;
  const visibleRows = rows.slice(firstItem, firstItem + pageSize);

  useEffect(() => { setPage(1); }, [rows.length]);

  const beginCreate = () => { setError(''); setForm({ mode: 'create', name: '', email: '', password: '', password_confirmation: '' }); };
  const beginEdit = (row) => { setError(''); setForm({ mode: 'edit', id: row.id, name: row.name, email: row.email }); };
  const close = () => { setForm(null); setError(''); };
  const submit = async (event) => {
    event.preventDefault();
    if (form.mode === 'create' && form.password !== form.password_confirmation) { setError('A confirmação da senha não confere.'); return; }
    setBusy(true);
    try {
      const ok = form.mode === 'create'
        ? await onCreate({ name: form.name, email: form.email, password: form.password, password_confirmation: form.password_confirmation })
        : await onEdit(form.id, { name: form.name, email: form.email });
      if (ok) close();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível salvar.'); }
    finally { setBusy(false); }
  };

  return h('div', { className: 'page-stack list-page' },
    h('section', { className: 'page-heading' },
      h('div', null, h('span', { className: 'eyebrow' }, 'SEGURANÇA'), h('h1', null, 'Administradores'), h('p', null, 'Cadastre e mantenha os acessos administrativos do HÉSTIA.'),
        h('p', { className: 'prototype-footnote' }, h(ShieldCheck, { size: 14 }), ' Esta área está disponível exclusivamente para SUPER_ADMIN.')),
      h('button', { className: 'button button-primary', onClick: beginCreate }, h(Plus, { size: 17 }), 'Novo administrador'),
    ),
    h('section', { className: 'summary-strip' },
      h('div', null, h('span', { className: 'summary-dot summary-dot-rose' }), h('strong', null, rows.length), h('span', null, 'administradores cadastrados')),
      h('span', { className: 'summary-spacer' }), h('span', { className: 'data-updated' }, 'Nível de acesso: ADMIN'),
    ),
    h('section', { className: 'panel-card table-panel' },
      rows.length ? h('div', { className: 'table-scroll' }, h('table', { className: 'data-table' },
        h('thead', null, h('tr', null, h('th', null, 'Nome'), h('th', null, 'E-mail'), h('th', null, 'Permissão'), h('th', null, 'Situação'), h('th', { className: 'actions-heading' }, 'Ações'))),
        h('tbody', null, ...visibleRows.map((row) => h('tr', { key: row.id },
          h('td', { 'data-label': 'Nome' }, h('strong', { className: 'cell-primary' }, row.name)),
          h('td', { 'data-label': 'E-mail' }, row.email), h('td', { 'data-label': 'Permissão' }, row.permission || 'ADMIN'),
          h('td', { 'data-label': 'Situação' }, h('span', { className: `status-badge ${row.status === 'ACTIVE' ? 'badge-green' : 'badge-amber'}` }, h('span'), row.status === 'ACTIVE' ? 'Ativo' : 'Inativo')),
          h('td', { className: 'row-actions', 'data-label': 'Ações' },
            h('button', { className: 'row-action', title: 'Editar administrador', 'aria-label': 'Editar administrador', onClick: () => beginEdit(row) }, h(Pencil, { size: 15 })),
            h('button', { className: 'row-action', title: 'Redefinir senha', 'aria-label': 'Redefinir senha', onClick: () => onReset(row) }, h(KeyRound, { size: 15 })),
            h('button', { className: 'row-action', title: row.status === 'ACTIVE' ? 'Desativar administrador' : 'Ativar administrador', 'aria-label': 'Ativar ou desativar administrador', onClick: () => onToggle(row) }, h(UserRoundX, { size: 15 })),
          ),
        ))),
      )) : h('div', { className: 'empty-state' }, h('strong', null, 'Nenhum administrador adicional'), h('p', null, 'Crie uma conta ADMIN para delegar tarefas administrativas.')),
      rows.length > 0 && h('div', { className: 'table-footer' },
        h('span', null, 'Mostrando ', h('strong', null, `${firstItem + 1}–${Math.min(firstItem + pageSize, rows.length)}`), ' de ', h('strong', null, rows.length), ' administradores'),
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
    form && h('div', { className: 'modal-backdrop', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) close(); } },
      h('section', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'admin-modal-title' },
        h('div', { className: 'modal-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'ADMINISTRAÇÃO'), h('h2', { id: 'admin-modal-title' }, form.mode === 'create' ? 'Novo administrador' : 'Editar administrador'), h('p', null, 'Contas ADMIN não recebem acesso à gestão de administradores.')),),
        h('form', { onSubmit: submit },
          h('div', { className: 'form-grid' },
            h('label', { className: 'form-field' }, h('span', null, 'Nome completo *'), h('input', { required: true, value: form.name, onChange: (event) => setForm({ ...form, name: event.target.value }) })),
            h('label', { className: 'form-field' }, h('span', null, 'E-mail *'), h('input', { type: 'email', required: true, value: form.email, onChange: (event) => setForm({ ...form, email: event.target.value }) })),
            form.mode === 'create' && h('label', { className: 'form-field' }, h('span', null, 'Senha (mínimo 8 caracteres) *'), h('input', { type: 'password', minLength: 8, autoComplete: 'new-password', required: true, value: form.password, onChange: (event) => setForm({ ...form, password: event.target.value }) })),
            form.mode === 'create' && h('label', { className: 'form-field' }, h('span', null, 'Confirmar senha *'), h('input', { type: 'password', minLength: 8, autoComplete: 'new-password', required: true, value: form.password_confirmation, onChange: (event) => setForm({ ...form, password_confirmation: event.target.value }) })),
          ),
          error && h('p', { className: 'form-error', role: 'alert' }, error),
          h('div', { className: 'modal-actions' }, h('button', { type: 'button', className: 'button button-quiet', onClick: close }, 'Cancelar'), h('button', { type: 'submit', className: 'button button-primary', disabled: busy }, busy ? 'Salvando…' : 'Salvar')),
        ),
      ),
    ),
  );
}
