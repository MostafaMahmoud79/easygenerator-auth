import { Connection } from 'mongoose';
import { HealthController } from './health.controller';

function healthWith(readyState: number) {
  return new HealthController({ readyState } as unknown as Connection).check();
}

describe('HealthController', () => {
  it('reports ok while the database is connected', () => {
    expect(healthWith(1)).toMatchObject({ status: 'ok', database: 'connected' });
  });

  it('reports degraded with the database state otherwise', () => {
    expect(healthWith(0)).toMatchObject({ status: 'degraded', database: 'disconnected' });
    expect(healthWith(2)).toMatchObject({ status: 'degraded', database: 'connecting' });
  });

  it('reports an unknown state instead of failing', () => {
    expect(healthWith(99)).toMatchObject({ status: 'degraded', database: 'unknown' });
  });

  it('includes uptime and a timestamp', () => {
    const health = healthWith(1);

    expect(Number.isInteger(health.uptimeSeconds)).toBe(true);
    expect(new Date(health.timestamp).toString()).not.toBe('Invalid Date');
  });
});
