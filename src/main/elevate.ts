import { spawn } from 'node:child_process'
import { app } from 'electron'

/** Single-quoted PowerShell literal. */
function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

/**
 * Starts a new, elevated copy of the app (Windows shows its UAC prompt) and
 * quits this one. The single-instance lock is released first so the elevated
 * copy can take it; if the user declines the prompt the lock is taken back and
 * this instance keeps running.
 *
 * Elevation is only needed for the built-in pktmon capture engine. The
 * elevated copy uses the same data folder and the same Windows account, so the
 * database and the saved router login are unchanged.
 */
export async function relaunchElevated(beforeQuit: () => Promise<void>): Promise<{ ok: boolean }> {
  const exe = process.execPath
  // In development the first argument is the app path for electron.exe.
  const args = process.argv.slice(1).filter((a) => a !== '')
  const argList = args.length > 0 ? ` -ArgumentList ${args.map(psQuote).join(',')}` : ''
  const command = `Start-Process -FilePath ${psQuote(exe)} -Verb RunAs${argList}`

  app.releaseSingleInstanceLock()
  const accepted = await new Promise<boolean>((resolve) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
      windowsHide: true,
      stdio: 'ignore'
    })
    child.once('error', () => resolve(false))
    // Start-Process returns non-zero when the UAC prompt is declined.
    child.once('exit', (code) => resolve(code === 0))
  })

  if (!accepted) {
    app.requestSingleInstanceLock()
    return { ok: false }
  }

  await beforeQuit()
  app.quit()
  return { ok: true }
}
