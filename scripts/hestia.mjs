// Utilitário de execução multiplataforma (Windows 10/11, Linux, macOS) do backend Python.
// Uso: node scripts/hestia.mjs <setup|api|migrate|test|admin|backup>
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backend = path.join(root, 'backend');
const isWin = process.platform === 'win32';
const venvDir = path.join(backend, '.venv');
const venvBin = (name) => path.join(venvDir, isWin ? 'Scripts' : 'bin', isWin ? `${name}.exe` : name);
const venvPython = venvBin('python');

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: backend, stdio: 'inherit', ...opts });
  if (r.error) { console.error(`Falha ao executar ${cmd}: ${r.error.message}`); process.exit(1); }
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function findPython() {
  const candidates = isWin ? [['py', ['-3']], ['python', []], ['python3', []]] : [['python3', []], ['python', []]];
  for (const [cmd, pre] of candidates) {
    const r = spawnSync(cmd, [...pre, '-c', 'import sys; print(sys.version_info >= (3, 11))'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim() === 'True') return [cmd, pre];
  }
  console.error('Python 3.11 ou superior não encontrado. Instale em https://www.python.org/downloads/ e marque "Add python.exe to PATH".');
  process.exit(1);
}

function requireVenv() {
  if (!existsSync(venvPython)) { console.error('Ambiente Python ausente. Execute primeiro: pnpm setup:api'); process.exit(1); }
}

function ensureEnv() {
  const envPath = path.join(backend, '.env');
  if (existsSync(envPath)) { console.log('backend/.env já existe; mantido sem alterações.'); return; }
  const example = readFileSync(path.join(root, '.env.example'), 'utf8');
  const secret = randomBytes(48).toString('base64url');
  writeFileSync(envPath, example.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`), { mode: 0o600 });
  console.log('backend/.env criado com um JWT_SECRET aleatório. Não compartilhe este arquivo.');
}

const commands = {
  setup() {
    const [py, pre] = findPython();
    if (!existsSync(venvPython)) run(py, [...pre, '-m', 'venv', '.venv']);
    run(venvPython, ['-m', 'pip', 'install', '--upgrade', 'pip']);
    run(venvPython, ['-m', 'pip', 'install', '-e', '.[test]']);
    ensureEnv();
    run(venvPython, ['-m', 'app.cli', 'bootstrap']);
    console.log('\nSetup concluído. Próximos passos: pnpm dev:api e, em outro terminal, pnpm dev');
  },
  api() { requireVenv(); run(venvBin('uvicorn'), ['app.main:app', '--reload', '--host', '127.0.0.1', '--port', '4000']); },
  migrate() { requireVenv(); run(venvBin('alembic'), ['upgrade', 'head']); },
  test() { requireVenv(); run(venvPython, ['-m', 'pytest']); },
  backup() { requireVenv(); run(venvPython, ['-m', 'app.cli', 'backup']); },
};

const name = process.argv[2];
if (!commands[name]) { console.error(`Comando inválido. Use: ${Object.keys(commands).join(', ')}`); process.exit(2); }
commands[name]();
