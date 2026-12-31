import { envSchema } from './env.schema.js';

const validEnv = {
  DATABASE_URL: 'postgres://user:pass@localhost:5433/db',
  REDIS_URL: 'redis://localhost:6379',
};

describe('envSchema', () => {
  it('accepts a valid environment and keeps DATABASE_URL', () => {
    expect(envSchema.parse(validEnv)).toMatchObject({
      DATABASE_URL: validEnv.DATABASE_URL,
    });
  });

  it('defaults PORT to 3000 and converts it to a number', () => {
    expect(envSchema.parse(validEnv).PORT).toBe(3000);
    expect(envSchema.parse({ ...validEnv, PORT: '4000' }).PORT).toBe(4000);
  });

  it.each(['abc', '0', '70000'])('rejects PORT=%s', (PORT) => {
    expect(envSchema.safeParse({ ...validEnv, PORT }).success).toBe(false);
  });

  it('rejects a missing DATABASE_URL', () => {
    const { DATABASE_URL: _, ...rest } = validEnv;
    expect(envSchema.safeParse(rest).success).toBe(false);
  });

  it.each(['', 'not-a-url', 'mysql://localhost:3306/db'])(
    'rejects DATABASE_URL=%j',
    (DATABASE_URL) => {
      expect(envSchema.safeParse({ ...validEnv, DATABASE_URL }).success).toBe(
        false,
      );
    },
  );
});
