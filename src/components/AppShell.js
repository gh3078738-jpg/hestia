import { createElement as h, useState } from 'react';
import {
  Bell, Building2, CalendarDays, Car, DoorOpen, LayoutDashboard, Megaphone,
  Menu, Package, ShieldCheck, UserCog, Users, Wrench, X,
} from 'lucide-react';
import Brand from './Brand';

const roleLabels = { admin: 'Administrador', super_admin: 'Administrador principal', porter: 'Funcionário', resident: 'Morador' };

function groupsFor(role, isSuperAdmin) {
  if (role === 'admin') return [
    { label: 'Visão geral', items: [{ id: 'dashboard', label: 'Painel', icon: LayoutDashboard }] },
    { label: 'Condomínio', items: [
      { id: 'residents', label: 'Moradores', icon: Users },
      { id: 'units', label: 'Unidades', icon: Building2 },
      { id: 'blocks', label: 'Blocos', icon: Building2 },
      { id: 'employees', label: 'Funcionários', icon: UserCog },
      { id: 'spaces', label: 'Espaços coletivos', icon: DoorOpen },
      { id: 'accounts', label: 'Contas de usuário', icon: ShieldCheck },
    ] },
    { label: 'Operação', items: [
      { id: 'reservations', label: 'Reservas', icon: CalendarDays },
      { id: 'visitors', label: 'Visitantes e prestadores', icon: DoorOpen },
      { id: 'packages', label: 'Correspondências', icon: Package },
      { id: 'maintenance', label: 'Manutenções', icon: Wrench },
    ] },
    { label: 'Comunicação', items: [
      { id: 'notices', label: 'Mural de avisos', icon: Megaphone },
      { id: 'notifications', label: 'Notificações', icon: Bell },
    ] },
    ...(isSuperAdmin ? [{ label: 'Segurança', items: [{ id: 'administrators', label: 'Administradores', icon: ShieldCheck }] }] : []),
  ];
  if (role === 'porter') return [
    { label: 'Visão geral', items: [{ id: 'dashboard', label: 'Painel', icon: LayoutDashboard }] },
    { label: 'Portaria', items: [
      { id: 'visitors', label: 'Visitantes e prestadores', icon: DoorOpen },
      { id: 'packages', label: 'Correspondências', icon: Package },
      { id: 'maintenance', label: 'Manutenções', icon: Wrench },
    ] },
  ];
  return [{ label: 'Meu condomínio', items: [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { id: 'reservations', label: 'Reservar espaço', icon: CalendarDays },
    { id: 'notices', label: 'Mural de avisos', icon: Megaphone },
    { id: 'vehicles', label: 'Meus veículos', icon: Car },
    { id: 'notifications', label: 'Notificações', icon: Bell },
  ] }];
}

export default function AppShell({ role, user, activeView, onNavigate, onLogout, onChangePassword, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarProfileOpen, setSidebarProfileOpen] = useState(false);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const displayName = user?.name || roleLabels[role] || 'Usuário';
  const displayRole = roleLabels[role] || 'Usuário';
  const displayedRole = isSuperAdmin ? roleLabels.super_admin : displayRole;
  const activeLabel = groupsFor(role, isSuperAdmin).flatMap((group) => group.items).find((item) => item.id === activeView)?.label ?? 'Painel';
  const navigate = (view) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return h('div', { className: `app-shell role-${role}` },
    mobileOpen && h('button', { className: 'mobile-scrim', 'aria-label': 'Fechar menu', onClick: () => setMobileOpen(false) }),
    h('aside', { className: `sidebar ${mobileOpen ? 'sidebar-open' : ''}` },
      h('div', { className: 'sidebar-brand-row' },
        h(Brand),
        h('button', { className: 'icon-button mobile-close', 'aria-label': 'Fechar menu', onClick: () => setMobileOpen(false) }, h(X, { size: 19 })),
      ),
      h('div', { className: 'building-switcher' },
        h('span', { className: 'building-icon' }, h(Building2, { size: 17 })),
        h('span', { className: 'building-copy' }, h('strong', null, 'Meu condomínio'), h('small', null, 'Gestão Héstia')),
        h('span', { className: 'building-caret' }, '⌄'),
      ),
      h('nav', { className: 'side-nav', 'aria-label': 'Navegação principal' },
        groupsFor(role, isSuperAdmin).map((group) => h('div', { className: 'nav-group', key: group.label },
          group.label && h('div', { className: 'nav-group-label' }, group.label),
          group.items.map(({ id, label, icon: Icon }) => h('button', {
            className: `nav-item ${activeView === id ? 'nav-item-active' : ''}`,
            onClick: () => navigate(id), key: id,
          }, h(Icon, { size: 17, strokeWidth: 1.8 }), h('span', null, label))),
        )),
      ),
      h('div', { className: 'sidebar-bottom' },
        h('div', { className: 'demo-profile' },
          h('div', { className: 'profile-avatar' }, displayName.charAt(0).toLocaleUpperCase('pt-BR')),
          h('div', { className: 'profile-meta' }, h('strong', null, displayName), h('small', null, displayedRole)),
          h('button', { className: 'profile-more', 'aria-label': 'Opções da conta', onClick: () => setSidebarProfileOpen((value) => !value) }, h('span', null, '···')),
          sidebarProfileOpen && h('div', { className: 'profile-popover' },
            h('strong', null, displayedRole),
            h('small', null, user?.email || ''),
            h('button', { className: 'logout-button', onClick: () => { setSidebarProfileOpen(false); onChangePassword?.(); } }, 'Alterar senha'),
            h('button', { className: 'logout-button', onClick: onLogout }, 'Sair da conta'),
          ),
        ),
      ),
    ),
    h('div', { className: 'main-column' },
      h('header', { className: 'topbar' },
        h('button', { className: 'icon-button mobile-menu', 'aria-label': 'Abrir menu', onClick: () => setMobileOpen(true) }, h(Menu, { size: 20 })),
        h('div', { className: 'breadcrumb' }, h('span', null, 'Héstia'), h('span', { className: 'breadcrumb-separator' }, '/'), h('strong', null, activeLabel)),
        h('div', { className: 'topbar-actions' },
          role !== 'porter' && h('button', { className: 'icon-button top-notification', 'aria-label': 'Abrir notificações', onClick: () => navigate('notifications') }, h(Bell, { size: 18 })),
        ),
      ),
      h('main', { className: 'main-content' }, children),
      h('footer', { className: 'app-footer' },
        h('span', null, 'Héstia · Rotina em harmonia'),
        h('span', null, 'Gestão condominial'),
      ),
    ),
  );
}
