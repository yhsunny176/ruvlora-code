import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AwsClient } from 'aws4fetch';

@Injectable()
export class R2StorageClient {
  private readonly logger = new Logger(R2StorageClient.name);
  private awsClient: AwsClient | null = null;
  private accountId: string;
  private bucketName: string;
  private publicDomain: string;

  constructor(private configService: ConfigService) {
    this.accountId = (
      this.configService.get<string>('CLOUDFLARE_R2_ACCOUNT_ID') ||
      process.env.CLOUDFLARE_R2_ACCOUNT_ID ||
      ''
    ).trim();
    const accessKeyId = (
      this.configService.get<string>('CLOUDFLARE_R2_ACCESS_KEY_ID') ||
      process.env.CLOUDFLARE_R2_ACCESS_KEY_ID ||
      ''
    ).trim();
    const secretAccessKey = (
      this.configService.get<string>('CLOUDFLARE_R2_SECRET_ACCESS_KEY') ||
      process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY ||
      ''
    ).trim();
    this.bucketName = (
      this.configService.get<string>('CLOUDFLARE_R2_BUCKET_NAME') ||
      process.env.CLOUDFLARE_R2_BUCKET_NAME ||
      'ruvlora-media'
    ).trim();
    const rawDomain = (
      this.configService.get<string>('CLOUDFLARE_R2_PUBLIC_DOMAIN') ||
      process.env.CLOUDFLARE_R2_PUBLIC_DOMAIN ||
      'media.yourperfume.com'
    ).trim();
    this.publicDomain = rawDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');

    if (this.accountId && accessKeyId && secretAccessKey) {
      this.awsClient = new AwsClient({
        accessKeyId,
        secretAccessKey,
        service: 's3',
        region: 'auto',
      });
      this.logger.log(`Initialized Cloudflare R2 client for bucket: ${this.bucketName}`);
    } else {
      this.logger.warn(
        'Cloudflare R2 credentials not fully set; using mock storage fallback in development',
      );
    }
  }

  isConfigured(): boolean {
    return this.awsClient !== null;
  }

  async upload(key: string, buffer: Buffer, contentType: string): Promise<string> {
    const cleanKey = key.replace(/^\/+/, '');

    if (!this.awsClient) {
      // Local development fallback
      return `https://${this.publicDomain}/${cleanKey}`;
    }

    const endpoint = `https://${this.accountId}.r2.cloudflarestorage.com/${this.bucketName}/${cleanKey}`;

    const response = await this.awsClient.fetch(endpoint, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
      body: new Uint8Array(buffer),
    });

    if (!response.ok) {
      const errorText = await response.text();
      this.logger.error(`Cloudflare R2 upload failed [${response.status}]: ${errorText}`);
      throw new Error(`Failed to upload media to R2: ${response.statusText}`);
    }

    return `https://${this.publicDomain}/${cleanKey}`;
  }

  async delete(key: string): Promise<void> {
    const cleanKey = key.replace(/^\/+/, '');
    if (!cleanKey || !this.awsClient) {
      return;
    }

    const endpoint = `https://${this.accountId}.r2.cloudflarestorage.com/${this.bucketName}/${cleanKey}`;
    const response = await this.awsClient.fetch(endpoint, {
      method: 'DELETE',
    });

    if (!response.ok && response.status !== 404) {
      const errorText = await response.text();
      this.logger.error(`Cloudflare R2 delete failed [${response.status}]: ${errorText}`);
      throw new Error(`Failed to delete media from R2: ${response.statusText}`);
    }
  }
}
