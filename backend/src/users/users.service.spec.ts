import { Model } from 'mongoose';
import { UserDocument } from './schemas/user.schema';
import { UsersService } from './users.service';

const VALID_ID = '65f1c0d5b1a4c2f1d8a9b123';

/** A Mongoose model stand-in: every query returns an object whose exec() resolves `result`. */
function fakeModel(result: unknown = null) {
  const exec = jest.fn().mockResolvedValue(result);
  const query = { exec, select: jest.fn() };
  query.select.mockReturnValue(query);
  return {
    query,
    model: {
      findOne: jest.fn().mockReturnValue(query),
      findById: jest.fn().mockReturnValue(query),
      updateOne: jest.fn().mockReturnValue(query),
      create: jest.fn().mockResolvedValue(result),
    },
  };
}

function serviceFor(model: unknown): UsersService {
  return new UsersService(model as Model<UserDocument>);
}

describe('UsersService', () => {
  it('looks emails up in lower case', async () => {
    const { model } = fakeModel();
    await serviceFor(model).findByEmail('Mostafa@Example.COM');

    expect(model.findOne).toHaveBeenCalledWith({ email: 'mostafa@example.com' });
  });

  it('selects the hidden password hash only when asked to', async () => {
    const { model, query } = fakeModel();
    await serviceFor(model).findByEmailWithPassword('Mostafa@Example.com');

    expect(model.findOne).toHaveBeenCalledWith({ email: 'mostafa@example.com' });
    expect(query.select).toHaveBeenCalledWith('+passwordHash');
  });

  it('finds a user by a valid id', async () => {
    const user = { id: VALID_ID };
    const { model } = fakeModel(user);

    await expect(serviceFor(model).findById(VALID_ID)).resolves.toBe(user);
    expect(model.findById).toHaveBeenCalledWith(VALID_ID);
  });

  it('answers null for an id that is not an ObjectId, without querying', async () => {
    const { model } = fakeModel();

    await expect(serviceFor(model).findById('not-an-id')).resolves.toBeNull();
    expect(model.findById).not.toHaveBeenCalled();
  });

  it('creates users with a lower-case email and a fresh token version', async () => {
    const { model } = fakeModel({ id: VALID_ID });
    await serviceFor(model).create({
      email: 'Mostafa@Example.com',
      name: 'Mostafa',
      passwordHash: 'hash',
    });

    expect(model.create).toHaveBeenCalledWith({
      email: 'mostafa@example.com',
      name: 'Mostafa',
      passwordHash: 'hash',
      tokenVersion: 0,
      lastSignInAt: null,
    });
  });

  it('records the sign-in time and revokes tokens by bumping the version', async () => {
    const { model } = fakeModel();
    const service = serviceFor(model);

    await service.recordSignIn(VALID_ID);
    await service.revokeAllTokens(VALID_ID);

    expect(model.updateOne).toHaveBeenNthCalledWith(
      1,
      { _id: VALID_ID },
      { $set: { lastSignInAt: expect.any(Date) } },
    );
    expect(model.updateOne).toHaveBeenNthCalledWith(
      2,
      { _id: VALID_ID },
      { $inc: { tokenVersion: 1 } },
    );
  });
});
