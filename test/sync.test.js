import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeStorage } from './helpers.mjs';

fakeStorage({ cubes: 'damaged' });
const { isHomeAddress } = await import('../js/sync.js');
const { cubeNames } = await import('../js/store.js');

test('only home addresses try to sync', () => {
  for (const host of ['localhost', '127.0.0.1', '192.168.1.20', 'my-pc', 'my-pc.local']) assert.ok(isHomeAddress(host), host);
  for (const host of ['someone.github.io', 'example.com', '192.168.1.20.example.com', '']) assert.ok(!isHomeAddress(host), host);
});

test('damaged saved data gives an empty cube instead of a broken page', () => assert.deepEqual(cubeNames(), ['My cube']));
