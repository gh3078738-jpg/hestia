import { createElement as h } from 'react';
import { ArrowUpRight, Bell, CalendarDays, Clock3, Megaphone, Package, Users, Wrench } from 'lucide-react';

function countLabel(value) {
  return String(value).padStart(2, '0');
}

function shortDate(date) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date).replace('.', '').toUpperCase();
}

function relativeDate(value) {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return '';
  const minutes = Math.round((time - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }).format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }).format(hours, 'hour');
  return new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' }).format(Math.round(hours / 24), 'day');
}

function todayKey() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export default function DashboardPage({ role, user, records, onNavigate }) {
  const now = new Date();
  const hour = now.getHours();
  const salutation = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const name = user?.name?.split(' ')[0] || 'Bem-vindo';
  const line = role === 'admin'
    ? 'Veja os indicadores atuais do condomínio.'
    : role === 'porter' ? 'Aqui está o resumo atualizado da portaria.' : 'Um resumo da vida no seu condomínio, em um só lugar.';
  const reservationRows = (records.reservations || []).filter((item) => role !== 'resident' || item.resident_id === user?.id);
  const activeResidents = (records.residents || []).filter((item) => item.status === 'Ativo').length;
  const todaysReservations = reservationRows.filter((item) => item.date === todayKey() && item.status !== 'Cancelada').length;
  const activeVisitors = (records.visitors || []).filter((item) => item.status === 'Em andamento').length;
  const openMaintenance = (records.maintenance || []).filter((item) => !['Concluída', 'Encerrada'].includes(item.status)).length;
  const pendingPackages = (records.packages || []).filter((item) => item.status === 'Aguardando retirada').length;
  const unread = (records.notifications || []).filter((item) => !item.read).length;
  const publishedNotices = (records.notices || []).filter((item) => item.status === 'Publicado').length;
  const nextReservation = reservationRows
    .filter((item) => item.status !== 'Cancelada' && `${item.date}T${item.start_time || '00:00'}` >= `${todayKey()}T${String(hour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
    .sort((a, b) => `${a.date}T${a.start_time}`.localeCompare(`${b.date}T${b.start_time}`))[0];

  const cards = role === 'admin'
    ? [
      { label: 'Moradores ativos', value: countLabel(activeResidents), note: 'Cadastros ativos', icon: Users, tint: 'rose', link: 'residents' },
      { label: 'Reservas hoje', value: countLabel(todaysReservations), note: 'Espaços coletivos', icon: CalendarDays, tint: 'sage', link: 'reservations' },
      { label: 'Acessos em andamento', value: countLabel(activeVisitors), note: 'Visitantes na portaria', icon: Clock3, tint: 'sand', link: 'visitors' },
      { label: 'Pendências abertas', value: countLabel(openMaintenance), note: 'Manutenções registradas', icon: Wrench, tint: 'blue', link: 'maintenance' },
    ]
    : role === 'porter'
      ? [
        { label: 'Acessos em andamento', value: countLabel(activeVisitors), note: 'Visitantes na portaria', icon: Clock3, tint: 'rose', link: 'visitors' },
        { label: 'Encomendas aguardando', value: countLabel(pendingPackages), note: 'Aguardando retirada', icon: Package, tint: 'sage', link: 'packages' },
        { label: 'Manutenções abertas', value: countLabel(openMaintenance), note: 'Pendências registradas', icon: Wrench, tint: 'sand', link: 'maintenance' },
      ]
      : [
        { label: 'Próxima reserva', value: nextReservation ? nextReservation.date === todayKey() ? 'Hoje' : shortDate(new Date(`${nextReservation.date}T12:00:00`)) : '—', note: nextReservation ? `${nextReservation.space} · ${nextReservation.start_time}` : 'Nenhuma reserva futura', icon: CalendarDays, tint: 'rose', link: 'reservations' },
        { label: 'Não lidas', value: countLabel(unread), note: 'Notificações recebidas', icon: Bell, tint: 'sage', link: 'notifications' },
        { label: 'Avisos publicados', value: countLabel(publishedNotices), note: 'Confira o mural', icon: Megaphone, tint: 'sand', link: 'notices' },
      ];

  const activity = [];
  const addActivity = (items, getTitle, getDetail, getDate, icon, tone) => {
    for (const item of items || []) {
      const value = getDate(item);
      if (value) activity.push({ title: getTitle(item), detail: getDetail(item), date: value, icon, tone, key: item.id });
    }
  };
  if (role === 'resident') {
    addActivity(records.notifications, (item) => item.title, (item) => item.body, (item) => item.date, Bell, 'sage');
    addActivity(records.notices, (item) => item.title, (item) => item.category, (item) => item.date, Megaphone, 'sand');
    addActivity(reservationRows, (item) => `Reserva · ${item.space}`, (item) => `${item.date} · ${item.time}`, (item) => `${item.date}T${item.start_time || '00:00'}`, CalendarDays, 'rose');
  } else {
    addActivity(records.packages, (item) => 'Encomenda recebida', (item) => `${item.unit} · ${item.item}`, (item) => item.received, Package, 'sage');
    addActivity(records.visitors, (item) => `Acesso · ${item.name}`, (item) => `${item.unit} · ${item.status}`, (item) => item.arrival, Clock3, 'rose');
    addActivity(records.maintenance, (item) => item.title, (item) => item.unit || item.location, (item) => item.opened, Wrench, 'sand');
    addActivity(reservationRows, (item) => `Reserva · ${item.space}`, (item) => `${item.date} · ${item.time}`, (item) => `${item.date}T${item.start_time || '00:00'}`, CalendarDays, 'blue');
  }
  activity.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const recent = activity.slice(0, 4);

  const agenda = [];
  if (role !== 'resident') {
    for (const item of records.visitors || []) if (item.arrival?.startsWith(todayKey()) && item.status === 'Em andamento') agenda.push({ time: new Date(item.arrival).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), title: `Visita · ${item.unit}`, detail: `${item.name} · entrada em andamento`, tone: 'rose', date: item.arrival });
    for (const item of records.packages || []) if (item.received?.startsWith(todayKey()) && item.status === 'Aguardando retirada') agenda.push({ time: new Date(item.received).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), title: 'Encomenda recebida', detail: `${item.unit} · ${item.item}`, tone: 'sage', date: item.received });
  }
  for (const item of reservationRows) if (item.date === todayKey() && item.status !== 'Cancelada') agenda.push({ time: item.start_time || '', title: `${item.space} reservado`, detail: `${item.resident} · até ${item.end_time || ''}`, tone: 'amber', date: `${item.date}T${item.start_time || '00:00'}` });
  agenda.sort((a, b) => a.date.localeCompare(b.date));
  const agendaLink = role === 'porter' ? 'visitors' : 'reservations';
  const activityLink = role === 'resident' ? 'notifications' : 'visitors';
  const dateLabel = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(now);

  return h('div', { className: 'page-stack dashboard-page' },
    h('section', { className: 'welcome-banner' },
      h('div', { className: 'welcome-copy' }, h('span', { className: 'eyebrow' }, dateLabel.toLocaleUpperCase('pt-BR')),
        h('h1', null, salutation, ', ', name, ' ', h('span', { className: 'welcome-spark' }, '✳')),
        h('p', null, line),
        h('button', { className: 'text-link', onClick: () => onNavigate(role === 'resident' ? 'reservations' : 'visitors') }, 'Acompanhar rotina ', h(ArrowUpRight, { size: 16 })),
      ),
      h('div', { className: 'welcome-decoration', 'aria-hidden': 'true' }, h('div', { className: 'welcome-orb' }), h('div', { className: 'welcome-arch' }, h('div'), h('span')), h('div', { className: 'welcome-leaf leaf-a' }), h('div', { className: 'welcome-leaf leaf-b' })),
      h('div', { className: 'welcome-date' }, h('span', null, 'HOJE'), h('strong', null, String(now.getDate()).padStart(2, '0')), h('small', null, new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(now).replace('.', '').toUpperCase())),
    ),
    h('section', { className: 'metric-grid', 'aria-label': 'Indicadores do condomínio' }, ...cards.map(({ label, value, note, icon: Icon, tint, link }) => h('button', { className: 'metric-card', onClick: () => onNavigate(link), key: label },
      h('span', { className: `metric-icon metric-${tint}` }, h(Icon, { size: 18 })), h('span', { className: 'metric-label' }, label), h('strong', { className: 'metric-value' }, value),
      h('span', { className: 'metric-note' }, note, h(ArrowUpRight, { size: 13 })),
    ))),
    h('div', { className: 'dashboard-columns' },
      h('section', { className: 'panel-card activity-panel' },
        h('div', { className: 'section-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'ACONTECEU POR AQUI'), h('h2', null, 'Atividade recente')),
          h('button', { className: 'button button-quiet button-small', onClick: () => onNavigate(activityLink) }, 'Ver tudo ', h(ArrowUpRight, { size: 14 }))),
        recent.length ? h('div', { className: 'activity-list' }, ...recent.map(({ title, detail, date, icon: Icon, tone, key }) => h('div', { className: 'activity-item', key },
          h('div', { className: `activity-icon activity-${tone}` }, h(Icon, { size: 17 })),
          h('div', { className: 'activity-copy' }, h('strong', null, title), h('span', null, detail || 'Atualizado no sistema')),
          h('span', { className: 'activity-time' }, relativeDate(date)),
        ))) : h('div', { className: 'activity-empty' }, 'Ainda não há atividade registrada para este perfil.'),
        h('div', { className: 'activity-footer' }, h('span', { className: 'activity-live' }), 'Atualizado ao carregar os dados ', h('button', { onClick: () => onNavigate('notifications') }, 'Ver notificações ', h(ArrowUpRight, { size: 13 }))),
      ),
      h('section', { className: 'panel-card agenda-panel' },
        h('div', { className: 'section-heading' }, h('div', null, h('span', { className: 'eyebrow' }, 'AGENDA DE HOJE'), h('h2', null, 'Próximos momentos')),
          h('button', { className: 'icon-button subtle-icon', 'aria-label': 'Ver agenda', onClick: () => onNavigate(agendaLink) }, h(ArrowUpRight, { size: 17 }))),
        h('div', { className: 'agenda-date' }, h(CalendarDays, { size: 16 }), h('span', null, dateLabel), h('span', { className: 'agenda-count' }, `${agenda.length} ${agenda.length === 1 ? 'item' : 'itens'}`)),
        agenda.length ? h('div', { className: 'agenda-list' }, ...agenda.slice(0, 4).map((item, index) => h('div', { className: 'agenda-line', key: `${item.date}-${index}` },
          h('span', { className: 'agenda-hour' }, item.time), h('span', { className: `agenda-marker agenda-marker-${item.tone}` }),
          h('div', null, h('strong', null, item.title), h('small', null, item.detail)),
        ))) : h('div', { className: 'activity-empty' }, 'Nenhum compromisso registrado para hoje.'),
        h('button', { className: 'agenda-link', onClick: () => onNavigate(agendaLink) }, 'Abrir agenda ', h(ArrowUpRight, { size: 14 })),
      ),
    ),
    h('section', { className: 'calm-note' }, h('span', { className: 'calm-note-mark' }, '✳'),
      h('div', null, h('strong', null, 'Um condomínio bem cuidado começa com informação clara.'), h('span', null, 'Os indicadores refletem os registros disponíveis no seu perfil.')),
      h('button', { onClick: () => onNavigate(role === 'admin' ? 'notices' : role === 'resident' ? 'vehicles' : 'packages') }, 'Explorar módulos ', h(ArrowUpRight, { size: 14 })),
    ),
  );
}
