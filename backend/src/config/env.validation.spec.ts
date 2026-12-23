import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { envValidationSchema } from './env.validation';

describe('envValidationSchema', () => {
  const validEnv = {
    DATABASE_HOST: 'localhost',
    DATABASE_USER: 'postgres',
    DATABASE_PASSWORD: 'test-db-password',
    DATABASE_NAME: 'test_db',
    JWT_SECRET: 'test-jwt-secret',
    REFRESH_TOKEN_SECRET: 'test-refresh-secret',
    CLOUDINARY_CLOUD_NAME: 'test-cloud',
    CLOUDINARY_API_KEY: 'test-key',
    CLOUDINARY_API_SECRET: 'test-secret',
    REDIS_URL: 'redis://localhost:6379',
  };

  it('passes when all required environment variables are provided and applies defaults', () => {
    const { error, value } = envValidationSchema.validate(validEnv, {
      abortEarly: false,
      allowUnknown: true,
    });

    expect(error).toBeUndefined();
    expect(value.NODE_ENV).toBe('development');
    expect(value.PORT).toBe(9002);
    expect(value.DATABASE_PORT).toBe(5432);
    expect(value.JWT_EXPIRES_IN).toBe('1d');
    expect(value.REFRESH_TOKEN_EXPIRES_IN).toBe('7d');
    expect(value.THROTTLE_TTL).toBe(60);
    expect(value.THROTTLE_LIMIT).toBe(100);
  });

  it('reports all missing required variables at once with abortEarly: false', () => {
    const { error } = envValidationSchema.validate(
      {},
      { abortEarly: false, allowUnknown: true },
    );

    expect(error).toBeDefined();
    const message = error!.message;
    for (const key of Object.keys(validEnv)) {
      expect(message).toContain(key);
    }
  });

  it('rejects invalid THROTTLE_TTL and THROTTLE_LIMIT values', () => {
    const { error } = envValidationSchema.validate(
      {
        ...validEnv,
        THROTTLE_TTL: -1,
        THROTTLE_LIMIT: 'not-a-number',
      },
      { abortEarly: false, allowUnknown: true },
    );

    expect(error).toBeDefined();
    expect(error!.message).toContain('THROTTLE_TTL');
    expect(error!.message).toContain('THROTTLE_LIMIT');
  });

  describe('ConfigModule integration', () => {
    const originalEnv = process.env;

    beforeEach(() => {
      process.env = { ...originalEnv };
      for (const key of Object.keys(validEnv)) {
        delete process.env[key];
      }
    });

    afterAll(() => {
      process.env = originalEnv;
    });

    it('fails startup when required environment variables are missing', async () => {
      await expect(
        Test.createTestingModule({
          imports: [
            ConfigModule.forRoot({
              ignoreEnvFile: true,
              validationSchema: envValidationSchema,
              validationOptions: { abortEarly: false },
            }),
          ],
        }).compile(),
      ).rejects.toThrow(/DATABASE_HOST[\s\S]*JWT_SECRET[\s\S]*REDIS_URL/);
    });

    it('starts cleanly when all required environment variables are set', async () => {
      Object.assign(process.env, validEnv);

      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            ignoreEnvFile: true,
            validationSchema: envValidationSchema,
            validationOptions: { abortEarly: false },
          }),
        ],
      }).compile();

      const configService = moduleRef.get(ConfigService);
      expect(configService.get<string>('JWT_SECRET')).toBe('test-jwt-secret');
      expect(configService.get<number>('THROTTLE_TTL')).toBe(60);
    });
  });
});
