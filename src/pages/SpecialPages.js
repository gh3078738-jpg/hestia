import { createElement as h, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Bell, CalendarDays, CheckCheck, Clock3, Eye,
  Megaphone, MessageSquareText, Plus, Send, Trash2, X,
} from 'lucide-react';

function StatusPill({ value }) {
  const tone = value === 'Confirmada' || value === 'Publicado' || value === 'Retirada'
    ? 'badge-green'
    : value === 'Rascunho' || value === 'Pendente' || value === 'Aguardando retirada'
      ? 'badge-amber' : 'badge-neutral';
  return h('span', { className: `status-badge ${tone}` }, h('span'), value);
}

function dateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function ReservationsPage({ rows, role, onCreate, onView, onCancel }) {
  const today = new Date();
  const todayDateKey = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'}).format(today);
  const [view, setView] = useState('calendar');
  const [spaceFilter, setSpaceFilter] = useState('Todos os espaços');
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [visibleMonth, setVisibleMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const firstWeekday = (visibleMonth.getDay() + 6) % 7;
  const monthLength = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: 42 }, (_, index) => index - firstWeekday + 1);
  const filtered = rows.filter((row) => (spaceFilter === 'Todos os espaços' || row.space === spaceFilter)
    && (!periodFrom || row.date >= periodFrom) && (!periodTo || row.date <= periodTo));
  const selectedDate = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), selectedDay);
  const selectedDateKey = dateKey(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
  const dayRows = filtered.filter((row) => row.date === selectedDateKey && row.status !== 'Cancelada');
  const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(visibleMonth);
  const monthCount = rows.filter((row) => row.date?.startsWith(`${visibleMonth.getFullYear()}-${String(visibleMonth.getMonth() + 1).padStart(2, '0')}`) && row.status !== 'Cancelada').length;
  const changeMonth = (offset) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
    setSelectedDay(1);
  };
  const canCancel = (row) => role === 'admin' || (role === 'resident' && row.resident_id && row.resident !== 'Horário ocupado');

  return h('div', { className: 'page-stack list-page' },
    h('section', { className: 'page-heading' },
      h('div', null, h('span', { className: 'eyebrow' }, 'CONVIVÊNCIA'),
        h('h1', null, role === 'resident' ? 'Reservar um espaço' : 'Reservas'),
        h('p', null, 'Consulte a disponibilidade e organize o uso dos espaços comuns.')),
      h('button', { className: 'button button-primary', onClick: () => onCreate() }, h(Plus, { size: 17 }), role === 'resident' ? 'Fazer reserva' : 'Nova reserva'),
    ),
    h('section', { className: 'reservation-summary' },
      h('div', { className: 'reservation-summary-main' }, h('span', { className: 'reservation-summary-icon' }, h(CalendarDays, { size: 20 })),
        h('div', null, h('span', null, `NO MÊS DE ${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(visibleMonth).toLocaleUpperCase('pt-BR')}`),
          h('strong', null, `${monthCount} ${monthCount === 1 ? 'reserva' : 'reservas'} registradas`))),
      h('div', { className: 'reservation-summary-stats' },
        h('span', null, h('i', { className: 'status-dot dot-sage' }), 'Disponível'),
        h('span', null, h('i', { className: 'status-dot dot-rose' }), 'Reservado'),
        h('span', null, h('i', { className: 'status-dot dot-amber' }), 'Pendente')),
    ),
    h('section', { className: 'panel-card reservation-panel' },
      h('div', { className: 'reservation-toolbar' },
        h('div', { className: 'calendar-switch' },
          h('button', { className: view === 'calendar' ? 'selected' : '', onClick: () => setView('calendar') }, h(CalendarDays, { size: 15 }), 'Calendário'),
          h('button', { className: view === 'list' ? 'selected' : '', onClick: () => setView('list') }, h(MessageSquareText, { size: 15 }), 'Lista')),
        h('label', { className: 'filter-select' }, h('span', null, 'Espaço'),
          h('select', { value: spaceFilter, onChange: (event) => setSpaceFilter(event.target.value) },
            h('option', null, 'Todos os espaços'), ...Array.from(new Set(rows.map((row) => row.space))).map((space) => h('option', { key: space }, space)))),
        h('div', { className: 'date-range-filter' },
          h('label', null, h('span', null, 'De'), h('input', { 'aria-label': 'Data inicial', type: 'date', value: periodFrom, onChange: (event) => setPeriodFrom(event.target.value) })),
          h('label', null, h('span', null, 'Até'), h('input', { 'aria-label': 'Data final', type: 'date', value: periodTo, onChange: (event) => setPeriodTo(event.target.value) }))),
        h('div', { className: 'month-nav' },
          h('button', { className: 'icon-button', 'aria-label': 'Mês anterior', onClick: () => changeMonth(-1) }, h(ArrowLeft, { size: 16 })),
          h('strong', null, monthName),
          h('button', { className: 'icon-button', 'aria-label': 'Próximo mês', onClick: () => changeMonth(1) }, h(ArrowRight, { size: 16 }))),
      ),
      view === 'calendar'
        ? h('div', { className: 'calendar-layout' },
          h('div', { className: 'calendar-main' },
            h('div', { className: 'calendar-weekdays' }, ...['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day) => h('span', { key: day }, day))),
            h('div', { className: 'calendar-grid' }, ...days.map((day, index) => {
              const valid = day > 0 && day <= monthLength;
              const cellDate = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
              const events = valid ? filtered.filter((row) => row.date === dateKey(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate()) && row.status !== 'Cancelada') : [];
              return h('button', { className: `calendar-day ${valid ? '' : 'day-outside'} ${valid && day === selectedDay ? 'day-selected' : ''}`, disabled: !valid, onClick: () => setSelectedDay(day), key: index },
                h('span', { className: 'day-number' }, cellDate.getDate()),
                ...events.slice(0, 2).map((event) => h('span', { className: `calendar-event ${event.status === 'Pendente' ? 'calendar-event-amber' : ''}`, key: event.id }, event.space)),
              );
            })),
          ),
          h('aside', { className: 'day-agenda' },
            h('div', { className: 'day-agenda-heading' },
              h('span', { className: 'eyebrow' }, new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(selectedDate)),
              h('strong', null, String(selectedDay).padStart(2, '0'), ' ', h('small', null, new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(selectedDate).replace('.', '').toUpperCase())),
              h('span', null, `${dayRows.length} ${dayRows.length === 1 ? 'reserva' : 'reservas'}`)),
            dayRows.length ? dayRows.map((row) => h('div', { className: 'day-booking', key: row.id },
              h('div', { className: 'booking-time' }, h(Clock3, { size: 13 }), row.time),
              h('strong', null, row.space), h('span', null, row.resident), h(StatusPill, { value: row.status }),
              h('button', { className: 'text-link', onClick: () => onView(row) }, 'Ver detalhes'),
              canCancel(row) && row.date >= todayDateKey && h('button', { className: 'inline-action', onClick: () => onCancel(row) }, 'Cancelar'),
            )) : h('div', { className: 'day-empty' }, h('span', { className: 'empty-icon' }, h(CalendarDays, { size: 18 })),
              h('strong', null, 'Dia livre'), h('span', null, 'Nenhuma reserva para esta data.')),
            h('button', { className: 'day-create', disabled: selectedDateKey < todayDateKey, onClick: () => onCreate(selectedDateKey) }, h(Plus, { size: 15 }), 'Adicionar reserva'),
          ),
        )
        : h('div', { className: 'reservation-list' }, ...filtered.map((row) => h('div', { className: 'reservation-list-row', key: row.id },
          h('div', { className: 'reservation-date-tile' }, h('strong', null, row.date?.slice(-2)), h('span', null, row.date ? new Date(`${row.date}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase() : '')),
          h('div', { className: 'reservation-row-content' }, h('strong', null, row.space), h('span', null, `${row.resident} · ${row.time}`)),
          h(StatusPill, { value: row.status }),
          h('button', { className: 'row-action', onClick: () => onView(row), 'aria-label': 'Detalhar reserva' }, h(Eye, { size: 16 })),
          canCancel(row) && row.date >= todayDateKey && row.status !== 'Cancelada' && h('button', { className: 'inline-action', onClick: () => onCancel(row) }, 'Cancelar'),
        ))),
      h('div', { className: 'reservation-footer' }, h('span', null, 'Os horários e espaços são carregados do sistema.'),
        h('button', { onClick: () => setView(view === 'calendar' ? 'list' : 'calendar') }, 'Alternar para ', view === 'calendar' ? 'lista' : 'calendário', ' ', h(ArrowRight, { size: 14 }))),
    ),
  );
}

export function NoticesPage({ role, notices, onSave, onToggle, onDelete }) {
  const [tab, setTab] = useState('Todos');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('Informativo');
  const [saving, setSaving] = useState(false);
  const tabs = role === 'admin' ? ['Todos', 'Publicados', 'Rascunhos'] : ['Todos'];
  const visible = notices.filter((notice) => role === 'resident'
    ? notice.status === 'Publicado'
    : tab === 'Todos' || (tab === 'Publicados' ? notice.status === 'Publicado' : notice.status === 'Rascunho'));
  const openEditor = (notice) => {
    setEditing(notice ?? null); setTitle(notice?.title ?? ''); setBody(notice?.body ?? '');
    setCategory(notice?.category ?? 'Informativo'); setEditorOpen(true);
  };
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    const saved = await onSave({ title, body, category, status: editing?.status ?? 'Rascunho' }, editing?.id);
    setSaving(false);
    if (saved) setEditorOpen(false);
  };

  return h('div', { className: 'page-stack list-page' },
    h('section', { className: 'page-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'COMUNICAÇÃO'),
      h('h1', null, 'Mural de avisos'), h('p', null, role === 'resident' ? 'Informações importantes para viver bem em comunidade.' : 'Compartilhe informações importantes com os moradores.')),
    role === 'admin' && h('button', { className: 'button button-primary', onClick: () => openEditor() }, h(Plus, { size: 17 }), 'Criar aviso')),
    h('section', { className: 'notice-feature' }, h('div', { className: 'notice-feature-icon' }, h(Megaphone, { size: 20 })),
      h('div', null, h('span', { className: 'eyebrow' }, 'INFORMAÇÃO QUE APROXIMA'),
        h('strong', null, 'Uma comunidade bem informada vive em harmonia.'),
        h('p', null, 'Confira os comunicados publicados para o condomínio.')),
      h('div', { className: 'notice-feature-mark' }, 'H')),
    h('section', { className: 'notice-section' },
      h('div', { className: 'notice-tabs' }, ...tabs.map((item) => h('button', { className: tab === item ? 'active' : '', onClick: () => setTab(item), key: item },
        item, item === 'Rascunhos' && h('span', null, notices.filter((notice) => notice.status === 'Rascunho').length)))),
      h('div', { className: 'notice-grid' },
        ...visible.map((notice) => h('article', { className: 'notice-card', key: notice.id },
          h('div', { className: 'notice-card-meta' }, h('span', { className: 'notice-category' }, notice.category), role === 'admin' && h(StatusPill, { value: notice.status })),
          h('h2', null, notice.title), h('p', null, notice.body),
          h('div', { className: 'notice-card-footer' },
            h('div', { className: 'notice-author' }, h('span', { className: 'mini-avatar' }, 'H'),
              h('span', null, h('strong', null, notice.author || 'Administração'), h('small', null, notice.date))),
            role === 'admin' && h('div', { className: 'notice-actions' },
              h('button', { className: 'row-action', title: 'Editar aviso', 'aria-label': 'Editar aviso', onClick: () => openEditor(notice) }, h(Eye, { size: 15 })),
              h('button', { className: 'inline-action', onClick: () => onToggle(notice) }, notice.status === 'Publicado' ? 'Tirar do ar' : 'Publicar'),
              h('button', { className: 'row-action row-action-danger', title: 'Remover aviso', 'aria-label': 'Remover aviso', onClick: () => onDelete(notice) }, h(Trash2, { size: 15 })),
            ),
          ),
        )),
        !visible.length && h('div', { className: 'empty-state' }, h('strong', null, 'Nenhum aviso nesta categoria'), h('p', null, 'Quando houver novidades, elas aparecerão aqui.')),
      ),
    ),
    editorOpen && h('div', { className: 'modal-backdrop', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) setEditorOpen(false); } },
      h('section', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
        h('div', { className: 'modal-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'COMUNICAÇÃO'),
          h('h2', null, editing ? 'Editar aviso' : 'Criar aviso'), h('p', null, 'O aviso será salvo no sistema após confirmação.')),
        h('button', { className: 'icon-button', 'aria-label': 'Fechar', onClick: () => setEditorOpen(false) }, h(X, { size: 20 }))),
        h('form', { onSubmit: save }, h('div', { className: 'form-grid' },
          h('label', { className: 'form-field form-field-wide' }, h('span', null, 'Título do aviso *'), h('input', { required: true, value: title, onChange: (event) => setTitle(event.target.value), placeholder: 'Ex.: Manutenção preventiva dos elevadores' })),
          h('label', { className: 'form-field' }, h('span', null, 'Categoria'), h('select', { value: category, onChange: (event) => setCategory(event.target.value) }, ...['Informativo', 'Manutenção', 'Convivência', 'Espaços comuns', 'Segurança'].map((item) => h('option', { key: item }, item)))),
          h('label', { className: 'form-field form-field-wide' }, h('span', null, 'Conteúdo *'), h('textarea', { rows: 5, required: true, value: body, onChange: (event) => setBody(event.target.value), placeholder: 'Escreva os detalhes do aviso...' })),
        ), h('div', { className: 'modal-actions' }, h('button', { type: 'button', className: 'button button-quiet', onClick: () => setEditorOpen(false) }, 'Cancelar'),
          h('button', { type: 'submit', className: 'button button-primary', disabled: saving }, saving ? 'Salvando…' : 'Salvar rascunho'))),
      ),
    ),
  );
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: value.includes('T') ? 'short' : undefined }).format(date);
}

export function NotificationsPage({ role, items, onRead, onSend, onDelete }) {
  const [composer, setComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('Todos os moradores');
  const [sending, setSending] = useState(false);
  const unread = items.filter((item) => !item.read).length;
  const orderedItems = useMemo(() => [...items].sort((a, b) => Number(a.read) - Number(b.read)), [items]);
  const send = async (event) => {
    event.preventDefault(); setSending(true);
    const sent = await onSend(title, body, audience);
    setSending(false);
    if (sent) { setComposer(false); setTitle(''); setBody(''); }
  };

  return h('div', { className: 'page-stack list-page' },
    h('section', { className: 'page-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'COMUNICAÇÃO'),
      h('h1', null, 'Notificações'), h('p', null, 'Acompanhe os avisos enviados pelo condomínio.')),
    role === 'admin' && h('button', { className: 'button button-primary', onClick: () => setComposer(true) }, h(Send, { size: 16 }), 'Nova notificação')),
    h('section', { className: 'notification-summary' }, h('span', { className: 'notification-summary-icon' }, h(Bell, { size: 19 })),
      h('div', null, h('strong', null, unread ? `${unread} ${unread === 1 ? 'notificação não lida' : 'notificações não lidas'}` : 'Tudo em dia'),
        h('span', null, role === 'admin' ? 'Notificações registradas no sistema.' : 'As notificações são exibidas conforme o seu acesso.')),
      unread > 0 && h('span', { className: 'unread-counter' }, unread)),
    h('section', { className: 'notification-list' },
      ...orderedItems.map((item) => h('article', { className: `notification-card ${item.read ? 'notification-read' : 'notification-unread'}`, key: item.id, onClick: () => onRead(item) },
        h('span', { className: 'notification-icon' }, item.read ? h(CheckCheck, { size: 18 }) : h(Bell, { size: 18 })),
        h('div', { className: 'notification-copy' }, h('div', { className: 'notification-title-row' }, h('strong', null, item.title), !item.read && h('span', { className: 'unread-dot' })),
          h('p', null, item.body), h('div', { className: 'notification-meta' }, h('span', null, formatDate(item.date)), h('span', null, item.audience || 'Comunicado'))),
        h('div', { className: 'notification-actions' },
          !item.read && h('button', { className: 'row-action', title: 'Marcar como lida', 'aria-label': 'Marcar como lida', onClick: (event) => { event.stopPropagation(); onRead(item); } }, h(CheckCheck, { size: 16 })),
          h('button', { className: 'row-action row-action-danger', title: 'Remover notificação', 'aria-label': 'Remover notificação', onClick: (event) => { event.stopPropagation(); onDelete(item); } }, h(Trash2, { size: 16 })),
        ),
      )),
      !orderedItems.length && h('div', { className: 'empty-state' }, h('strong', null, 'Nenhuma notificação'), h('p', null, 'Quando houver comunicados, eles aparecerão aqui.')),
    ),
    composer && h('div', { className: 'modal-backdrop', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) setComposer(false); } },
      h('section', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' },
        h('div', { className: 'modal-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'COMUNICAÇÃO'),
          h('h2', null, 'Nova notificação'), h('p', null, 'O comunicado será registrado no sistema; nenhum provedor externo será acionado.')),
        h('button', { className: 'icon-button', 'aria-label': 'Fechar', onClick: () => setComposer(false) }, h(X, { size: 20 }))),
        h('form', { onSubmit: send }, h('div', { className: 'form-grid' },
          h('label', { className: 'form-field form-field-wide' }, h('span', null, 'Título *'), h('input', { required: true, value: title, onChange: (event) => setTitle(event.target.value), placeholder: 'Ex.: Aviso importante' })),
          h('label', { className: 'form-field' }, h('span', null, 'Público'), h('select', { value: audience, onChange: (event) => setAudience(event.target.value) }, ...['Todos os moradores', 'Moradores', 'Portaria', 'Administradores'].map((item) => h('option', { key: item }, item)))),
          h('label', { className: 'form-field form-field-wide' }, h('span', null, 'Mensagem *'), h('textarea', { rows: 5, required: true, value: body, onChange: (event) => setBody(event.target.value), placeholder: 'Escreva a mensagem...' })),
        ), h('div', { className: 'modal-actions' }, h('button', { type: 'button', className: 'button button-quiet', onClick: () => setComposer(false) }, 'Cancelar'),
          h('button', { type: 'submit', className: 'button button-primary', disabled: sending }, h(Send, { size: 15 }), sending ? 'Registrando…' : 'Registrar notificação'))),
      ),
    ),
  );
}
