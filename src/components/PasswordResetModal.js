import { createElement as h, useState } from 'react';
import { KeyRound, X } from 'lucide-react';

export default function PasswordResetModal({ title = 'Redefinir senha', requireCurrent = false, onClose, onSubmit }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (password.length < 8) { setError('A nova senha deve ter pelo menos 8 caracteres.'); return; }
    if (password !== confirmation) { setError('A confirmação da senha não confere.'); return; }
    setBusy(true);
    try {
      const ok = await onSubmit({ ...(requireCurrent ? { current_password: currentPassword } : {}), password, password_confirmation: confirmation });
      if (ok) onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível redefinir a senha.'); }
    finally { setBusy(false); }
  };
  return h('div', { className: 'modal-backdrop', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget) onClose(); } },
    h('section', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'password-reset-title' },
      h('div', { className: 'modal-heading' },
        h('div', null, h('span', { className: 'eyebrow' }, 'SEGURANÇA DA CONTA'), h('h2', { id: 'password-reset-title' }, title), h('p', null, 'A senha atual não é exibida. Informe uma nova senha para o usuário.')),
        h('button', { className: 'icon-button', 'aria-label': 'Fechar', onClick: onClose }, h(X, { size: 20 })),
      ),
      h('form', { onSubmit: submit },
        h('div', { className: 'form-grid' },
          requireCurrent && h('label', { className: 'form-field' }, h('span', null, 'Senha atual *'), h('input', { type: 'password', autoComplete: 'current-password', required: true, value: currentPassword, onChange: (event) => setCurrentPassword(event.target.value) })),
          h('label', { className: 'form-field' }, h('span', null, 'Nova senha (mínimo 8 caracteres) *'), h('input', { type: 'password', autoComplete: 'new-password', minLength: 8, required: true, value: password, onChange: (event) => setPassword(event.target.value) })),
          h('label', { className: 'form-field' }, h('span', null, 'Confirmar nova senha *'), h('input', { type: 'password', autoComplete: 'new-password', minLength: 8, required: true, value: confirmation, onChange: (event) => setConfirmation(event.target.value) })),
        ),
        error && h('p', { className: 'form-error', role: 'alert' }, error),
        h('div', { className: 'modal-actions' }, h('button', { type: 'button', className: 'button button-quiet', onClick: onClose }, 'Cancelar'), h('button', { type: 'submit', className: 'button button-primary', disabled: busy }, h(KeyRound, { size: 16 }), busy ? 'Salvando…' : 'Redefinir senha')),
      ),
    ),
  );
}
