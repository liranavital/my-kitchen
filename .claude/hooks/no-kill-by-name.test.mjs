import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { isForbidden } from './no-kill-by-name.mjs';

const script = fileURLToPath(new URL('./no-kill-by-name.mjs', import.meta.url));
/** כמו ש-Claude Code מריץ אותו: הפקודה מגיעה ב-JSON, והתשובה היא קוד היציאה */
const hook = (input) => spawnSync(process.execPath, [script], { input, encoding: 'utf8' });

describe('עצירת תהליכים לפי שם נחסמת', () => {
  test.each([
    'taskkill /F /IM node.exe',
    'taskkill //F //PID 123',
    'cmd /c "taskkill /IM node.exe"',
    'cmd //c taskkill //IM node.exe',
    '& "C:\\Windows\\System32\\taskkill.exe" /IM node.exe',
    'npm run build && taskkill /IM node.exe',
    'echo hi\ntaskkill /IM node.exe',
    'start taskkill /IM node.exe',
    'Stop-Process -Name node -Force',
    'Stop-Process -Force -ProcessName node',
    'powershell -Command "Stop-Process -Name node"',
    'Get-Process node | Stop-Process -Force',
    'gps node | kill',
    '(Get-Process node).Kill()',
    'pkill -f vite',
    'sudo pkill node',
    'bash -c "pkill node"',
    'bash <<EOF\npkill node\nEOF',
    'killall node',
    'kill $(pgrep node)',
    'kill -9 `pidof node`',
    'pgrep node | xargs kill',
    'ps aux | grep node | awk "{print $2}" | xargs kill -9',
    'wmic process where name="node.exe" delete',
    // קודם מחפשים לפי שם, ואז עוצרים את כל מה שנמצא
    'Stop-Process -Id (Get-Process node).Id',
    '$ids=(Get-Process node).Id; Stop-Process -Id $ids -Force',
    '$p = Get-Process node; $p | Stop-Process',
    '$p = Get-Process node\nStop-Process -InputObject $p',
    '$p = Get-Process node; $p.Kill()',
    'Get-Process node | ForEach-Object { Stop-Process -Id $_.Id }',
    'for p in $(pgrep node); do kill $p; done',
    'for p in $(ps aux | grep node | cut -c1-9); do kill -9 "$p"; done',
    'while true; do pkill node; done',
  ])('%s', (command) => expect(isForbidden(command)).toBe(true));
});

describe('פקודות רגילות עוברות', () => {
  test.each([
    'npm run check',
    'kill 1234',
    'kill -9 $PID',
    'kill $!',
    'for p in 1 2; do kill "$p"; done',
    'Stop-Process -Id 1234 -Force',
    'Get-Process node',
    'tasklist',
    'pgrep node',
    'Get-Process node; Stop-Process -Id 1234',
    'pgrep node; kill 1234',
    'npm run preview & pid=$!; ps -p $pid; kill $pid',
    'pgrep node; kill $!',
    'ps aux | grep node',
    'grep -rn taskkill docs',
    'git log --grep=pkill',
    'git commit -m "hook שחוסם taskkill"',
    // טקסט שנכתב לקובץ או להודעה הוא לא פקודה
    "cat > notes.md <<'EOF'\ntaskkill /IM node.exe\nEOF\nnpm test",
    "git commit -F - <<'EOF'\npkill חסום\nEOF",
  ])('%s', (command) => expect(isForbidden(command)).toBe(false));
});

test('קוד יציאה 2 עוצר את הפקודה ומסביר למה, וקלט לא מובן לא עוצר עבודה', () => {
  const blocked = hook(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'taskkill /IM node.exe' } }));
  expect(blocked.status).toBe(2);
  expect(blocked.stderr).toContain('המחשב משותף');
  expect(hook(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' } }))).toMatchObject({ status: 0, stderr: '' });
  expect(hook('לא JSON')).toMatchObject({ status: 0, stderr: '' });
});
