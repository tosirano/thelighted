jest.mock('uuid', () => ({
  v4: jest.fn().mockReturnValue('mock-uuid-123'),
}));

import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppModule } from './app.module';
import { OrdersModule } from './modules/orders/orders.module';
import { AuthModule } from './modules/auth/auth.module';
import { AdminModule } from './modules/admin/admin.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AnalyticsController } from './modules/analytics/analytics.controller';
import { AnalyticsService } from './modules/analytics/analytics.service';
import { AnalyticsEvent } from './modules/analytics/analytics-event.entity';
import { CloudinaryModule } from './modules/cloudinary/cloudinary.module';
import { CloudinaryController } from './modules/cloudinary/cloudinary.controller';
import { CloudinaryService } from './modules/cloudinary/cloudinary.service';
import { ContactModule } from './modules/contact/contact.module';
import { ContactService } from './modules/contact/contact.service';
import { ContactSubmission } from './modules/contact/contact-submission.entity';
import { InstagramModule } from './modules/instagram/instagram.module';
import { InstagramService } from './modules/instagram/instagram.service';
import { InstagramPost } from './modules/instagram/instagram-post.entity';

describe('AppModule throttler configuration', () => {
  let module: TestingModule;

  beforeAll(async () => {
    process.env.THROTTLE_TTL = '60';
    process.env.THROTTLE_LIMIT = '100';

    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        ThrottlerModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (configService: ConfigService) => ({
            throttlers: [
              {
                ttl: (configService.get('THROTTLE_TTL') || 60) * 1000,
                limit: configService.get('THROTTLE_LIMIT') || 100,
              },
            ],
          }),
        }),
      ],
      controllers: [AppController],
      providers: [AppService],
    }).compile();
  });

  afterAll(() => {
    delete process.env.THROTTLE_TTL;
    delete process.env.THROTTLE_LIMIT;
  });

  it('should have AppController defined', () => {
    const controller = module.get(AppController);
    expect(controller).toBeDefined();
  });

  it('should read THROTTLE_TTL from env', () => {
    const configService = module.get(ConfigService);
    const ttl = configService.get('THROTTLE_TTL');
    expect(ttl).toBe('60');
  });

  it('should read THROTTLE_LIMIT from env', () => {
    const configService = module.get(ConfigService);
    const limit = configService.get('THROTTLE_LIMIT');
    expect(limit).toBe('100');
  });

  it('should have ThrottlerModule configured', () => {
    const throttlerModule = module.get(ThrottlerModule);
    expect(throttlerModule).toBeDefined();
  });
});

describe('AppModule feature modules registration', () => {
  it('should register all feature modules in AppModule imports', () => {
    const imports: unknown[] = Reflect.getMetadata('imports', AppModule) ?? [];
    const expectedModules = [
      OrdersModule,
      AuthModule,
      AdminModule,
      PaymentsModule,
      AnalyticsModule,
      CloudinaryModule,
      ContactModule,
      InstagramModule,
    ];

    for (const featureModule of expectedModules) {
      expect(imports).toContain(featureModule);
    }
  });

  it('should resolve CloudinaryModule providers and controller', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), CloudinaryModule],
    }).compile();

    expect(moduleRef.get(CloudinaryService)).toBeDefined();
    expect(moduleRef.get(CloudinaryController)).toBeDefined();
    await moduleRef.close();
  });

  it('should resolve AnalyticsModule, ContactModule, and InstagramModule', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AnalyticsModule, ContactModule, InstagramModule],
    })
      .overrideProvider(getRepositoryToken(AnalyticsEvent))
      .useValue({})
      .overrideProvider(getRepositoryToken(ContactSubmission))
      .useValue({})
      .overrideProvider(getRepositoryToken(InstagramPost))
      .useValue({})
      .compile();

    expect(moduleRef.get(AnalyticsService)).toBeDefined();
    expect(moduleRef.get(AnalyticsController)).toBeDefined();
    expect(moduleRef.get(ContactService)).toBeDefined();
    expect(moduleRef.get(InstagramService)).toBeDefined();
    await moduleRef.close();
  });
});
