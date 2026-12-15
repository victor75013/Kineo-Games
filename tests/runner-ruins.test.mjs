import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNNER_CONFIG, ruinedSector } from '../src/modes/runner/config/config.js';

test('Ruined landscape favors long city stretches over short forest passages', () => {
  const sectors = Array.from({ length: RUNNER_CONFIG.segmentCount }, (_, index) => ruinedSector(index));
  const forestSections = sectors.flatMap((sector, index) => sector === 'forest' ? [index] : []);
  const citySections = sectors.filter(sector => sector === 'city');

  assert.equal(forestSections.length, 3);
  assert.equal(citySections.length, RUNNER_CONFIG.segmentCount - forestSections.length);
  assert.deepEqual(forestSections, [6, 7, 8]);
});
