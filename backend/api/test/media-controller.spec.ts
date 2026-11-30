import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { MediaController } from '../src/modules/media/media.controller';
import type { MediaService } from '../src/modules/media/media.service';

const batchId = '123e4567-e89b-42d3-a456-426614174000';

function multipartRequest(
  fields: Record<string, string>,
  file: { toBuffer: () => Promise<Buffer> } = { toBuffer: async () => Buffer.from('img') },
): FastifyRequest {
  return {
    isMultipart: () => true,
    file: async () => ({
      ...file,
      filename: 'lion.jpg',
      mimetype: 'image/jpeg',
      fields: Object.fromEntries(Object.entries(fields).map(([k, value]) => [k, { value }])),
    }),
  } as unknown as FastifyRequest;
}

describe('MediaController convert', () => {
  let service: {
    convertToDraft: jest.Mock;
    processAndUploadImage: jest.Mock;
    commitBatch: jest.Mock;
    discardBatch: jest.Mock;
  };
  let controller: MediaController;

  beforeEach(() => {
    service = {
      convertToDraft: jest.fn().mockResolvedValue({ id: 'draft-1', status: 'draft' }),
      processAndUploadImage: jest.fn().mockResolvedValue({ id: 'ready-1', status: 'ready' }),
      commitBatch: jest.fn().mockResolvedValue({ committed: 3 }),
      discardBatch: jest.fn().mockResolvedValue({ discarded: 1 }),
    };
    controller = new MediaController(service as unknown as MediaService);
  });

  it('converts one file into a draft with validated fields', async () => {
    const result = await controller.convertMedia(
      multipartRequest({ batchId, clientId: 'f1', folder: 'banners', tags: 'Winter, Oud' }),
    );
    expect(result).toEqual({ id: 'draft-1', status: 'draft' });
    expect(service.convertToDraft).toHaveBeenCalledWith(
      Buffer.from('img'),
      'image/jpeg',
      'banners',
      expect.objectContaining({ originalFileName: 'lion.jpg', tags: ['Winter', 'Oud'] }),
      { batchId, clientId: 'f1' },
    );
  });

  it('rejects missing or invalid batch fields with 400', async () => {
    await expect(controller.convertMedia(multipartRequest({ clientId: 'f1' }))).rejects.toThrow(
      BadRequestException,
    );
    await expect(
      controller.convertMedia(multipartRequest({ batchId, clientId: 'f1', folder: 'secret' })),
    ).rejects.toThrow(BadRequestException);
    expect(service.convertToDraft).not.toHaveBeenCalled();
  });

  it('answers 413 instead of 500 when the file is over the upload limit', async () => {
    const tooLarge = Object.assign(new Error('request file too large'), {
      code: 'FST_REQ_FILE_TOO_LARGE',
      statusCode: 413,
    });
    const request = multipartRequest(
      { batchId, clientId: 'f1' },
      { toBuffer: () => Promise.reject(tooLarge) },
    );
    await expect(controller.convertMedia(request)).rejects.toThrow(PayloadTooLargeException);
    await expect(
      controller.uploadMedia(multipartRequest({}, { toBuffer: () => Promise.reject(tooLarge) })),
    ).rejects.toThrow(PayloadTooLargeException);
  });

  it('allows bulk work: media routes have their own higher rate limit', () => {
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', MediaController)).toBeGreaterThanOrEqual(
      300,
    );
  });

  it('saves or discards a whole batch, or just the chosen files', async () => {
    await expect(controller.commitBatch(batchId, {})).resolves.toEqual({ committed: 3 });
    expect(service.commitBatch).toHaveBeenCalledWith(batchId, undefined);
    const ids = ['11111111-1111-4111-8111-111111111111'];
    await expect(controller.discardBatch(batchId, { ids })).resolves.toEqual({ discarded: 1 });
    expect(service.discardBatch).toHaveBeenCalledWith(batchId, ids);
  });
});
