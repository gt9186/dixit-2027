import os from 'node:os';

/**
 * Finds the best local Wi-Fi / LAN IPv4 address so phones on the same
 * home network can scan the TV's QR code and join immediately.
 */
export function getLocalLanIp(): string {
  const interfaces = os.networkInterfaces();
  const preferredOrder = ['en0', 'en1', 'wlan0', 'eth0', 'Wi-Fi'];

  for (const name of preferredOrder) {
    const list = interfaces[name];
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }

  for (const list of Object.values(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }

  return 'localhost';
}
