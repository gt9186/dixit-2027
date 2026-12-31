import os from 'node:os';

function isPreferredLanIp(ip: string): boolean {
  return ip.startsWith('192.168.') || ip.startsWith('10.');
}

function isLinkLocal(ip: string): boolean {
  return ip.startsWith('169.254.');
}

/**
 * Finds the best local Wi-Fi / LAN IPv4 address on macOS, Windows, or Linux
 * so phones on the same home network can scan the TV's QR code and join immediately.
 * Avoids Windows virtual adapters (vEthernet / WSL / Hyper-V / link-local).
 */
export function getLocalLanIp(): string {
  const interfaces = os.networkInterfaces();
  const preferredNames = ['Wi-Fi', 'WiFi', 'en0', 'en1', 'wlan0', 'Ethernet', 'eth0'];

  // Pass 1: Preferred adapter names with 192.168.x.x or 10.x.x.x
  for (const name of preferredNames) {
    const list = interfaces[name];
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal && isPreferredLanIp(iface.address)) {
        return iface.address;
      }
    }
  }

  // Pass 2: Any non-virtual adapter with 192.168.x.x or 10.x.x.x
  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    if (/vethernet|wsl|hyper-v|docker|vmware|virtualbox|tailscale|utun/i.test(name)) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal && isPreferredLanIp(iface.address)) {
        return iface.address;
      }
    }
  }

  // Pass 3: Any non-internal, non-link-local IPv4
  for (const list of Object.values(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal && !isLinkLocal(iface.address)) {
        return iface.address;
      }
    }
  }

  return 'localhost';
}
