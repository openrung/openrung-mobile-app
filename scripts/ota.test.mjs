// Tests for scripts/ota.mjs. Run with: node --test scripts/ota.test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';

import {
  BINDING_PATH,
  DESCRIPTORS_DIR,
  MAX_ARCHIVE_BYTES,
  MAX_OFFERS_PER_PLATFORM,
  VECTORS_PATH,
  archiveName,
  archiveOf,
  buildAt,
  buildOf,
  check,
  collect,
  contentDigest,
  descriptorPayload,
  guardSource,
  manifestOffers,
  pinnedKeys,
  publicKeyRawFromSeed,
  root,
  signEnvelope,
  staleDependencies,
  tarOf,
  untar,
  verify,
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
  return { directory, write, cleanup: () => rmSync(directory, { recursive: true, force: true }) };
}

/** A checkout that is a git repository. `commit` writes files (null removes one), commits and tags. */
function repository(files) {
  const made = checkout(files);
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args],
      { cwd: made.directory, stdio: 'pipe' },
    );
  git('init', '-q', '-b', 'main');
  const commit = (tag, changes = {}) => {
    for (const [path, text] of Object.entries(changes)) {
      if (text === null) {
        rmSync(join(made.directory, path));
      } else {
        made.write(path, text);
      }
    }
    git('add', '-A');
    git('commit', '-q', '--allow-empty', '-m', tag);
    git('tag', tag);
  };
  return { ...made, git, commit };
}

const RELEASE = {
  'package.json': '{"version":"1.2.3","dependencies":{"react-native":"0.86.0"}}',
  'android/app/build.gradle': 'android {\n    defaultConfig {\n        versionCode 45\n    }\n}\n',
  'ios/project.yml': 'settings:\n  base:\n    CURRENT_PROJECT_VERSION: "67"\n',
  'App.tsx': 'export default function App() {}\n',
  'index.js': 'register();\n',
  'app.json': '{"name":"App"}',
  'src/screens/Home.tsx': 'export const title = "Home";\n',
};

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
  assert.throws(() => buildOf('desktop'), /platform must be/);
});

test('a source may differ from its release only in over-the-air source', () => {
  const { directory, commit, git, cleanup } = repository(RELEASE);
  const refused = (tag) => guardSource(`refs/tags/${tag}`, directory).refused;
  try {
    commit('v1.2.3');
    assert.deepEqual(guardSource('refs/tags/v1.2.3', directory).changed, []);

    commit('ota/1.2.3-r1', {
      'App.tsx': 'export default function App() { return null; }\n',
      'index.js': 'register(1);\n',
      'src/screens/Home.tsx': 'export const title = "Start";\n',
      'src/assets/new.png': 'png',
      '__tests__/home.test.ts': 'test("x", () => {});\n',
      'docs/NOTES.md': 'notes\n',
    });
    const guard = guardSource('refs/tags/ota/1.2.3-r1', directory);
    assert.deepEqual(guard.refused, []);
    assert.equal(guard.changed.length, 6);
    assert.equal(guard.base, 'v1.2.3');
    assert.match(guard.commit, /^[0-9a-f]{40}$/);
    assert.equal(buildAt('android', guard.commit, directory), '1.2.3+45');
    assert.equal(buildAt('ios', guard.commit, directory), '1.2.3+67');
    // Any revision is accepted, not only a tag.
    assert.deepEqual(guardSource('HEAD', directory).refused, []);

    // Each of these reaches an installed app only through a store build.
    for (const [tag, changes, expected] of [
      ['native-android', { 'android/app/build.gradle': 'android {\n    defaultConfig {\n        versionCode 46\n    }\n}\n' }, ['android/app/build.gradle']],
      ['native-ios', { 'ios/OpenRung/New.swift': 'import UIKit\n' }, ['ios/OpenRung/New.swift']],
      ['dependency', { 'package.json': '{"version":"1.2.3","dependencies":{"react-native":"0.87.0"}}' }, ['package.json']],
      ['lockfile', { 'package-lock.json': '{}' }, ['package-lock.json']],
      ['app-name', { 'app.json': '{"name":"Other"}' }, ['app.json']],
      ['bundler', { 'metro.config.js': 'module.exports = {};\n' }, ['metro.config.js']],
      ['tooling', { 'scripts/ota.mjs': '// changed\n' }, ['scripts/ota.mjs']],
      ['similar-names', { 'srcs/x.ts': 'x', 'App.tsx.orig': 'x', 'docs.md': 'x' }, ['App.tsx.orig', 'docs.md', 'srcs/x.ts']],
      ['moved-out', { 'src/screens/Home.tsx': null, 'scripts/Home.tsx': 'export const title = "Start";\n' }, ['scripts/Home.tsx']],
      ['removed', { 'app.json': null }, ['app.json']],
    ]) {
      git('checkout', '-q', 'ota/1.2.3-r1');
      commit(tag, changes);
      assert.deepEqual(refused(tag), expected, tag);
    }

    git('checkout', '-q', 'ota/1.2.3-r1');
    commit('unreleased', { 'package.json': '{"version":"9.9.9"}' });
    assert.throws(() => guardSource('refs/tags/unreleased', directory), /no release tag v9\.9\.9/);
    assert.throws(() => guardSource('refs/tags/missing', directory), /not a commit/);
    assert.throws(() => guardSource('--output=/tmp/x', directory), /not a commit/);
  } finally {
    cleanup();
  }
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
  const envelope = (fields, signer = seed, extra = { source: 'ota/1.1.0-r3' }) =>
    JSON.stringify({ ...signEnvelope(signer, descriptorPayload({ ...install, ...fields })), ...extra });
  const tombstone = { sha256: null, size: undefined };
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

  // An archive names the public tag it was built from; a tombstone has nothing to name.
  for (const extra of [{}, { source: '' }, { source: 3 }, { source: '-rf' }, { source: 'a tag' }, { source: 'v1;rm' }]) {
    assert.match(run({ [BINDING_PATH]: binding(publicKey), [name]: envelope({}, seed, extra) }), /needs "source"/, JSON.stringify(extra));
  }
  assert.equal(run({ [BINDING_PATH]: binding(publicKey), [name]: envelope(tombstone, seed, {}) }), '');
  assert.match(run({ [BINDING_PATH]: binding(publicKey), [name]: envelope(tombstone) }), /tombstone names no source/);
  assert.match(
    run({ [BINDING_PATH]: binding(publicKey), [name]: envelope({}, seed, { source: 'ota/1.1.0-r3', note: 'x' }) }),
    /unknown field "note"/,
  );

  const builds = (count) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `${DESCRIPTORS_DIR}/android-1.1.${index}+23.json`,
        envelope({ build: `1.1.${index}+23` }),
      ]),
    );
  assert.equal(run({ [BINDING_PATH]: binding(publicKey), ...builds(MAX_OFFERS_PER_PLATFORM) }), '');
  assert.match(
    run({ [BINDING_PATH]: binding(publicKey), ...builds(MAX_OFFERS_PER_PLATFORM + 1) }),
    /5 descriptors for android; keep at most 4/,
  );

  const vectors = JSON.parse(readFileSync(join(root, VECTORS_PATH), 'utf8'));
  const testKey = Buffer.from(vectors.test_key.public_key_hex, 'hex');
  assert.match(run({ [BINDING_PATH]: binding(testKey) }), /test key is pinned/);

  const tampered = structuredClone(vectors);
  tampered.vectors[0].sig = tampered.vectors[1].sig;
  assert.match(run({ [VECTORS_PATH]: JSON.stringify(tampered) }), /ota_descriptor_vectors\.json/);
});

test('the manifest carries each platform\'s envelopes unchanged and nothing else', () => {
  const sign = (fields) => signEnvelope(seed, descriptorPayload({ ...install, ...fields }));
  const android = sign({});
  const older = sign({ build: '1.0.9+22' });
  const ios = sign({ platform: 'ios', sha256: null, size: undefined });
  const { directory, cleanup } = checkout({
    [BINDING_PATH]: binding(publicKey),
    [`${DESCRIPTORS_DIR}/android-1.1.0+23.json`]: JSON.stringify({ ...android, source: 'ota/1.1.0-r3' }),
    [`${DESCRIPTORS_DIR}/android-1.0.9+22.json`]: JSON.stringify({ source: 'ota/1.0.9-r3', ...older }),
    [`${DESCRIPTORS_DIR}/ios-1.1.0+23.json`]: JSON.stringify(ios),
  });
  try {
    // Sorted by file name, so the same descriptors always give the same manifest bytes.
    assert.deepEqual(manifestOffers(directory), { android: [older, android], ios: [ios] });
    // Exactly the fields of the envelopes the binding's own tests verify.
    const vectors = JSON.parse(readFileSync(join(root, VECTORS_PATH), 'utf8'));
    assert.deepEqual(
      Object.keys(manifestOffers(directory).android[0]).sort(),
      Object.keys(JSON.parse(vectors.vectors[0].envelope_json)).sort(),
    );

    writeFileSync(join(directory, BINDING_PATH), binding());
    assert.throws(() => manifestOffers(directory), /does not verify against any pinned key/);
  } finally {
    cleanup();
  }
  assert.deepEqual(manifestOffers(), { android: [], ios: [] });
});

test('verify accepts only the signed archive of a guarded tag that builds the same files', async () => {
  const archive = archiveOf(FIXTURE_FILES);
  const sha256 = createHash('sha256').update(archive).digest('hex');
  const fields = { platform: 'android', build: '1.2.3+45', seq: 3, sha256, size: archive.length };
  const descriptor = (overrides = {}, source = 'ota/1.2.3-r1') => {
    const merged = { ...fields, ...overrides };
    return {
      [`${DESCRIPTORS_DIR}/${merged.platform}-${merged.build}.json`]: JSON.stringify({
        ...signEnvelope(seed, descriptorPayload(merged)),
        ...(merged.sha256 === null ? {} : { source }),
      }),
    };
  };
  const built = [];
  let cleaned = 0;
  const builder = (digest = contentDigest(FIXTURE_FILES)) => ({
    contentDigest: (commit, platform) => (built.push(`${platform} ${commit}`), digest),
    cleanup: () => cleaned++,
  });

  const { directory, write, commit, git, cleanup } = repository({ ...RELEASE, [BINDING_PATH]: binding(publicKey) });
  const archives = join(directory, 'archives');
  const run = async (files, options = {}) => {
    rmSync(join(directory, DESCRIPTORS_DIR), { recursive: true, force: true });
    rmSync(archives, { recursive: true, force: true });
    write(`archives/${archiveName(sha256)}`, archive);
    for (const [path, text] of Object.entries(files)) {
      write(path, text);
    }
    return verify({ checkout: directory, archivesDir: archives, builder: builder(), ...options });
  };
  try {
    commit('v1.2.3');
    commit('ota/1.2.3-r1', { 'src/screens/Home.tsx': 'export const title = "Start";\n' });
    const source = git('rev-parse', 'ota/1.2.3-r1').toString().trim();
    commit('ota/native', { 'ios/OpenRung/New.swift': 'import UIKit\n' });

    const lines = await run(descriptor());
    assert.equal(lines.length, 1);
    assert.match(lines[0], /android-1\.2\.3\+45\.json: seq 3 is the tag ota\/1\.2\.3-r1 .*over v1\.2\.3/);
    assert.deepEqual(built, [`android ${source}`]);
    assert.equal(cleaned, 1);

    // The archive may also sit in a folder per platform, as `build` writes it.
    rmSync(join(archives, archiveName(sha256)));
    write(`archives/android/${archiveName(sha256)}`, archive);
    assert.equal((await verify({ checkout: directory, archivesDir: archives, builder: builder() })).length, 1);

    // A tombstone has no archive and needs no build.
    built.length = 0;
    assert.deepEqual(await run(descriptor({ sha256: null, size: undefined })), []);
    assert.deepEqual(built, []);

    await assert.rejects(run(descriptor(), { builder: builder('0'.repeat(64)) }), /the signed archive holds .* builds 0{64}/);
    await assert.rejects(run(descriptor({}, 'ota/native')), /changes what a store build of v1\.2\.3 compiles in[^]*ios\/OpenRung\/New\.swift/);
    await assert.rejects(run(descriptor({}, 'ota/missing')), /not a commit/);
    await assert.rejects(run(descriptor({ build: '1.2.3+46' })), /builds 1\.2\.3\+45, and the descriptor is for 1\.2\.3\+46/);
    await assert.rejects(run(descriptor({ platform: 'ios', build: '1.2.3+45' })), /builds 1\.2\.3\+67/);
    await assert.rejects(run(descriptor({ size: archive.length + 1 })), /not the archive its descriptor signs/);
    await assert.rejects(run(descriptor({ sha256: 'cd'.repeat(32) })), /ota-(cd){32}\.tar\.gz is not in/);
    await assert.rejects(run({ ...descriptor(), [`archives/${archiveName(sha256)}`]: archiveOf(new Map(FIXTURE_FILES).set('extra.txt', Buffer.from('x'))) }), /not the archive its descriptor signs/);
    await assert.rejects(run({ ...descriptor(), [BINDING_PATH]: binding() }), /does not verify against any pinned key/);
    // Whatever went wrong, the build folders are removed.
    assert.equal(cleaned, 12);
  } finally {
    cleanup();
  }
});

test('collect writes the signed archives by hash and refuses any other bytes', async () => {
  const archive = archiveOf(FIXTURE_FILES);
  const sha256 = createHash('sha256').update(archive).digest('hex');
  const envelope = (platform, fields) =>
    JSON.stringify({
      ...signEnvelope(seed, descriptorPayload({ platform, build: '1.2.3+45', seq: 3, ...fields })),
      ...(fields.sha256 === null ? {} : { source: 'ota/1.2.3-r1' }),
    });
  const { directory, write, cleanup } = checkout({
    [BINDING_PATH]: binding(publicKey),
    [`${DESCRIPTORS_DIR}/android-1.2.3+45.json`]: envelope('android', { sha256, size: archive.length }),
    [`${DESCRIPTORS_DIR}/ios-1.2.3+45.json`]: envelope('ios', { sha256: null }),
    [`archives/${archiveName(sha256)}`]: archive,
  });
  const out = join(directory, 'out');
  try {
    assert.deepEqual(await collect(out, { checkout: directory, archivesDir: join(directory, 'archives') }), [sha256]);
    assert.ok(readFileSync(join(out, sha256)).equals(archive));

    write(`archives/${archiveName(sha256)}`, Buffer.concat([archive, Buffer.from('x')]));
    rmSync(out, { recursive: true });
    await assert.rejects(collect(out, { checkout: directory, archivesDir: join(directory, 'archives') }), /not the archive its descriptor signs/);
    assert.equal(existsSync(join(out, sha256)), false);
  } finally {
    cleanup();
  }
});
