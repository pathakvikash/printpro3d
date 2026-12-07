import test from 'node:test';
import assert from 'node:assert/strict';
import { IMAGE_MAX, IMAGE_REQUEST_MAX, IMAGE_SIDE, IMAGE_TARGET, IDEA_IMAGES_TOTAL, fitSize, imagesTotalProblem } from './uploadRules.ts';

test('fitSize caps the long side and keeps the ratio', () => {
  assert.deepEqual(fitSize(4000, 3000), { w: IMAGE_SIDE, h: 1200 });
  assert.deepEqual(fitSize(3000, 4000), { w: 1200, h: IMAGE_SIDE });
  assert.deepEqual(fitSize(800, 600), { w: 800, h: 600 }); // never enlarges
  assert.deepEqual(fitSize(10000, 1), { w: IMAGE_SIDE, h: 1 });
});

test('limits fit one 4.5 MB Vercel body', () => {
  assert.ok(IMAGE_TARGET < IMAGE_MAX && IMAGE_MAX <= IDEA_IMAGES_TOTAL);
  assert.ok(IMAGE_REQUEST_MAX < 4.5 * 1024 * 1024);
  assert.equal(imagesTotalProblem([IMAGE_TARGET, IMAGE_TARGET, IMAGE_TARGET]), null);
  assert.ok(imagesTotalProblem([IMAGE_MAX, IMAGE_MAX, 1]));
});
