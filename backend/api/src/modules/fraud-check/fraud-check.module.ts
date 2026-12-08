import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FraudCheckController } from './fraud-check.controller';
import { FRAUD_CHECK_PROVIDER } from './fraud-check.provider';
import { FraudCheckRepository } from './fraud-check.repository';
import { FraudCheckService } from './fraud-check.service';
import { SmartposProvider } from './smartpos.provider';

@Module({
  controllers: [FraudCheckController],
  providers: [
    FraudCheckRepository,
    FraudCheckService,
    {
      provide: FRAUD_CHECK_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new SmartposProvider({
          apiKey: config.get<string>('FRAUD_CHECK_SMARTPOS_API_KEY'),
          domain: config.get<string>('FRAUD_CHECK_SMARTPOS_DOMAIN'),
        }),
    },
  ],
  exports: [FraudCheckService],
})
export class FraudCheckModule {}
