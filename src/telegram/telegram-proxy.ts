import { execSync } from 'child_process';
import createHttpsProxyAgent = require('https-proxy-agent');

export function resolveTelegramProxyUrl(): string | undefined {
  const fromEnv = process.env.TELEGRAM_PROXY || process.env.HTTPS_PROXY || process.env.https_proxy;
  if (fromEnv) {
    return fromEnv;
  }

  if (process.platform !== 'darwin') {
    return undefined;
  }

  try {
    const output = execSync('scutil --proxy', { encoding: 'utf8' });
    const enabled = /HTTPSEnable\s*:\s*1/.test(output);
    const host = output.match(/HTTPSProxy\s*:\s*(\S+)/)?.[1];
    const port = output.match(/HTTPSPort\s*:\s*(\d+)/)?.[1];
    if (enabled && host && port) {
      return `http://${host}:${port}`;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export function createTelegramProxyAgent(): ReturnType<typeof createHttpsProxyAgent> | undefined {
  const proxyUrl = resolveTelegramProxyUrl();
  return proxyUrl ? createHttpsProxyAgent(proxyUrl) : undefined;
}
