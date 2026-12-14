import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { scannerGuard } from '../src/index.js';

describe('onBlock failures', () => {
  for (const dryRun of [false, true]) {
    it(`handles rejected promises without delaying ${dryRun ? 'next' : 'the 404'}`, async () => {
      let rejectReport;
      const report = new Promise((_resolve, reject) => {
        rejectReport = reject;
      });
      const blocked = [];
      const guard = scannerGuard({
        dryRun,
        onBlock: (request, path) => {
          blocked.push([request.method, path]);
          return report;
        },
      });
      let ended = false;
      let continued = false;
      const response = { end: () => (ended = true) };
      guard({ method: 'POST', url: '/%2eenv?x=1' }, response, () => (continued = true));
      assert.deepEqual(blocked, [['POST', '/.env']]);
      assert.equal(ended, !dryRun);
      assert.equal(continued, dryRun);
      if (!dryRun) assert.equal(response.statusCode, 404);

      rejectReport(new Error('metrics down'));
      // node:test fails on unhandled rejections; give rejection handling a full turn.
      await setImmediate();
    });
  }

  it('also handles rejecting thenables', async () => {
    const guard = scannerGuard({
      onBlock: () => ({ then: (_resolve, reject) => reject(new Error('metrics down')) }),
    });
    const response = { end() {} };
    guard({ url: '/.env' }, response, () => assert.fail('blocked requests must stop'));
    assert.equal(response.statusCode, 404);
    await setImmediate();
  });
});
