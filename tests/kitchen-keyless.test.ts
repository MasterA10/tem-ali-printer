import { isKeylessKitchenIntegrationRequest, TEMALI_KITCHEN_ORIGIN } from '../src/api/kitchen-keyless';

const request = (overrides: Partial<Parameters<typeof isKeylessKitchenIntegrationRequest>[0]> = {}) => ({
  enabled: true,
  method: 'POST',
  origin: TEMALI_KITCHEN_ORIGIN,
  path: '/api/print',
  ...overrides,
});

describe('keyless Tem Ali kitchen permission', () => {
  it('allows print submissions only from the exact Tem Ali kitchen origin when enabled', () => {
    expect(isKeylessKitchenIntegrationRequest(request())).toBe(true);
    expect(isKeylessKitchenIntegrationRequest(request({ path: '/api/print/kitchen' }))).toBe(true);
  });

  it('allows only the kitchen printer status as a keyless read', () => {
    expect(isKeylessKitchenIntegrationRequest(request({ method: 'GET', path: '/api/printers/kitchen/status' }))).toBe(true);
    expect(isKeylessKitchenIntegrationRequest(request({ method: 'GET', path: '/api/printers' }))).toBe(false);
    expect(isKeylessKitchenIntegrationRequest(request({ method: 'GET', path: '/api/printers/receipt/status' }))).toBe(false);
  });

  it('requires the setting and exact browser origin', () => {
    expect(isKeylessKitchenIntegrationRequest(request({ enabled: false }))).toBe(false);
    expect(isKeylessKitchenIntegrationRequest(request({ origin: undefined }))).toBe(false);
    expect(isKeylessKitchenIntegrationRequest(request({ origin: 'https://evil.example' }))).toBe(false);
    expect(isKeylessKitchenIntegrationRequest(request({ origin: `${TEMALI_KITCHEN_ORIGIN}/path` }))).toBe(false);
  });

  it('does not exempt other methods or API routes', () => {
    expect(isKeylessKitchenIntegrationRequest(request({ method: 'GET' }))).toBe(false);
    expect(isKeylessKitchenIntegrationRequest(request({ method: 'DELETE', path: '/api/print' }))).toBe(false);
    expect(isKeylessKitchenIntegrationRequest(request({ path: '/api/config/security' }))).toBe(false);
  });
});
