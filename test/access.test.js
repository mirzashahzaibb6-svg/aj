import test from 'node:test';
import assert from 'node:assert';
import { canAccess, canShare, cleanTitle } from '../lib/access.js';

const doc = { owner: 'ali', shared: ['sara'] };
test('only owner and shared users can open a document', () => {
  assert.ok(canAccess(doc, 'ali'));
  assert.ok(canAccess(doc, 'sara'));
  assert.ok(!canAccess(doc, 'john'));
});
test('only the owner can share', () => {
  assert.ok(canShare(doc, 'ali'));
  assert.ok(!canShare(doc, 'sara'));
});
test('empty titles get a default', () => assert.equal(cleanTitle('  '), 'Untitled document'));
