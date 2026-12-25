import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fakeStorage } from './helpers.ts';

fakeStorage({ cubes: 'damaged' });
const { isHomeAddress } = await import('../src/state/sync.ts');
const { sharedData } = await import('../src/state/store.ts');

test('only home addresses try to sync', () => {
  for (const host of ['localhost', '127.0.0.1', '192.168.1.20', 'my-pc', 'my-pc.local']) assert.ok(isHomeAddress(host), host);
  for (const host of ['someone.github.io', 'example.com', '192.168.1.20.example.com', '']) assert.ok(!isHomeAddress(host), host);
});

test('damaged saved data gives an empty cube instead of a broken page', () => assert.deepEqual(sharedData().cubes.map((q) => q.name), ['My cube']));
