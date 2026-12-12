import { getClientIp } from './client-ip.js';

describe('getClientIp', () => {
  it('uses the first forwarded client IP and normalizes IPv6 networks', () => {
    expect(
      getClientIp({
        headers: { 'x-forwarded-for': '2001:db8:abcd:12::1, 10.0.0.1' },
        ip: '10.0.0.1',
      }),
    ).toBe('2001:db8:abcd:12::/64');
  });

  it('falls back to the socket IP when the forwarded header is missing or invalid', () => {
    expect(getClientIp({ headers: {}, ip: '192.0.2.5' })).toBe('192.0.2.5');
    expect(
      getClientIp({
        headers: { 'x-forwarded-for': 'not-an-ip' },
        ip: '192.0.2.6',
      }),
    ).toBe('192.0.2.6');
  });
});
