import { ServiceUnavailableException } from '@nestjs/common';
import { loadSharp } from '../src/modules/media/sharp-loader';

describe('loadSharp', () => {
  it('returns the sharp factory from the module default export', async () => {
    const factory = jest.fn();
    await expect(loadSharp(async () => ({ default: factory }))).resolves.toBe(factory);
  });

  it('accepts a module that is the factory itself', async () => {
    const factory = jest.fn();
    await expect(loadSharp(async () => factory)).resolves.toBe(factory);
  });

  it('turns a missing native binary into a 503 instead of crashing the API', async () => {
    const failing = async () => {
      throw new Error('Could not load the "sharp" module using the linux-x64 runtime');
    };
    await expect(loadSharp(failing)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('loads the real sharp module by default', async () => {
    const sharp = await loadSharp();
    expect(typeof sharp).toBe('function');
  });
});
