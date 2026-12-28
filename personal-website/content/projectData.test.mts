import assert from 'node:assert/strict';
import test from 'node:test';

import { featuredProjects, projects, sideProjects } from './projectData.ts';

test('featured and side projects are derived from one canonical catalog', () => {
  assert.equal(
    new Set(projects.map((project) => project.title)).size,
    projects.length,
  );
  assert.deepEqual(
    featuredProjects.map((project) => project.title),
    ['iCalarms', 'Personal Env', 'Med Negotiate', 'UCLA Krillion'],
  );

  for (const featured of featuredProjects) {
    assert.match(featured.image, /^\/projects\/.+\.(?:png|jpe?g|webp|svg)$/);
    assert.match(featured.link, /^https:\/\//);
    const canonical = projects.find(
      (project) => project.title === featured.title,
    );

    assert.ok(canonical, `missing canonical project for ${featured.title}`);
    assert.ok(canonical.bench, `missing Bench data for ${featured.title}`);
    assert.equal(featured.role, canonical.bench.role);
    assert.equal(featured.description, canonical.bench.description);
    assert.equal(featured.accent, canonical.bench.accent);
    assert.equal(featured.image, canonical.bench.image ?? canonical.image);
    assert.equal(featured.link, canonical.link);
  }

  assert.deepEqual(
    sideProjects.map((project) => project.title),
    projects
      .filter((project) => !project.bench)
      .map((project) => project.title),
  );
});
