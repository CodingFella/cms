// server/src/media/__tests__/process.test.js

import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { MediaError, processImage } from '../process.js';

const picture = (width, height) =>
  sharp({ create: { width, height, channels: 3, background: '#a32035' } });

const named = (result, name) => result.files.find((f) => f.name === name)?.bytes;

describe('processImage', () => {
  it('makes smaller copies, and one as wide as the image', async () => {
    const result = await processImage(await picture(1600, 800).jpeg().toBuffer());

    expect(result).toMatchObject({ width: 1600, height: 800, extension: 'jpg', widths: [480, 768, 960, 1600] });
    expect(result.files.map((f) => f.name)).toEqual(['full.jpg', 'w480.webp', 'w768.webp', 'w960.webp', 'w1600.webp']);
    expect(await sharp(named(result, 'w480.webp')).metadata()).toMatchObject({
      format: 'webp',
      width: 480,
      height: 240,
    });
  });

  it('makes no copy as wide as the image if that is no smaller', async () => {
    const result = await processImage(await picture(20, 10).png({ palette: true }).toBuffer());
    const copy = named(result, 'w20.webp');
    expect(!copy || copy.length < result.size).toBe(true);
    expect(result.widths).toEqual(copy ? [20] : []);
  });

  it('removes camera data and applies the rotation stored in it', async () => {
    const upload = await picture(600, 400)
      .jpeg()
      .withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitude: '37/1 20/1 0/1' } })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(upload).metadata()).orientation).toBe(6);

    const result = await processImage(upload);
    expect(result).toMatchObject({ width: 400, height: 600 });
    for (const { bytes } of result.files) {
      const { exif, orientation } = await sharp(bytes).metadata();
      expect(exif).toBeUndefined();
      expect(orientation).toBeUndefined();
    }
  });

  it.each(['png', 'webp'])('keeps a %s in its format, with its transparency', async (format) => {
    const upload = await sharp({
      create: { width: 20, height: 10, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .toFormat(format)
      .toBuffer();
    const result = await processImage(upload);
    expect(result).toMatchObject({ extension: format });
    for (const { bytes } of result.files) expect((await sharp(bytes).metadata()).hasAlpha).toBe(true);
  });

  it.each(['gif', 'webp'])('keeps an animated %s moving, with no still copies', async (format) => {
    const frames = await Promise.all(
      ['red', 'blue'].map((background) =>
        sharp({ create: { width: 600, height: 300, channels: 3, background } }).png().toBuffer(),
      ),
    );
    const upload = await sharp(frames, { join: { animated: true } }).toFormat(format).toBuffer();

    const result = await processImage(upload);
    expect(result).toMatchObject({ width: 600, height: 300, extension: format, widths: [] });
    expect((await sharp(result.files[0].bytes).metadata()).pages).toBe(2);
  });

  it('refuses anything that is not an image it can publish', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    for (const bytes of [svg, Buffer.from('hello'), Buffer.alloc(0)]) {
      await expect(processImage(bytes)).rejects.toThrow('Use a JPEG, PNG, WebP or GIF image');
    }
  });

  it('refuses a damaged file, and goes on with the next one', async () => {
    const good = await picture(300, 200).png().toBuffer();
    const results = await Promise.allSettled([
      processImage(good.subarray(0, good.length / 2)),
      processImage(good),
    ]);
    expect(results[0].reason).toBeInstanceOf(MediaError);
    expect(results[0].reason.message).toMatch(/damaged/);
    expect(results[1].value).toMatchObject({ width: 300 });
  });

  it('refuses huge dimensions before decoding them', async () => {
    const upload = await picture(12000, 9000).png().toBuffer();
    await expect(processImage(upload)).rejects.toThrow('too many pixels');
  });
});
