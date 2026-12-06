import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporaryRoot = realpathSync(tmpdir());
const scratch = mkdtempSync(path.join(temporaryRoot, 'smartq-tests-'));
const backend = path.join(scratch, 'backend');
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(?:GROQ_|FIREBASE_|FIRESTORE_|SMARTQ_|VERCEL|GOOGLE_APPLICATION_CREDENTIALS|AUTHORIZED_TEACHER_EMAIL|ADDITIONAL_TEACHER_EMAILS)/i.test(key)
));
env.SMARTQ_DATA_DIR = path.join(scratch, 'data');
env.NODE_PATH = path.join(root, 'node_modules');

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: scratch, env, stdio: 'inherit', ...options });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exitCode = 1;
}

try {
  const excluded = new Set(['node_modules', 'venv', 'data', 'uploads', '__pycache__', 'test_artifacts']);
  cpSync(path.join(root, 'backend'), backend, {
    recursive: true,
    filter: source => !excluded.has(path.basename(source)) && !path.basename(source).startsWith('.env'),
  });
  const suites = readdirSync(backend).filter(name =>
    /^test_.*_suite\.js$/.test(name)
  );
  for (const suite of suites) run(process.execPath, [path.join(backend, suite)]);
  run(process.execPath, ['--test', path.join(root, 'tests', 'documentAnalysis.test.js')]);
  if (process.argv.includes('--python')) {
    const configuredPython = process.env.PYTHON_BIN;
    const localPython = process.platform === 'win32'
      ? path.join(root, 'backend', 'venv', 'Scripts', 'python.exe')
      : path.join(root, 'backend', 'venv', 'bin', 'python');
    const probe = configuredPython ? null : spawnSync(localPython, ['--version']);
    const python = configuredPython || (probe?.status === 0 ? localPython : 'python');
    run(python, [path.join(backend, 'python', 'test_extractor.py')], { env: { ...env, PYTHONIOENCODING: 'utf8' } });
  }
} finally {
  if (path.dirname(realpathSync(scratch)) === temporaryRoot) rmSync(scratch, { recursive: true, force: true });
}
