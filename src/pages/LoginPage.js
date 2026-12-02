import { createElement as h, useState } from 'react';
import { ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import Brand from '../components/Brand';

export default function LoginPage({ onEnter }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  return h('div', { className: 'login-screen login-reference' },
    h('section', { className: 'login-photo-panel' },
      h('div', { className: 'login-photo-overlay' }),
      h('div', { className: 'login-photo-brand' }, h(Brand)),
      h('div', { className: 'login-photo-copy' }, h('h1', null, 'Mais organização,', h('br'), 'segurança e tranquilidade'), h('p', null, 'para o seu condomínio.')),
      h('span', { className: 'login-photo-caption' }, 'GESTÃO RESIDENCIAL · HÉSTIA'),
    ),
    h('section', { className: 'login-form-panel' },
      h('div', { className: 'login-form-inner' },
        h('span', { className: 'eyebrow' }, 'BEM-VINDO DE VOLTA'),
        h('h2', null, 'Entre na sua conta'),
        h('p', { className: 'login-intro' }, 'Faça login para acessar o sistema Héstia.'),
        h('form', { onSubmit: async (event) => {
          event.preventDefault(); setError(''); setLoading(true);
          try { await onEnter(email, password); }
          catch (reason) { setError(reason instanceof Error ? reason.message : 'Não foi possível entrar.'); }
          finally { setLoading(false); }
        } },
          h('label', { className: 'form-field' }, h('span', null, 'Usuário ou e-mail'),
            h('div', { className: 'input-with-icon' }, h(Mail, { size: 16 }), h('input', { type: 'text', autoComplete: 'username', value: email, onChange: (event) => setEmail(event.target.value), required: true }))),
          h('label', { className: 'form-field' }, h('span', null, 'Senha'),
            h('div', { className: 'input-with-icon' }, h(LockKeyhole, { size: 16 }), h('input', { type: 'password', autoComplete: 'current-password', value: password, onChange: (event) => setPassword(event.target.value), required: true }))),
          error && h('p', { className: 'form-error', role: 'alert' }, error),
          h('button', { className: 'button button-primary login-submit', type: 'submit', disabled: loading }, loading ? 'Entrando…' : 'Entrar', !loading && h(ArrowRight, { size: 17 })),
        ),
        h('div', { className: 'login-note' }, h('span', { className: 'demo-dot' }), ' Acesso protegido · dados persistentes'),
      ),
      h('div', { className: 'login-form-footer' }, h(Brand), ' ', h('span', null, 'Gestão de condomínios')),
    ),
  );
}
