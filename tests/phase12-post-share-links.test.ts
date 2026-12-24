import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPostShareUrl, readSharedPostId } from '../src/lib/postLink';

test('shared post links point at the app entry, not a deep path a host would 404', () => {
  assert.equal(buildPostShareUrl('abc-123'), '/?post=abc-123');
  assert.equal(buildPostShareUrl('a b/c'), '/?post=a%20b%2Fc');
  assert.equal(buildPostShareUrl('abc-123').includes('/posts/'), false);
});

test('a shared link is read back into the post id', () => {
  assert.equal(readSharedPostId('?post=abc-123'), 'abc-123');
  assert.equal(readSharedPostId('?post=%20abc-123%20'), 'abc-123');
  assert.equal(readSharedPostId(''), null);
  assert.equal(readSharedPostId('?post='), null);
  assert.equal(readSharedPostId('?other=1'), null);
});
