// Tests for scripts/ota.mjs. Run with: node --test scripts/ota.test.mjs
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import {
  BINDING_PATH,
  DESCRIPTORS_DIR,
  MAX_ARCHIVE_BYTES,
  VECTORS_PATH,
  archiveOf,
  buildOf,
  check,
  contentDigest,
  descriptorPayload,
  pinnedKeys,
  publicKeyRawFromSeed,
  root,
  signEnvelope,
  staleDependencies,
  tarOf,
  untar,
  verifyEnvelope,
} from './ota.mjs';

const SHA = 'ab'.repeat(32);
const seed = Buffer.alloc(32, 0x11);
const publicKey = publicKeyRawFromSeed(seed);
const install = { platform: 'android', build: '1.1.0+23', seq: 3, sha256: SHA, size: 100 };

/** The files of testdata/ota_tool_archive.tar.gz, which the Go binding's tests unpack. */
export const FIXTURE_FILES = new Map([
  ['bundle.hbc', Buffer.from('bytecode')],
  ['drawable-mdpi/src_assets_image.png', Buffer.from('png')],
  [
    `assets/node_modules/@scope/${'deep/'.repeat(14)}heading@2x.png`,
    Buffer.from('a name longer than one hundred bytes'),
  ],
  ['raw/empty.xml', Buffer.alloc(0)],
]);

function checkout(files) {
  const directory = mkdtempSync(join(tmpdir(), 'ota-tool-test-'));
  const write = (path, text) => {
    mkdirSync(join(directory, path, '..'), { recursive: true });
    writeFileSync(join(directory, path), text);
  };
  write(VECTORS_PATH, readFileSync(join(root, VECTORS_PATH)));
  write(BINDING_PATH, 'var openRungOtaSigningKeys = []string{}\n');
  for (const [path, text] of Object.entries(files)) {
    write(path, text);
  }
  return { directory, cleanup: () => rmSync(directory, { recursive: true, force: true }) };
}

const binding = (...keys) =>
  `var openRungOtaSigningKeys = []string{${keys.map((key) => `\n\t"${key.toString('hex')}",`).join('')}\n}\n`;

test('a tar round-trips, sorted, with long names split and no owner or time', () => {
  const tar = tarOf(FIXTURE_FILES);
  assert.equal(tar.length % 512, 0);
  const files = untar(tar);
  assert.deepEqual([...files.keys()], [...FIXTURE_FILES.keys()].sort());
  for (const [name, body] of FIXTURE_FILES) {
    assert.ok(files.get(name).equals(body), name);
  }
  // Order of insertion never changes the bytes.
  assert.ok(tarOf(new Map([...FIXTURE_FILES].reverse())).equals(tar));
  // The owner and time fields of the first header are all zero.
  assert.equal(tar.subarray(108, 124).toString('ascii'), '0000000\0' + '0000000\0');
  assert.equal(tar.subarray(136, 148).toString('ascii'), '00000000000\0');
  assert.throws(() => tarOf(new Map([['x'.repeat(101), Buffer.alloc(1)]])), /too long/);
});

test('the committed fixture is what this tool writes', () => {
  const fixture = readFileSync(join(root, 'testdata/ota_tool_archive.tar.gz'));
  // Compressed bytes may differ between machines; the tar inside may not.
  assert.ok(gunzipSync(fixture).equals(tarOf(FIXTURE_FILES)));
  assert.ok(gunzipSync(archiveOf(FIXTURE_FILES)).equals(tarOf(FIXTURE_FILES)));
});

test('the content digest ignores compression and order, and sees every byte and name', () => {
  const digest = contentDigest(FIXTURE_FILES);
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(contentDigest(untar(gunzipSync(archiveOf(FIXTURE_FILES)))), digest);
  assert.equal(contentDigest(new Map([...FIXTURE_FILES].reverse())), digest);
  const changed = new Map(FIXTURE_FILES).set('bundle.hbc', Buffer.from('bytecodf'));
  assert.notEqual(contentDigest(changed), digest);
  const renamed = new Map(FIXTURE_FILES);
  renamed.set('raw/other.xml', renamed.get('raw/empty.xml'));
  renamed.delete('raw/empty.xml');
  assert.notEqual(contentDigest(renamed), digest);
  assert.throws(() => contentDigest(new Map([['assets/x.png', Buffer.from('x')]])), /no bundle\.hbc/);
  assert.throws(() => contentDigest(new Map([['bundle.hbc', Buffer.alloc(0)]])), /no bundle\.hbc/);
});

test('an archive over the app limit is refused', () => {
  const incompressible = randomBytes(MAX_ARCHIVE_BYTES + 4096);
  assert.throws(() => archiveOf(new Map([['bundle.hbc', incompressible]])), /at most/);
});

test('a descriptor payload has one fixed form', () => {
  assert.equal(
    descriptorPayload(install),
    `{"schema":1,"kind":"ota-bundle","platform":"android","for_build":"1.1.0+23","seq":3,"sha256":"${SHA}","size":100,"canary":false}`,
  );
  assert.equal(
    descriptorPayload({ platform: 'ios', build: '1.1.0+23', seq: 4, sha256: null }),
    '{"schema":1,"kind":"ota-bundle","platform":"ios","for_build":"1.1.0+23","seq":4,"sha256":null}',
  );
  assert.match(descriptorPayload({ ...install, canary: true }), /"canary":true\}$/);
});

test('a descriptor the app would refuse is never written', () => {
  for (const [name, fields] of Object.entries({
    'unknown platform': { platform: 'desktop' },
    'build without a number': { build: '1.1.0' },
    'build with a prefix': { build: 'v1.1.0+23' },
    'sequence zero': { seq: 0 },
    'fractional sequence': { seq: 1.5 },
    'sequence as text': { seq: '3' },
    'sequence not a number': { seq: Number.NaN },
    'uppercase hash': { sha256: SHA.toUpperCase() },
    'short hash': { sha256: SHA.slice(2) },
    'no size': { size: undefined },
    'size zero': { size: 0 },
    'size over the limit': { size: MAX_ARCHIVE_BYTES + 1 },
    'tombstone with a size': { sha256: null },
    'tombstone canary': { sha256: null, size: undefined, canary: true },
  })) {
    assert.throws(() => descriptorPayload({ ...install, ...fields }), Error, name);
  }
});

test('a signed envelope verifies only against its key and only unchanged', () => {
  const envelope = signEnvelope(seed, descriptorPayload({ ...install, canary: true }));
  assert.deepEqual(verifyEnvelope(envelope, [publicKey]), { ...install, canary: true });
  assert.deepEqual(
    verifyEnvelope(signEnvelope(seed, descriptorPayload({ platform: 'ios', build: '1.1.0+23', seq: 4, sha256: null })), [publicKey]),
    { platform: 'ios', build: '1.1.0+23', seq: 4, sha256: null, size: undefined, canary: false },
  );

  const stranger = publicKeyRawFromSeed(Buffer.alloc(32, 0x22));
  assert.throws(() => verifyEnvelope(envelope, [stranger]), /does not verify/);
  assert.throws(() => verifyEnvelope(envelope, []), /does not verify/);
  const other = Buffer.from(descriptorPayload({ ...install, seq: 4 })).toString('base64');
  assert.throws(() => verifyEnvelope({ ...envelope, payload_b64: other }, [publicKey]), /does not verify/);
  assert.throws(() => verifyEnvelope({ ...envelope, sig: undefined }, [publicKey]), /needs payload_b64 and sig/);
  assert.throws(() => verifyEnvelope({ ...envelope, sig: envelope.sig.replace('ed25519', 'rsa') }, [publicKey]), /sig must be/);
  assert.throws(() => verifyEnvelope({ ...envelope, schema: 2 }, [publicKey]), /schema/);

  // A payload that is correctly signed but is not a descriptor is refused as well.
  for (const payload of ['not json', '{"schema":1,"kind":"update-manifest"}', JSON.stringify({ schema: 1, kind: 'ota-bundle', platform: 'android' })]) {
    assert.throws(() => verifyEnvelope(signEnvelope(seed, payload), [publicKey]), Error, payload);
  }
});

test('pinned keys are read from the binding source', () => {
  assert.deepEqual(pinnedKeys(binding()), []);
  assert.deepEqual(pinnedKeys(binding(publicKey)), [publicKey]);
  assert.throws(() => pinnedKeys('package libbox\n'), /cannot find/);
  assert.throws(() => pinnedKeys('var openRungOtaSigningKeys = []string{"ABCD"}'), /not 64 lowercase hex/);
  // The real binding parses, whatever it pins today.
  assert.ok(Array.isArray(pinnedKeys()));
});

test('the build is read from the checkout', () => {
  const { directory, cleanup } = checkout({
    'package.json': '{"version":"1.2.3"}',
    'android/app/build.gradle': 'android {\n    defaultConfig {\n        versionCode 45\n        versionName appVersionName\n    }\n}\n',
    'ios/project.yml': 'settings:\n  base:\n    CURRENT_PROJECT_VERSION: "67"\n',
  });
  try {
    assert.equal(buildOf('android', directory), '1.2.3+45');
    assert.equal(buildOf('ios', directory), '1.2.3+67');
    writeFileSync(join(directory, 'ios/project.yml'), 'settings: {}\n');
    assert.throws(() => buildOf('ios', directory), /cannot find the build number/);
  } finally {
    cleanup();
  }
  assert.match(buildOf('android'), /^\d+\.\d+\.\d+\+\d+$/);
  assert.match(buildOf('ios'), /^\d+\.\d+\.\d+\+\d+$/);
});

test('dependencies that differ from the lockfile are reported', () => {
  const locked = {
    '': { version: '1.0.0' },
    'node_modules/a': { version: '1.0.0' },
    'node_modules/b': { version: '2.0.0' },
    'node_modules/only-on-linux': { version: '1.0.0', optional: true },
  };
  const { directory, cleanup } = checkout({ 'package-lock.json': JSON.stringify({ packages: locked }) });
  const installed = (packages) => {
    mkdirSync(join(directory, 'node_modules'), { recursive: true });
    writeFileSync(join(directory, 'node_modules/.package-lock.json'), JSON.stringify({ packages }));
  };
  try {
    assert.deepEqual(staleDependencies(directory), ['node_modules is missing']);
    installed({ 'node_modules/a': { version: '1.0.0' }, 'node_modules/b': { version: '2.0.0' } });
    assert.deepEqual(staleDependencies(directory), []);
    installed({ 'node_modules/a': { version: '1.0.0' }, 'node_modules/b': { version: '1.9.0' } });
    assert.match(staleDependencies(directory).join('\n'), /node_modules\/b: installed 1\.9\.0, locked 2\.0\.0/);
    installed({ 'node_modules/a': { version: '1.0.0' } });
    assert.match(staleDependencies(directory).join('\n'), /node_modules\/b: locked 2\.0\.0, not installed/);
    installed({ 'node_modules/a': { version: '1.0.0' }, 'node_modules/b': { version: '2.0.0' }, 'node_modules/extra': { version: '1.0.0' } });
    assert.match(staleDependencies(directory).join('\n'), /node_modules\/extra: installed 1\.0\.0, locked nothing/);
  } finally {
    cleanup();
  }
});

test('check accepts the repository as it is', () => {
  assert.deepEqual(check(), []);
});

test('check refuses descriptors no app would accept, and a pinned test key', () => {
  const envelope = (fields, signer = seed) => JSON.stringify(signEnvelope(signer, descriptorPayload({ ...install, ...fields })));
  const run = (files) => {
    const { directory, cleanup } = checkout(files);
    try {
      return check(directory).join('\n');
    } finally {
      cleanup();
    }
  };
  const name = `${DESCRIPTORS_DIR}/android-1.1.0+23.json`;

  assert.equal(run({ [BINDING_PATH]: binding(publicKey), [name]: envelope({}) }), '');
  assert.equal(run({ [BINDING_PATH]: binding(publicKey), [`${DESCRIPTORS_DIR}/README.md`]: 'not a descriptor' }), '');
  assert.match(run({ [name]: envelope({}) }), /does not verify against any pinned key/);
  assert.match(
    run({ [BINDING_PATH]: binding(publicKey), [name]: envelope({}, Buffer.alloc(32, 0x22)) }),
    /does not verify against any pinned key/,
  );
  assert.match(
    run({ [BINDING_PATH]: binding(publicKey), [name]: envelope({ platform: 'ios' }) }),
    /belongs in ios-1\.1\.0\+23\.json/,
  );
  assert.match(
    run({ [BINDING_PATH]: binding(publicKey), [name]: envelope({ build: '1.1.0+24' }) }),
    /belongs in android-1\.1\.0\+24\.json/,
  );
  assert.match(run({ [BINDING_PATH]: binding(publicKey), [name]: '{ not json' }), /release\/ota\/android-1\.1\.0\+23\.json/);

  const vectors = JSON.parse(readFileSync(join(root, VECTORS_PATH), 'utf8'));
  const testKey = Buffer.from(vectors.test_key.public_key_hex, 'hex');
  assert.match(run({ [BINDING_PATH]: binding(testKey) }), /test key is pinned/);

  const tampered = structuredClone(vectors);
  tampered.vectors[0].sig = tampered.vectors[1].sig;
  assert.match(run({ [VECTORS_PATH]: JSON.stringify(tampered) }), /ota_descriptor_vectors\.json/);
});
