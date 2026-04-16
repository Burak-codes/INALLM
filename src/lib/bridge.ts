import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

interface BridgeConfig {
  ahkExePath: string;
  ahkScriptPath: string;
}

interface BridgeResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  logContent?: string;
}

/**
 * Resolve the AutoHotkey executable path.
 * Priority: AHK_EXE_PATH env → PATH lookup → common install locations.
 */
async function resolveAhkExe(): Promise<string> {
  // 1. Environment variable
  const envPath = process.env.AHK_EXE_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }

  // 2. Try PATH (where autohotkey)
  try {
    const { stdout } = await execAsync('where AutoHotkey64.exe 2>nul || where AutoHotkey.exe 2>nul');
    const resolved = stdout.trim().split('\n')[0]?.trim();
    if (resolved && fs.existsSync(resolved)) {
      return resolved;
    }
  } catch {
    // Not in PATH
  }

  // 3. Common install locations
  const commonPaths = [
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'AutoHotkey', 'v2', 'AutoHotkey64.exe'),
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'AutoHotkey', 'v2', 'AutoHotkey.exe'),
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'AutoHotkey', 'AutoHotkey64.exe'),
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'AutoHotkey', 'AutoHotkey.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'AutoHotkey', 'v2', 'AutoHotkey64.exe'),
  ];

  for (const p of commonPaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }

  throw new Error(
    'AutoHotkey not found. Set AHK_EXE_PATH in .env.local or install AutoHotkey v2 and add it to PATH.'
  );
}

/**
 * Resolve the AHK bridge script path.
 * Priority: AHK_SCRIPT_PATH env → default project path.
 */
function resolveAhkScript(): string {
  const envPath = process.env.AHK_SCRIPT_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }

  // Default: project root/tools/bridge/inallm_bridge.ahk
  const projectRoot = process.cwd();
  const defaultPath = path.join(projectRoot, 'tools', 'bridge', 'inallm_bridge.ahk');
  if (fs.existsSync(defaultPath)) {
    return defaultPath;
  }

  throw new Error(
    'AHK bridge script not found. Set AHK_SCRIPT_PATH in .env.local or ensure tools/bridge/inallm_bridge.ahk exists.'
  );
}

/**
 * Get resolved bridge config.
 */
export async function getBridgeConfig(): Promise<BridgeConfig> {
  const ahkExePath = await resolveAhkExe();
  const ahkScriptPath = resolveAhkScript();
  return { ahkExePath, ahkScriptPath };
}

/**
 * Write the prompt to a temp file for the AHK script to read.
 */
function writeTempPrompt(prompt: string): string {
  const tempDir = os.tmpdir();
  const tempFile = path.join(tempDir, 'inallm_bridge_prompt.txt');
  fs.writeFileSync(tempFile, prompt, 'utf-8');
  return tempFile;
}

/**
 * Read the bridge log file if it exists.
 */
function readBridgeLog(): string | undefined {
  const tempDir = os.tmpdir();
  const logFile = path.join(tempDir, 'inallm_bridge.log');
  try {
    if (fs.existsSync(logFile)) {
      return fs.readFileSync(logFile, 'utf-8');
    }
  } catch {
    // Log read failed, not critical
  }
  return undefined;
}

/**
 * Run AHK bridge in --check mode to verify VS Code / AntiGravity is accessible.
 */
export async function bridgeCheck(): Promise<BridgeResult> {
  const config = await getBridgeConfig();
  try {
    const { stdout, stderr } = await execAsync(
      `"${config.ahkExePath}" "${config.ahkScriptPath}" --check`,
      { timeout: 10000 }
    );
    return { success: true, exitCode: 0, stdout, stderr, logContent: readBridgeLog() };
  } catch (err) {
    const error = err as { code?: number; stdout?: string; stderr?: string };
    return {
      success: false,
      exitCode: error.code ?? 1,
      stdout: error.stdout || '',
      stderr: error.stderr || '',
      logContent: readBridgeLog(),
    };
  }
}

/**
 * Run AHK bridge in --open mode to open/focus VS Code.
 */
export async function bridgeOpen(): Promise<BridgeResult> {
  const config = await getBridgeConfig();
  try {
    const { stdout, stderr } = await execAsync(
      `"${config.ahkExePath}" "${config.ahkScriptPath}" --open`,
      { timeout: 15000 }
    );
    return { success: true, exitCode: 0, stdout, stderr, logContent: readBridgeLog() };
  } catch (err) {
    const error = err as { code?: number; stdout?: string; stderr?: string };
    return {
      success: false,
      exitCode: error.code ?? 1,
      stdout: error.stdout || '',
      stderr: error.stderr || '',
      logContent: readBridgeLog(),
    };
  }
}

/**
 * Execute the full bridge send flow:
 * 1. Write prompt to temp file
 * 2. Run AHK --send (which does precheck → open → paste → enter)
 * 3. Return result
 */
export async function bridgeSend(prompt: string): Promise<BridgeResult> {
  const config = await getBridgeConfig();
  const tempFile = writeTempPrompt(prompt);

  try {
    const { stdout, stderr } = await execAsync(
      `"${config.ahkExePath}" "${config.ahkScriptPath}" --send "${tempFile}"`,
      { timeout: 30000 }
    );
    return { success: true, exitCode: 0, stdout, stderr, logContent: readBridgeLog() };
  } catch (err) {
    const error = err as { code?: number; stdout?: string; stderr?: string };
    return {
      success: false,
      exitCode: error.code ?? 1,
      stdout: error.stdout || '',
      stderr: error.stderr || '',
      logContent: readBridgeLog(),
    };
  }
}
