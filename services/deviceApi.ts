// services/deviceApi.ts
// All HTTP communication with the ESP32 device

const TIMEOUT_MS = 5000;

function buildUrl(ip: string, endpoint: string): string {
  // Support both plain IP and full URL
  const base = ip.startsWith('http') ? ip : `http://${ip}`;
  return `${base}${endpoint}`;
}

async function fetchWithTimeout(url: string, timeout = TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

// Ping the device — returns true if reachable
export async function pingDevice(ip: string): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(buildUrl(ip, '/status'), 3000);
    return res.ok;
  } catch {
    return false;
  }
}

// Get current device state: ON / OFF / UNKNOWN
export async function getDeviceStatus(
  ip: string
): Promise<{ state: 'ON' | 'OFF'; uptime: number } | null> {
  try {
    const res = await fetchWithTimeout(buildUrl(ip, '/status'));
    if (!res.ok) return null;
    const data = await res.json();
    return { state: data.state, uptime: data.uptime ?? 0 };
  } catch {
    return null;
  }
}

// Send ON command
export async function sendOn(ip: string): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(buildUrl(ip, '/on'));
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}

// Send OFF command
export async function sendOff(ip: string): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(buildUrl(ip, '/off'));
    const data = await res.json();
    return data.success === true;
  } catch {
    return false;
  }
}
