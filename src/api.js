const API_URL = import.meta.env.VITE_API_URL || '/api';
let authToken = '';

export function setAuthToken(token) {
  authToken = token || '';
}

export function clearAuthToken() {
  authToken = '';
}

function errorMessage(payload) {
  if (typeof payload?.error === 'string') return payload.error;
  if (typeof payload?.detail === 'string') return payload.detail;
  if (Array.isArray(payload?.detail)) {
    return payload.detail.map((item) => item.msg || 'Campo inválido').join('; ');
  }
  if (payload?.detail && typeof payload.detail === 'object' && typeof payload.detail.message === 'string') {
    const fields = Array.isArray(payload.detail.fields) ? ` (${payload.detail.fields.join(', ')})` : '';
    return `${payload.detail.message}${fields}`;
  }
  return 'Não foi possível concluir a operação.';
}

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(errorMessage(payload));
  return payload;
}

export const login = (email, password) => request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email, password }),
});
export const changeOwnPassword = (data) => request('/auth/change-password', { method: 'POST', body: JSON.stringify(data) });
export const listAdministrators = () => request('/admins');
export const createAdministrator = (data) => request('/admins', { method: 'POST', body: JSON.stringify(data) });
export const updateAdministrator = (id, data) => request(`/admins/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(data) });
export const resetAdministratorPassword = (id, data) => request(`/admins/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: JSON.stringify(data) });
export const resetUserPassword = (id, data) => request(`/users/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: JSON.stringify(data) });
export const currentUser = () => request('/auth/me');
export const listModule = (module) => request(`/${encodeURIComponent(module)}`);
export const createModule = (module, data) => request(`/${encodeURIComponent(module)}`, {
  method: 'POST',
  body: JSON.stringify(data),
});
export const updateModule = (module, id, data) => request(`/${encodeURIComponent(module)}/${encodeURIComponent(id)}`, {
  method: 'PATCH',
  body: JSON.stringify(data),
});
export const updateStatus = (module, id, status) => request(`/${encodeURIComponent(module)}/${encodeURIComponent(id)}/status`, {
  method: 'PATCH',
  body: JSON.stringify({ status }),
});
export const markNotificationRead = (id) => request(`/notifications/${encodeURIComponent(id)}/read`, {
  method: 'PATCH',
});
export const deleteModule = (module, id) => request(`/${encodeURIComponent(module)}/${encodeURIComponent(id)}`, {
  method: 'DELETE',
});
