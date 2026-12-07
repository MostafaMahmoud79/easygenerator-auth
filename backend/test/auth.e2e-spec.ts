import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

const VALID_SIGN_UP = {
  email: 'mostafa@example.com',
  name: 'Mostafa Mahmoud',
  password: 'Str0ng!Pass',
};

/**
 * End-to-end tests against a real (in-memory) MongoDB, exercising the same
 * HTTP stack the app runs in production: validation pipe, guards, filters.
 */
describe('Authentication (e2e)', () => {
  let app: INestApplication;

  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('GET /api/v1/health', () => {
    it('reports the API and database state', async () => {
      const response = await api().get('/api/v1/health').expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.database).toBe('connected');
    });
  });

  describe('POST /api/v1/auth/sign-up', () => {
    it('creates the account and returns an access token', async () => {
      const response = await api().post('/api/v1/auth/sign-up').send(VALID_SIGN_UP).expect(201);

      expect(typeof response.body.accessToken).toBe('string');
      expect(response.body.accessToken.split('.')).toHaveLength(3);
      expect(response.body.tokenType).toBe('Bearer');
      expect(response.body.user).toMatchObject({
        email: 'mostafa@example.com',
        name: 'Mostafa Mahmoud',
      });
      // A response that carries a token must never be cached.
      expect(response.headers['cache-control']).toBe('no-store');
      // The hash must never leave the API.
      expect(JSON.stringify(response.body)).not.toContain('passwordHash');
      expect(JSON.stringify(response.body)).not.toContain(VALID_SIGN_UP.password);
    });

    it('normalises the email to lower case', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ ...VALID_SIGN_UP, email: '  MiXeD.Case@Example.COM  ' })
        .expect(201);

      expect(response.body.user.email).toBe('mixed.case@example.com');
    });

    it('rejects an invalid email address', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ ...VALID_SIGN_UP, email: 'not-an-email' })
        .expect(400);

      expect(response.body.message).toContain('Email must be a valid email address.');
    });

    it('rejects a name shorter than 3 characters', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ ...VALID_SIGN_UP, name: 'Al' })
        .expect(400);

      expect(response.body.message).toContain('Name must be at least 3 characters long.');
    });

    it.each([
      ['too short', 'Ab1!'],
      ['no letter', '12345678!'],
      ['no number', 'Password!'],
      ['no special character', 'Password1'],
    ])('rejects a password that is %s', async (_label, password) => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({
          ...VALID_SIGN_UP,
          email: `weak-${Buffer.from(password).toString('hex')}@example.com`,
          password,
        })
        .expect(400);

      expect(response.body.message).toContain(
        'Password must be at least 8 characters long and include at least one letter, one number and one special character.',
      );
    });

    it('rejects a password over bcrypt’s 72-byte limit even when it is under 72 characters', async () => {
      // 40 characters, 74 bytes. bcrypt would ignore the tail, so a different
      // password with the same first 72 bytes would also sign in.
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ ...VALID_SIGN_UP, email: 'multibyte@example.com', password: `${'é'.repeat(37)}1!` })
        .expect(400);

      expect(response.body.message).toContain(
        'Password must be at most 72 characters long (accented letters and emoji count as more than one).',
      );
    });

    it('answers an oversized body with 413, not 500', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify({ ...VALID_SIGN_UP, name: 'a'.repeat(200_000) }))
        .expect(413);

      expect(response.body).toMatchObject({ statusCode: 413, error: 'Payload Too Large' });
    });

    it('answers malformed JSON with 400', async () => {
      await api()
        .post('/api/v1/auth/sign-up')
        .set('Content-Type', 'application/json')
        .send('{"email":')
        .expect(400);
    });

    it('rejects fields of the wrong type instead of coercing them', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ email: 12345, name: ['Mostafa'], password: VALID_SIGN_UP.password })
        .expect(400);

      expect(response.body.message).toEqual(
        expect.arrayContaining([
          'Email must be a valid email address.',
          expect.stringContaining('Name'),
        ]),
      );

      await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: { $ne: null }, password: VALID_SIGN_UP.password })
        .expect(400);
    });

    it('rejects unknown fields instead of silently ignoring them', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ ...VALID_SIGN_UP, email: 'extra-field@example.com', isAdmin: true })
        .expect(400);

      expect(JSON.stringify(response.body.message)).toContain('isAdmin');
    });

    it('rejects an email that is already registered, regardless of case', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-up')
        .send({ ...VALID_SIGN_UP, email: 'MOSTAFA@example.com' })
        .expect(409);

      expect(response.body.message).toBe('An account with this email already exists.');
    });
  });

  describe('POST /api/v1/auth/sign-in', () => {
    it('returns a token for valid credentials', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: VALID_SIGN_UP.email, password: VALID_SIGN_UP.password })
        .expect(200);

      expect(typeof response.body.accessToken).toBe('string');
      expect(response.body.user.email).toBe(VALID_SIGN_UP.email);
    });

    it('rejects a wrong password', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: VALID_SIGN_UP.email, password: 'Wr0ng!Pass' })
        .expect(401);

      expect(response.body.message).toBe('Invalid email or password.');
    });

    it('rejects an unknown email with the same message', async () => {
      const response = await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: 'nobody@example.com', password: 'Str0ng!Pass' })
        .expect(401);

      expect(response.body.message).toBe('Invalid email or password.');
    });
  });

  describe('GET /api/v1/auth/me (protected)', () => {
    it('returns the current user for a valid token', async () => {
      const signIn = await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: VALID_SIGN_UP.email, password: VALID_SIGN_UP.password })
        .expect(200);

      const response = await api()
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${signIn.body.accessToken}`)
        .expect(200);

      expect(response.body).toMatchObject({
        email: VALID_SIGN_UP.email,
        name: VALID_SIGN_UP.name,
      });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('rejects a request without a token, in the standard error shape', async () => {
      const response = await api().get('/api/v1/auth/me').expect(401);

      expect(response.body).toMatchObject({ statusCode: 401, error: 'Unauthorized' });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('rejects an expired token', async () => {
      const signIn = await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: VALID_SIGN_UP.email, password: VALID_SIGN_UP.password })
        .expect(200);

      const expiredToken = new JwtService({ secret: process.env.JWT_SECRET }).sign({
        sub: signIn.body.user.id,
        email: VALID_SIGN_UP.email,
        ver: 0,
        exp: Math.floor(Date.now() / 1000) - 60,
      });

      await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${expiredToken}`).expect(401);
    });

    it('rejects a malformed token', async () => {
      await api().get('/api/v1/auth/me').set('Authorization', 'Bearer not-a-jwt').expect(401);
    });

    it('rejects a token signed with another secret', async () => {
      const forgedToken =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2NWYxYzBkNWIxYTRjMmYxZDhhOWIxMjMiLCJ2ZXIiOjB9.wrong-signature';

      await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${forgedToken}`).expect(401);
    });
  });

  describe('POST /api/v1/auth/sign-out', () => {
    it('revokes previously issued tokens', async () => {
      const signIn = await api()
        .post('/api/v1/auth/sign-in')
        .send({ email: VALID_SIGN_UP.email, password: VALID_SIGN_UP.password })
        .expect(200);

      const token = signIn.body.accessToken as string;

      await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`).expect(200);

      await api().post('/api/v1/auth/sign-out').set('Authorization', `Bearer ${token}`).expect(204);

      await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`).expect(401);
    });
  });

  // Keep this block last: it exhausts the sign-in rate limit for the suite.
  describe('rate limiting', () => {
    it('answers repeated sign-in attempts with 429 in the standard error shape', async () => {
      let last: request.Response | undefined;
      for (let attempt = 0; attempt < 25 && last?.status !== 429; attempt += 1) {
        last = await api()
          .post('/api/v1/auth/sign-in')
          .send({ email: 'brute-force@example.com', password: 'Guess1!x' });
      }

      expect(last?.status).toBe(429);
      expect(last?.body).toMatchObject({
        statusCode: 429,
        error: 'Too Many Requests',
        message: 'Too many attempts, please try again later.',
        path: '/api/v1/auth/sign-in',
      });
      // No internal class name in the body, and the client still learns when to retry.
      expect(JSON.stringify(last?.body)).not.toContain('ThrottlerException');
      expect(Number(last?.headers['retry-after'])).toBeGreaterThan(0);
    });
  });
});
