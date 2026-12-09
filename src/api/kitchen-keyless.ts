export const TEMALI_KITCHEN_ORIGIN = 'https://cozinha.dominai.cloud';

export function isKeylessKitchenIntegrationRequest({
  enabled,
  method,
  origin,
  path,
}: {
  enabled: boolean;
  method: string;
  origin?: string;
  path: string;
}): boolean {
  if (!enabled || origin !== TEMALI_KITCHEN_ORIGIN) return false;
  if (method === 'POST') return path === '/api/print' || /^\/api\/print\/[^/]+$/.test(path);
  return method === 'GET' && path === '/api/printers/kitchen/status';
}
