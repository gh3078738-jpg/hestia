import { createElement as h, Fragment, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import AppShell from './components/AppShell';
import ConfirmDialog from './components/ConfirmDialog';
import RecordModal from './components/RecordModal';
import PasswordResetModal from './components/PasswordResetModal';
import { moduleConfig } from './data/mockData';
import CrudPage from './pages/CrudPage';
import DashboardPage from './pages/DashboardPage';
import AdministratorsPage from './pages/AdministratorsPage';
import LoginPage from './pages/LoginPage';
import { NoticesPage, NotificationsPage, ReservationsPage } from './pages/SpecialPages';
import {
  clearAuthToken,
  changeOwnPassword,
  createAdministrator,
  createModule,
  currentUser as fetchCurrentUser,
  deleteModule,
  listModule,
  listAdministrators,
  login,
  markNotificationRead,
  resetAdministratorPassword,
  resetUserPassword,
  setAuthToken,
  updateModule,
  updateAdministrator,
  updateStatus as updateModuleStatus,
} from './api';

const roleMap = { ADMIN: 'admin', SUPER_ADMIN: 'admin', PORTER: 'porter', RESIDENT: 'resident' };
const emptyRecords = () => Object.fromEntries(Object.keys(moduleConfig).map((key) => [key, []]));
const apiStatus = {
  Ativo: 'ACTIVE', Ativa: 'ACTIVE', Inativo: 'INACTIVE', Inativa: 'INACTIVE', Bloqueada: 'INACTIVE',
  Ocupada: 'ACTIVE', Disponível: 'ACTIVE', Confirmada: 'CONFIRMED', Pendente: 'PENDING',
  Cancelada: 'CANCELLED', 'Em andamento': 'IN_PROGRESS', Encerrada: 'CLOSED',
  'Aguardando retirada': 'WAITING', Retirada: 'PICKED_UP', Aberta: 'OPEN',
  Concluída: 'DONE', Publicado: 'PUBLISHED', Rascunho: 'DRAFT',
};

function labelForUnit(unit) {
  return `${unit.block} · ${unit.number ?? unit.unit}`;
}

function unitIdFor(label, records, user) {
  if (!label || label === 'Área comum') return undefined;
  const known = [
    ...(records.units || []).map((unit) => ({ id: unit.id, label: `${unit.block} · ${unit.unit}` })),
    ...(user?.units || []).map((unit) => ({ id: unit.id, label: labelForUnit(unit) })),
  ];
  const match = known.find((unit) => unit.label === label || unit.label.endsWith(`· ${label}`) || label === unit.label.split(' · ').at(-1));
  return match?.id;
}

function toApiPayload(moduleId, values, records, user) {
  const data = { ...values };
  delete data.id;
  if (data.status) data.status = apiStatus[data.status] || data.status;
  if (moduleId === 'accounts') {
    data.role = data.role || ({ Administrador: 'ADMIN', Porteiro: 'PORTER', Morador: 'RESIDENT' })[data.profile];
    delete data.profile;
  }
  if (moduleId === 'units') {
    data.number = data.number || data.unit;
    data.block = data.block || data.block_name;
    const block = (records.blocks || []).find((item) => item.name === data.block);
    if (block) data.block_id = block.id;
    if ('resident' in data) {
      const resident = (records.residents || []).find((item) => item.name === data.resident);
      data.resident_id = resident ? (resident.user_id || resident.id) : null;
    }
    delete data.resident;
    delete data.unit;
  }
  if (moduleId === 'blocks') delete data.status;
  if (moduleId === 'residents') {
    data.unit_id = unitIdFor(data.unit, records, user) || data.unit_id;
    delete data.unit;
    delete data.status;
  }
  if (moduleId === 'spaces') {
    if (data.capacity !== '' && data.capacity != null) data.capacity = Number.parseInt(String(data.capacity).replace(/\D/g, ''), 10) || null;
  }
  if (moduleId === 'reservations') {
    if (data.unit && !data.unit_id) data.unit_id = unitIdFor(data.unit, records, user);
    delete data.unit;
    if (!data.unit_id && user?.role === 'RESIDENT' && user.units?.length === 1) data.unit_id = user.units[0].id;
    if (!data.space_id && data.space) {
      const space = (records.spaces || []).find((row) => row.name === data.space);
      if (space) data.space_id = space.id;
    }
    const resident = (records.residents || []).find((row) => row.name === data.resident);
    if (resident) data.resident_id = resident.user_id || resident.id;
    if (user?.role === 'RESIDENT') {
      data.resident_id = user.id;
      delete data.resident;
    }
    if (user?.role === 'RESIDENT' || !data.status) delete data.status;
  }
  if (['visitors', 'packages', 'maintenance', 'vehicles'].includes(moduleId)) {
    if (data.unit && data.unit !== 'Área comum') data.unit_id = unitIdFor(data.unit, records, user) || data.unit_id;
    delete data.unit;
  }
  if (moduleId === 'packages') {
    data.recipient = data.recipient ?? data.resident;
    delete data.resident;
    delete data.received;
    delete data.status;
  }
  if (moduleId === 'visitors') {
    delete data.arrival;
    delete data.status;
  }
  if (moduleId === 'maintenance') {
    delete data.opened;
    delete data.status;
    if (!data.unit_id) delete data.unit_id;
  }
  if (moduleId === 'vehicles' && !data.unit_id && user?.units?.length === 1) data.unit_id = user.units[0].id;
  return data;
}

function patchPayload(moduleId, data) {
  const allowed = {
    accounts: ['name', 'email'],
    blocks: ['name', 'address', 'description', 'units_count'],
    units: ['number', 'resident_id', 'block_id'],
    employees: ['name', 'email', 'position', 'phone', 'password', 'password_confirmation'],
    residents: ['name', 'email', 'phone', 'cpf'],
    spaces: ['name', 'description', 'capacity', 'location'],
    visitors: ['name', 'kind', 'unit_id'],
    packages: ['item', 'recipient', 'unit_id'],
    maintenance: ['title', 'description', 'location', 'unit_id'],
    vehicles: ['plate', 'brand', 'model', 'color', 'unit_id'],
    notices: ['title', 'body', 'category'],
  }[moduleId] || [];
  const patch = {};
  for (const key of allowed) if (data[key] !== undefined) patch[key] = data[key];
  if (moduleId === 'blocks' && data.units !== undefined) patch.units_count = Number(data.units);
  return patch;
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [role, setRole] = useState('admin');
  const [user, setUser] = useState(null);
  const [activeView, setActiveView] = useState('dashboard');
  const [records, setRecords] = useState(emptyRecords);
  const [notices, setNotices] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [administrators, setAdministrators] = useState([]);
  const [recordModal, setRecordModal] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => current === message ? '' : current), 3200);
  };

  const moduleIdsForRole = (profile) => profile === 'admin'
    ? ['accounts', 'blocks', 'units', 'employees', 'residents', 'spaces', 'reservations', 'visitors', 'packages', 'maintenance', 'vehicles', 'notices', 'notifications']
    : profile === 'porter'
      ? ['visitors', 'packages', 'maintenance', 'units']
      : ['reservations', 'vehicles', 'notices', 'notifications', 'spaces'];
  const relatedModules = (moduleId) => ['units', 'residents', 'accounts'].includes(moduleId)
    ? ['units', 'residents', ...(moduleId === 'accounts' ? ['accounts'] : [])]
    : [moduleId];

  const refreshModules = async (moduleIds) => {
    const entries = await Promise.all(moduleIds.map(async (moduleId) => [moduleId, (await listModule(moduleId)).data || []]));
    const byModule = Object.fromEntries(entries);
    setRecords((current) => ({ ...current, ...byModule }));
    if (byModule.notices) setNotices(byModule.notices);
    if (byModule.notifications) setNotifications(byModule.notifications);
    return byModule;
  };

  const enter = async (email, password) => {
    const response = await login(email, password);
    setAuthToken(response.token);
    const identity = response.user || (await fetchCurrentUser()).user;
    const profile = roleMap[identity.role];
    if (!profile) {
      clearAuthToken();
      throw new Error('Perfil de usuário não reconhecido.');
    }
    setUser(identity);
    setRole(profile);
    setActiveView('dashboard');
    setLoggedIn(true);
  };

  useEffect(() => {
    if (!loggedIn) return undefined;
    let active = true;
    const ids = moduleIdsForRole(role);
    Promise.all(ids.map(async (moduleId) => [moduleId, (await listModule(moduleId)).data || []]))
      .then((entries) => {
        if (!active) return;
        const byModule = Object.fromEntries(entries);
        setRecords((current) => ({ ...current, ...byModule }));
        if (byModule.notices) setNotices(byModule.notices);
        if (byModule.notifications) setNotifications(byModule.notifications);
      })
      .catch((reason) => showToast(reason instanceof Error ? reason.message : 'Não foi possível carregar os dados do servidor.'));
    if (user?.role === 'SUPER_ADMIN') {
      listAdministrators().then((response) => { if (active) setAdministrators(response.data || []); })
        .catch((reason) => showToast(reason instanceof Error ? reason.message : 'Não foi possível carregar administradores.'));
    }
    return () => { active = false; };
  }, [loggedIn, role, user?.role]);

  const roleAccess = {
    admin: ['dashboard', 'accounts', 'blocks', 'units', 'employees', 'residents', 'spaces', 'reservations', 'visitors', 'packages', 'maintenance', 'notices', 'notifications'],
    porter: ['dashboard', 'visitors', 'packages', 'maintenance'],
    resident: ['dashboard', 'reservations', 'notices', 'vehicles', 'notifications'],
  };

  const navigate = (view) => {
    if (view === 'administrators' && user?.role === 'SUPER_ADMIN') setActiveView(view);
    else if (roleAccess[role]?.includes(view)) setActiveView(view);
    else showToast('Este módulo não está disponível para o seu perfil.');
  };

  const logout = () => {
    clearAuthToken();
    setLoggedIn(false);
    setUser(null);
    setRole('admin');
    setActiveView('dashboard');
    setRecords(emptyRecords());
    setNotices([]);
    setNotifications([]);
    setAdministrators([]);
    setResetTarget(null);
  };

  const unitForCurrentUser = user?.units?.[0] ? labelForUnit(user.units[0]) : '';
  const openCreate = (moduleId, date) => setRecordModal({
    moduleId,
    mode: 'create',
    row: moduleId === 'reservations' && role === 'resident'
      ? { date: date || '' }
      : moduleId === 'reservations' ? { date: date || '' }
      : moduleId === 'vehicles' && role === 'resident' ? { unit: unitForCurrentUser } : undefined,
  });
  const openEdit = (moduleId, row) => setRecordModal({ moduleId, mode: 'edit', row });
  const openView = (moduleId, row) => setRecordModal({ moduleId, mode: 'view', row });

  const saveRecord = async (values) => {
    if (!recordModal) return;
    const { moduleId, mode, row } = recordModal;
    const payload = toApiPayload(moduleId, values, records, user);
    try {
      if (mode === 'create') await createModule(moduleId, payload);
      else {
        const patch = patchPayload(moduleId, payload);
        if (!Object.keys(patch).length) throw new Error('Este registro não possui campos editáveis neste fluxo.');
        await updateModule(moduleId, row.id, patch);
      }
      await refreshModules(relatedModules(moduleId));
      setRecordModal(null);
      showToast(mode === 'create' ? 'Cadastro salvo no sistema.' : 'Alterações salvas no sistema.');
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível salvar este registro.');
    }
  };

  const reloadAdministrators = async () => {
    const response = await listAdministrators();
    setAdministrators(response.data || []);
  };

  const addAdministrator = async (payload) => {
    try {
      await createAdministrator(payload);
      await reloadAdministrators();
      showToast('Administrador cadastrado com sucesso.');
      return true;
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível cadastrar o administrador.');
      return false;
    }
  };

  const editAdministrator = async (id, payload) => {
    try {
      await updateAdministrator(id, payload);
      await reloadAdministrators();
      showToast('Dados do administrador atualizados.');
      return true;
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível atualizar o administrador.');
      return false;
    }
  };

  const toggleAdministrator = (row) => setConfirm({
    title: row.status === 'ACTIVE' ? 'Desativar administrador?' : 'Reativar administrador?',
    description: row.status === 'ACTIVE' ? `A conta de ${row.name} não poderá mais entrar no sistema.` : `A conta de ${row.name} voltará a ter acesso administrativo.`,
    confirmLabel: row.status === 'ACTIVE' ? 'Desativar' : 'Reativar',
    action: async () => {
      try {
        await updateAdministrator(row.id, { status: row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' });
        await reloadAdministrators();
        setConfirm(null);
        showToast('Situação do administrador atualizada.');
      } catch (reason) {
        setConfirm(null);
        showToast(reason instanceof Error ? reason.message : 'Não foi possível atualizar o administrador.');
      }
    },
  });

  const submitPasswordReset = async (credentials) => {
    if (!resetTarget) return false;
    try {
      if (resetTarget.kind === 'self') {
        await changeOwnPassword(credentials);
        const refreshedSession = await login(user.email, credentials.password);
        setAuthToken(refreshedSession.token);
      }
      else if (resetTarget.kind === 'admin') await resetAdministratorPassword(resetTarget.row.id, credentials);
      else await resetUserPassword(resetTarget.row.user_id, credentials);
      setResetTarget(null);
      showToast('Senha redefinida com sucesso.');
      return true;
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível redefinir a senha.');
      return false;
    }
  };

  const updateStatus = (moduleId, row, statusValue) => {
    const actionLabel = moduleId === 'visitors' ? 'Registrar saída' : moduleId === 'packages' ? 'Registrar retirada' : moduleId === 'reservations' ? 'Cancelar reserva' : 'Atualizar situação';
    const subject = row.name ?? row.item ?? row.title ?? row.space ?? 'este registro';
    const description = moduleId === 'visitors'
      ? `A saída de ${subject} será registrada no sistema.`
      : moduleId === 'packages'
        ? `A retirada de “${subject}” será registrada para a unidade ${row.unit ?? 'informada'}.`
        : moduleId === 'reservations'
          ? `A reserva de ${row.space ?? 'espaço coletivo'} em ${row.date ?? 'data selecionada'} será cancelada.`
          : `A situação de “${subject}” será atualizada no sistema.`;
    setConfirm({
      title: `${actionLabel}?`, description, confirmLabel: actionLabel,
      action: async () => {
        try {
          await updateModuleStatus(moduleId, row.id, statusValue);
          await refreshModules(relatedModules(moduleId));
          setConfirm(null);
          showToast('Alteração registrada no sistema.');
        } catch (reason) {
          setConfirm(null);
          showToast(reason instanceof Error ? reason.message : 'Não foi possível atualizar o registro.');
        }
      },
    });
  };

  const deleteRecord = (moduleId, row) => {
    const logicalModules = ['accounts', 'blocks', 'units', 'employees', 'residents', 'spaces'];
    const logical = logicalModules.includes(moduleId);
    const label = row.name ?? row.unit ?? row.title ?? row.item ?? 'registro';
    setConfirm({
      title: logical ? 'Inativar registro?' : 'Remover registro?',
      description: logical ? `“${label}” será inativado no sistema.` : `“${label}” será removido do sistema.`,
      confirmLabel: logical ? 'Inativar registro' : 'Remover registro',
      action: async () => {
        try {
          await deleteModule(moduleId, row.id);
          await refreshModules(relatedModules(moduleId));
          setConfirm(null);
          showToast(logical ? 'Registro inativado no sistema.' : 'Registro removido do sistema.');
        } catch (reason) {
          setConfirm(null);
          showToast(reason instanceof Error ? reason.message : 'Não foi possível remover o registro.');
        }
      },
    });
  };

  const saveNotice = async (values, id) => {
    try {
      const fields = { title: values.title, body: values.body, category: values.category };
      if (id) await updateModule('notices', id, fields);
      else await createModule('notices', { ...fields, status: apiStatus[values.status] || 'DRAFT' });
      await refreshModules(['notices']);
      showToast(id ? 'Aviso atualizado no sistema.' : 'Rascunho salvo no sistema.');
      return true;
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível salvar o aviso.');
      return false;
    }
  };

  const toggleNotice = (notice) => {
    const nextStatus = notice.status === 'Publicado' ? 'Rascunho' : 'Publicado';
    setConfirm({
      title: nextStatus === 'Publicado' ? 'Publicar este aviso?' : 'Tirar aviso do mural?',
      description: `“${notice.title}” terá a situação alterada no sistema.`,
      confirmLabel: nextStatus === 'Publicado' ? 'Publicar aviso' : 'Tirar do mural',
      action: async () => {
        try {
          await updateModuleStatus('notices', notice.id, nextStatus);
          await refreshModules(['notices']);
          setConfirm(null);
          showToast(nextStatus === 'Publicado' ? 'Aviso publicado.' : 'Aviso movido para rascunhos.');
        } catch (reason) {
          setConfirm(null);
          showToast(reason instanceof Error ? reason.message : 'Não foi possível alterar o aviso.');
        }
      },
    });
  };

  const deleteNotice = (notice) => setConfirm({
    title: 'Remover aviso?', description: `“${notice.title}” será removido do sistema.`,
    confirmLabel: 'Remover aviso',
    action: async () => {
      try {
        await deleteModule('notices', notice.id);
        await refreshModules(['notices']);
        setConfirm(null);
        showToast('Aviso removido.');
      } catch (reason) {
        setConfirm(null);
        showToast(reason instanceof Error ? reason.message : 'Não foi possível remover o aviso.');
      }
    },
  });

  const sendNotification = async (title, body, audience) => {
    try {
      await createModule('notifications', { title, body, audience });
      await refreshModules(['notifications']);
      showToast('Notificação registrada no sistema; nenhum serviço externo foi acionado.');
      return true;
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível registrar a notificação.');
      return false;
    }
  };

  const deleteNotification = (item) => setConfirm({
    title: 'Apagar notificação?', description: `“${item.title}” será removida da caixa de entrada.`,
    confirmLabel: 'Apagar notificação',
    action: async () => {
      try {
        await deleteModule('notifications', item.id);
        await refreshModules(['notifications']);
        setConfirm(null);
        showToast('Notificação removida.');
      } catch (reason) {
        setConfirm(null);
        showToast(reason instanceof Error ? reason.message : 'Não foi possível remover a notificação.');
      }
    },
  });

  const markRead = async (item) => {
    if (item.read) return;
    try {
      await markNotificationRead(item.id);
      await refreshModules(['notifications']);
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Não foi possível atualizar a notificação.');
    }
  };

  const currentRows = useMemo(() => activeView in records ? records[activeView] : [], [activeView, records]);
  const visibleReservations = role === 'resident'
    ? records.reservations.map((row) => row.resident_id && row.resident_id === user?.id ? row : { ...row, resident: 'Horário ocupado' })
    : records.reservations;

  if (!loggedIn) return h(LoginPage, { onEnter: enter });

  const page = activeView === 'dashboard'
    ? h(DashboardPage, { role, user, records, onNavigate: navigate })
    : activeView === 'reservations'
      ? h(ReservationsPage, {
        rows: visibleReservations, role,
        onCreate: (date) => openCreate('reservations', date),
        onView: (row) => openView('reservations', row),
        onCancel: (row) => updateStatus('reservations', row, 'Cancelada'),
      })
      : activeView === 'notices'
        ? h(NoticesPage, { role, notices, onSave: saveNotice, onToggle: toggleNotice, onDelete: deleteNotice })
      : activeView === 'notifications'
          ? h(NotificationsPage, { role, items: notifications, onRead: markRead, onSend: sendNotification, onDelete: deleteNotification })
          : activeView === 'administrators' && user?.role === 'SUPER_ADMIN'
            ? h(AdministratorsPage, {
              rows: administrators,
              onCreate: addAdministrator,
              onEdit: editAdministrator,
              onToggle: toggleAdministrator,
              onReset: (row) => setResetTarget({ kind: 'admin', row }),
            })
          : activeView in moduleConfig
            ? h(CrudPage, {
              moduleId: activeView, config: moduleConfig[activeView], rows: currentRows, role,
              onCreate: () => openCreate(activeView),
              onView: (row) => openView(activeView, row),
              onEdit: (row) => openEdit(activeView, row),
              onDelete: (row) => deleteRecord(activeView, row),
              onTransition: (row, value) => updateStatus(activeView, row, value),
              onResetPassword: (row) => setResetTarget({ kind: 'user', row }),
            })
            : null;

  return h(Fragment, null,
    h(AppShell, { role, user, activeView, onNavigate: navigate, onLogout: logout, onChangePassword: () => setResetTarget({ kind: 'self', row: user }) }, page),
    recordModal && h(RecordModal, {
      moduleId: recordModal.moduleId, role, mode: recordModal.mode, row: recordModal.row, records, user,
      onClose: () => setRecordModal(null), onSave: saveRecord,
    }),
    resetTarget && h(PasswordResetModal, {
      title: resetTarget.kind === 'self' ? 'Alterar minha senha' : `Redefinir senha · ${resetTarget.row.name}`,
      requireCurrent: resetTarget.kind === 'self',
      onClose: () => setResetTarget(null), onSubmit: submitPasswordReset,
    }),
    confirm && h(ConfirmDialog, {
      title: confirm.title, description: confirm.description, confirmLabel: confirm.confirmLabel,
      onCancel: () => setConfirm(null), onConfirm: confirm.action,
    }),
    toast && h('div', { className: 'toast-message', role: 'status' },
      h(CheckCircle2, { size: 18 }), h('span', null, toast),
      h('button', { 'aria-label': 'Fechar notificação', onClick: () => setToast('') }, h(X, { size: 15 })),
    ),
  );
}
