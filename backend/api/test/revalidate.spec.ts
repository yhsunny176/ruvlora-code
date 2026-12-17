import { Logger } from '@nestjs/common';
import { revalidateStorefront } from '../src/common/revalidate';

describe('revalidateStorefront', () => {
  const env = { ...process.env };
  let fetchSpy: jest.SpyInstance;
  let logger: Logger;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    process.env.STOREFRONT_URL = 'http://shop.test';
    process.env.REVALIDATE_SECRET = 'x'.repeat(24);
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null));
    logger = new Logger('test');
    warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    process.env = { ...env };
    fetchSpy.mockRestore();
  });

  it('posts each tag, url-encoded, with the secret header', async () => {
    await revalidateStorefront(['brands', 'page:a b'], logger);
    expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([
      'http://shop.test/api/revalidate?tag=brands',
      'http://shop.test/api/revalidate?tag=page%3Aa%20b',
    ]);
    expect(fetchSpy.mock.calls[0][1]).toEqual({
      method: 'POST',
      headers: { 'x-revalidate-secret': 'x'.repeat(24) },
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('does nothing without a secret', async () => {
    delete process.env.REVALIDATE_SECRET;
    await revalidateStorefront('banners', logger);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('warns when the storefront rejects the call (e.g. wrong secret)', async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 401 }));
    await revalidateStorefront('banners', logger);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('banners'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('401'));
  });

  it('warns and never throws when the request fails', async () => {
    fetchSpy.mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(revalidateStorefront('reviews', logger)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('reviews'));
  });
});
