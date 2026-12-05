// Bildschirmhelligkeit + Umgebungslichtsensor (Windows), über einen dauerhaften PowerShell-Prozess
const { spawn } = require('child_process');

let ps = null, buf = '', waiting = [], chain = Promise.resolve();
const isWin = process.platform === 'win32';

const INIT = [
  '$ErrorActionPreference = "SilentlyContinue"',
  '$null = [Windows.Devices.Sensors.LightSensor,Windows.Devices.Sensors,ContentType=WindowsRuntime]',
  '$ls = [Windows.Devices.Sensors.LightSensor]::GetDefault()',
  'function Lux { $v = -1; if ($ls) { $r = $ls.GetCurrentReading(); if ($r) { $v = $r.IlluminanceInLux } }; [Console]::Out.WriteLine("R " + $v); [Console]::Out.Flush() }',
  'function SetB($b) { $ok = "0"; try { Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{Timeout=[uint32]1;Brightness=[byte]$b} | Out-Null; $ok = "1" } catch {}; [Console]::Out.WriteLine("R " + $ok); [Console]::Out.Flush() }'
];

function start() {
  if (!isWin || ps) return;
  ps = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', '-'], { windowsHide: true });
  ps.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('R ') && waiting.length) waiting.shift()(line.slice(2));
    }
  });
  ps.on('exit', () => { ps = null; waiting.forEach((w) => w(null)); waiting = []; });
  ps.stdin.write(INIT.join('\n') + '\n');
}

function cmd(line) {
  chain = chain.then(() => new Promise((res) => {
    if (!ps) start();
    if (!ps) return res(null);
    const t = setTimeout(() => { const k = waiting.indexOf(done); if (k >= 0) waiting.splice(k, 1); res(null); }, 5000);
    const done = (v) => { clearTimeout(t); res(v); };
    waiting.push(done);
    ps.stdin.write(line + '\n');
  }));
  return chain;
}

async function lux() {
  const v = await cmd('Lux');
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

let last = -1;
async function set(pct) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  if (p === last) return true;
  last = p;
  const v = await cmd(`SetB ${p}`);
  return v === '1';
}

function stop() { try { ps && ps.kill(); } catch (_) {} }

module.exports = { start, lux, set, stop, available: isWin };
