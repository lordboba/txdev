import assert from 'node:assert/strict';
import test from 'node:test';

import {
  companyRun,
  companyTags,
  experienceGroups,
  experiences,
} from './experienceData.ts';

test('groups and Bench views are derived from canonical experience records', () => {
  assert.deepEqual(
    experienceGroups.flatMap((group) => group.items),
    experienceGroups.flatMap((group) =>
      experiences.filter((experience) => experience.status === group.status),
    ),
  );

  const benchRecords = experiences
    .flatMap((experience) =>
      experience.bench ? [{ experience, bench: experience.bench }] : [],
    )
    .toSorted((left, right) => left.bench.order - right.bench.order);

  assert.deepEqual(
    companyTags.map((tag) => tag.mark),
    benchRecords.map(({ bench }) => bench.mark),
  );
  assert.deepEqual(
    companyRun.map((entry) => entry.company),
    benchRecords
      .filter(({ bench }) => bench.run !== null)
      .map(({ bench }) => bench.mark),
  );

  for (const tag of companyTags) {
    const canonical = experiences.find(
      (experience) => experience.company === tag.org,
    );

    assert.ok(canonical, `missing canonical experience for ${tag.org}`);
    assert.equal(tag.role, canonical.role);
    assert.equal(tag.period, canonical.period);
    assert.equal(tag.summary, canonical.summary);
    assert.equal(tag.proof, canonical.proof);
    assert.deepEqual(tag.focus, canonical.focus);
  }
});
