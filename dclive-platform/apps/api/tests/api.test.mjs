import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServer } from '../dist/server.js';

test('GET /api/health returns DCLive service metadata', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.service, 'DCLive Multi-Platform API');
    assert.equal(body.tagline, 'We Care... We Share... & We Are on Air!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET /api/broadcasts/active returns null when off air', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/broadcasts/active`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.broadcast, null);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
