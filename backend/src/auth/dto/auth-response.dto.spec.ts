import { UserDocument } from '../../users/schemas/user.schema';
import { toPublicUser } from './auth-response.dto';

describe('toPublicUser', () => {
  const base = { id: 'user-1', email: 'mostafa@example.com', name: 'Mostafa' };

  it('exposes only public fields, with an ISO date', () => {
    const user = {
      ...base,
      passwordHash: 'secret-hash',
      tokenVersion: 3,
      createdAt: new Date('2026-12-07T10:00:00.000Z'),
    } as unknown as UserDocument;

    expect(toPublicUser(user)).toEqual({ ...base, createdAt: '2026-12-07T10:00:00.000Z' });
  });

  it('returns null for a missing creation date', () => {
    expect(toPublicUser(base as unknown as UserDocument).createdAt).toBeNull();
  });
});
