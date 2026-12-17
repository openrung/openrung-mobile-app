#!/usr/bin/env node
// Over-the-air UI bundle tool (docs/OTA_BUNDLES.md). Uses only node built-ins.
//
//   node scripts/ota.mjs build --platform android|ios [--source TAG] [--out DIR]
//       Builds the bundle archive by the one fixed recipe and writes
//       DIR/<platform>/ota-<sha256>.tar.gz and build.json (archive hash and size, the build it
//       is for, and a content digest). With --source it builds that tag in a clean folder, with
//       its own `npm ci`, as `verify` does: this is how an archive that will be signed is built.
//       Without it, it builds this checkout as it is, and refuses a node_modules that differs
//       from package-lock.json.
//   node scripts/ota.mjs digest ARCHIVE
//       Prints the content digest of an archive. Two machines that built the same source agree
//       on the content digest even when their compressed archives differ byte for byte.
//   node scripts/ota.mjs sign --platform android|ios --seq N --archive ARCHIVE --source TAG [--canary]
//   node scripts/ota.mjs sign --platform android|ios --seq N --tombstone [--build B]
//       Signs a descriptor with the seed in OPENRUNG_OTA_SIGNING_SEED_B64 and writes it to
//       release/ota/<platform>-<build>.json (or --out FILE). The seed's public key must be
//       pinned in the binding. TAG is the public tag of the source the archive was built from;
//       it must pass `guard`, and the build is read from it.
//       --allow-unpinned --out FILE signs with a key that is not pinned, for a development
//       engine and the committed test key only; such a descriptor never goes under release/ota.
//   node scripts/ota.mjs guard --source REF
//       Refuses a source that differs from its release tag (v<version>) in anything a store
//       build compiles in: only the paths in OTA_SOURCE_PATHS may change.
//   node scripts/ota.mjs check
//       Verifies the committed signing vectors against this signer and every descriptor under
//       release/ota against the pinned keys. Runs in CI.
//   node scripts/ota.mjs verify [--archives DIR]
//       For every descriptor under release/ota: takes its archive (from the release of that
//       version, or from DIR), checks it is the signed one, runs `guard` on its source tag,
//       builds that tag in a clean folder and compares content digests. Runs in CI on a pull
//       request that changes release/ota. Needs the tags, npm and the network.
//   node scripts/ota.mjs collect --out DIR [--archives DIR]
//       Writes each signed archive to DIR/<sha256>, for the publisher to upload.
//   node scripts/ota.mjs keygen
//       Prints a fresh keypair as JSON. seed_b64 is SECRET: it stays offline with the operator
//       and never goes to CI. public_key_hex is what gets pinned in the binding.

import {
  createHash,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  sign as ed25519Sign,
  verify as ed25519Verify,
} from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

export const SEED_ENV = 'OPENRUNG_OTA_SIGNING_SEED_B64';
export const VECTORS_PATH = 'testdata/ota_descriptor_vectors.json';
export const BINDING_PATH = 'android/punchbridge/ota_binding.go';
export const DESCRIPTORS_DIR = 'release/ota';
export const BUNDLE_FILE = 'bundle.hbc';
export const PLATFORMS = ['android', 'ios'];
/** The binding refuses a larger archive (openRungOtaMaxArchiveBytes). */
export const MAX_ARCHIVE_BYTES = 8 * 1024 * 1024;
/** One descriptor per build, for the few builds still in use. The binding reads at most eight. */
export const MAX_OFFERS_PER_PLATFORM = 4;
/**
 * What an over-the-air source may change relative to the release it is for. A store build
 * compiles everything else in, or builds from it, so a change there cannot reach an installed
 * app and is refused. A name ending in "/" is a folder.
 */
export const OTA_SOURCE_PATHS = ['App.tsx', 'index.js', 'src/', '__tests__/', 'docs/'];
const MAX_SEQ = 2 ** 53;
const SHA256_RE = /^[0-9a-f]{64}$/;
const BUILD_RE = /^\d+\.\d+\.\d+\+\d+$/;
const TAG_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const REPOSITORY = process.env.GITHUB_REPOSITORY || 'openrung/openrung-mobile-app';

function fail(message) {
  throw new Error(message);
}

const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');

// --- Ed25519 over raw 32-byte seeds -----------------------------------------------------------

const PKCS8_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');
const SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

function privateKeyFromSeed(seed) {
  if (seed.length !== 32) {
    fail(`Ed25519 seed must be 32 bytes, got ${seed.length}`);
  }
  return createPrivateKey({ key: Buffer.concat([PKCS8_PREFIX, seed]), format: 'der', type: 'pkcs8' });
}

export function publicKeyRawFromSeed(seed) {
  const spki = createPublicKey(privateKeyFromSeed(seed)).export({ format: 'der', type: 'spki' });
  return Buffer.from(spki.subarray(spki.length - 32));
}

/** key_id = lowercase hex of the first 8 bytes of SHA-256 over the raw public key. */
export function keyIdOf(rawPublicKey) {
  return sha256Hex(rawPublicKey).slice(0, 16);
}

function verifyBytes(rawPublicKey, bytes, signature) {
  try {
    const key = createPublicKey({
      key: Buffer.concat([SPKI_PREFIX, rawPublicKey]),
      format: 'der',
      type: 'spki',
    });
    return ed25519Verify(null, bytes, key, signature);
  } catch {
    return false;
  }
}

// --- Descriptors ------------------------------------------------------------------------------

/**
 * The exact payload bytes that get signed. The field order is fixed so that the same descriptor
 * always gives the same bytes, and with Ed25519 the same signature.
 */
export function descriptorPayload({ platform, build, seq, sha256, size, canary = false }) {
  if (!PLATFORMS.includes(platform)) {
    fail(`platform must be one of ${PLATFORMS.join(', ')}`);
  }
  if (typeof build !== 'string' || !BUILD_RE.test(build)) {
    fail(`build must look like 1.2.3+45, got ${JSON.stringify(build)}`);
  }
  if (!Number.isSafeInteger(seq) || seq < 1 || seq > MAX_SEQ) {
    fail(`seq must be a positive integer, got ${JSON.stringify(seq)}`);
  }
  const head = { schema: 1, kind: 'ota-bundle', platform, for_build: build, seq };
  if (sha256 === null) {
    if (size !== undefined || canary) {
      fail('a tombstone has no size and is never a canary');
    }
    return JSON.stringify({ ...head, sha256: null });
  }
  if (typeof sha256 !== 'string' || !SHA256_RE.test(sha256)) {
    fail('sha256 must be 64 lowercase hex characters');
  }
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_ARCHIVE_BYTES) {
    fail(`size must be between 1 and ${MAX_ARCHIVE_BYTES} bytes, got ${JSON.stringify(size)}`);
  }
  return JSON.stringify({ ...head, sha256, size, canary: canary === true });
}

/** Wraps a payload in the signed envelope the binding verifies. */
export function signEnvelope(seed, payload) {
  const bytes = Buffer.from(payload, 'utf8');
  const signature = ed25519Sign(null, bytes, privateKeyFromSeed(seed));
  return {
    schema: 1,
    payload_b64: bytes.toString('base64'),
    sig: `ed25519;${keyIdOf(publicKeyRawFromSeed(seed))};${signature.toString('base64')}`,
  };
}

/**
 * Verifies an envelope against raw public keys and returns its descriptor fields. Mirrors the
 * binding's rules closely enough to catch a descriptor the app would refuse.
 */
export function verifyEnvelope(envelope, rawPublicKeys) {
  if (typeof envelope !== 'object' || envelope === null || envelope.schema !== 1) {
    fail('envelope schema must be 1');
  }
  const { payload_b64: payloadB64, sig } = envelope;
  if (typeof payloadB64 !== 'string' || typeof sig !== 'string') {
    fail('envelope needs payload_b64 and sig');
  }
  const payload = Buffer.from(payloadB64, 'base64');
  if (payload.toString('base64') !== payloadB64) {
    fail('payload_b64 is not standard padded base64');
  }
  const fields = sig.split(';');
  if (fields.length !== 3 || fields[0] !== 'ed25519') {
    fail('sig must be ed25519;<key_id>;<base64 signature>');
  }
  const signature = Buffer.from(fields[2], 'base64');
  if (signature.length !== 64 || signature.toString('base64') !== fields[2]) {
    fail('signature is not 64 bytes of standard padded base64');
  }
  if (!rawPublicKeys.some((key) => verifyBytes(key, payload, signature))) {
    fail('signature does not verify against any pinned key');
  }
  let record;
  try {
    record = JSON.parse(payload.toString('utf8'));
  } catch {
    fail('payload is not JSON');
  }
  if (record === null || typeof record !== 'object' || record.schema !== 1 || record.kind !== 'ota-bundle') {
    fail('payload is not a schema 1 ota-bundle descriptor');
  }
  const descriptor = {
    platform: record.platform,
    build: record.for_build,
    seq: record.seq,
    sha256: record.sha256,
    size: record.size,
    canary: record.canary === true,
  };
  // Rebuilding the payload from its own fields checks every field rule in one place.
  descriptorPayload(descriptor);
  return descriptor;
}

/** The public keys pinned in the Go binding, as raw 32-byte buffers. */
export function pinnedKeys(bindingSource = readFileSync(join(root, BINDING_PATH), 'utf8')) {
  const match = /var openRungOtaSigningKeys = \[\]string\{([^}]*)\}/.exec(bindingSource);
  if (match === null) {
    fail(`${BINDING_PATH}: cannot find openRungOtaSigningKeys`);
  }
  return [...match[1].matchAll(/"([^"]*)"/g)].map(([, hex]) => {
    if (!SHA256_RE.test(hex)) {
      fail(`${BINDING_PATH}: pinned key ${JSON.stringify(hex)} is not 64 lowercase hex characters`);
    }
    return Buffer.from(hex, 'hex');
  });
}

function buildFrom(platform, read) {
  if (!PLATFORMS.includes(platform)) {
    fail(`platform must be one of ${PLATFORMS.join(', ')}`);
  }
  const version = JSON.parse(read('package.json')).version;
  const [file, pattern] =
    platform === 'android'
      ? ['android/app/build.gradle', /^\s*versionCode\s+(\d+)\s*$/m]
      : ['ios/project.yml', /^\s*CURRENT_PROJECT_VERSION:\s*"(\d+)"\s*$/m];
  const match = pattern.exec(read(file));
  if (match === null) {
    fail(`${file}: cannot find the build number`);
  }
  return `${version}+${match[1]}`;
}

/** "<version>+<build number>" of this checkout for a platform: what the installed app compares. */
export function buildOf(platform, checkout = root) {
  return buildFrom(platform, (file) => readFileSync(join(checkout, file), 'utf8'));
}

/** The same, read from a commit instead of the files on disk. */
export function buildAt(platform, commit, checkout = root) {
  return buildFrom(platform, (file) => git(['show', `${commit}:${file}`], checkout));
}

// --- Source -----------------------------------------------------------------------------------

function git(args, checkout) {
  return execFileSync('git', args, {
    cwd: checkout,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** The commit a revision names, or null when this repository has no such revision. */
export function commitOf(revision, checkout = root) {
  try {
    return git(['rev-parse', '--verify', '--quiet', '--end-of-options', `${revision}^{commit}`], checkout).trim();
  } catch {
    return null;
  }
}

/**
 * Compares a source with the release it is for: the tag v<version>, for the version in the
 * source's own package.json. `refused` lists every changed path outside OTA_SOURCE_PATHS.
 */
export function guardSource(revision, checkout = root) {
  const commit = commitOf(revision, checkout) ?? fail(`${revision} is not a commit in this repository`);
  const version = JSON.parse(git(['show', `${commit}:package.json`], checkout)).version;
  const base = `v${version}`;
  const baseCommit =
    commitOf(`refs/tags/${base}`, checkout) ??
    fail(`${revision} is version ${version}, and there is no release tag ${base} to compare it with (are the tags fetched?)`);
  const changed = git(['diff', '--name-only', '--no-renames', '-z', baseCommit, commit], checkout)
    .split('\0')
    .filter((path) => path !== '');
  const allowed = (path) =>
    OTA_SOURCE_PATHS.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));
  return { commit, base, changed, refused: changed.filter((path) => !allowed(path)) };
}

function guardedSource(revision, checkout) {
  const guard = guardSource(revision, checkout);
  if (guard.refused.length > 0) {
    fail(
      `${revision} changes what a store build of ${guard.base} compiles in, so an installed app cannot take it over the air:\n    ${guard.refused.join('\n    ')}\n  only these may change: ${OTA_SOURCE_PATHS.join(', ')}`,
    );
  }
  return guard;
}

// --- Committed descriptors --------------------------------------------------------------------

/**
 * Reads release/ota. A descriptor file is the signed envelope plus, for an archive, "source":
 * the public tag of the source it was built from. The tag is outside the signature: it only
 * tells `verify` what to build, and a wrong one fails there.
 */
export function descriptorFiles(checkout = root) {
  const entries = [];
  const errors = [];
  const directory = join(checkout, DESCRIPTORS_DIR);
  if (!existsSync(directory)) {
    return { entries, errors };
  }
  let keys = [];
  try {
    keys = pinnedKeys(readFileSync(join(checkout, BINDING_PATH), 'utf8'));
  } catch (error) {
    errors.push(`${BINDING_PATH}: ${error.message}`);
  }
  for (const name of readdirSync(directory).sort()) {
    if (!name.endsWith('.json')) {
      continue;
    }
    const path = `${DESCRIPTORS_DIR}/${name}`;
    try {
      const { schema, payload_b64: payloadB64, sig, source, ...unknown } = JSON.parse(readFileSync(join(directory, name), 'utf8'));
      const envelope = { schema, payload_b64: payloadB64, sig };
      const descriptor = verifyEnvelope(envelope, keys);
      if (name !== `${descriptor.platform}-${descriptor.build}.json`) {
        fail(`a descriptor for ${descriptor.platform} ${descriptor.build} belongs in ${descriptor.platform}-${descriptor.build}.json`);
      }
      if (Object.keys(unknown).length > 0) {
        fail(`unknown field ${JSON.stringify(Object.keys(unknown)[0])}`);
      }
      if (descriptor.sha256 === null ? source !== undefined : typeof source !== 'string' || !TAG_RE.test(source)) {
        fail(
          descriptor.sha256 === null
            ? 'a tombstone names no source'
            : 'needs "source": the tag of the source its archive was built from',
        );
      }
      entries.push({ path, envelope, descriptor, source });
    } catch (error) {
      errors.push(`${path}: ${error.message}`);
    }
  }
  for (const platform of PLATFORMS) {
    const count = entries.filter((entry) => entry.descriptor.platform === platform).length;
    if (count > MAX_OFFERS_PER_PLATFORM) {
      errors.push(`${DESCRIPTORS_DIR}: ${count} descriptors for ${platform}; keep at most ${MAX_OFFERS_PER_PLATFORM}, and remove those of builds no longer in use`);
    }
  }
  return { entries, errors };
}

function soundDescriptors(checkout) {
  const { entries, errors } = descriptorFiles(checkout);
  if (errors.length > 0) {
    fail(`\n  ${errors.join('\n  ')}`);
  }
  return entries;
}

/** The signed envelopes the update manifest carries in each platform section's `ota` list. */
export function manifestOffers(checkout = root) {
  const entries = soundDescriptors(checkout);
  return Object.fromEntries(
    PLATFORMS.map((platform) => [
      platform,
      entries.filter((entry) => entry.descriptor.platform === platform).map((entry) => entry.envelope),
    ]),
  );
}

// --- Archives ---------------------------------------------------------------------------------

/**
 * A plain ustar archive of regular files: sorted names, no owner, no time. The same files give
 * the same bytes on every machine. The binding creates folders as it unpacks, so none are listed.
 */
export function tarOf(files) {
  const blocks = [];
  const names = [...files.keys()].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  for (const name of names) {
    const body = files.get(name);
    const header = Buffer.alloc(512);
    const [prefix, base] = splitTarName(name);
    header.write(base, 0, 100, 'utf8');
    header.write('0000644\0', 100, 8, 'ascii');
    header.write('0000000\0', 108, 8, 'ascii');
    header.write('0000000\0', 116, 8, 'ascii');
    header.write(body.length.toString(8).padStart(11, '0') + '\0', 124, 12, 'ascii');
    header.write('00000000000\0', 136, 12, 'ascii');
    header.write('        ', 148, 8, 'ascii');
    header.write('0', 156, 1, 'ascii');
    header.write('ustar\0' + '00', 257, 8, 'ascii');
    header.write(prefix, 345, 155, 'utf8');
    let sum = 0;
    for (const byte of header) {
      sum += byte;
    }
    header.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii');
    blocks.push(header, body, Buffer.alloc((512 - (body.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

function splitTarName(name) {
  const bytes = Buffer.byteLength(name);
  if (bytes <= 100) {
    return ['', name];
  }
  for (let slash = name.indexOf('/'); slash !== -1; slash = name.indexOf('/', slash + 1)) {
    const prefix = name.slice(0, slash);
    const base = name.slice(slash + 1);
    if (Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(base) <= 100) {
      return [prefix, base];
    }
  }
  return fail(`file name too long for the archive: ${name}`);
}

/** The regular files in an archive this tool wrote, as a Map of name to bytes. */
export function untar(tar) {
  const files = new Map();
  for (let offset = 0; offset + 512 <= tar.length; ) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      break;
    }
    const text = (start, length) => {
      const field = header.subarray(start, start + length);
      const end = field.indexOf(0);
      return field.subarray(0, end === -1 ? length : end).toString('utf8');
    };
    const size = parseInt(text(124, 12).trim(), 8);
    const type = text(156, 1);
    const prefix = text(345, 155);
    const name = (prefix === '' ? '' : `${prefix}/`) + text(0, 100);
    if (!Number.isInteger(size) || (type !== '0' && type !== '' && type !== '5')) {
      fail(`archive entry ${JSON.stringify(name)} is not a regular file or a folder`);
    }
    offset += 512;
    if (type !== '5') {
      const clean = name.replace(/^\.\//, '');
      if (files.has(clean)) {
        fail(`archive lists ${clean} twice`);
      }
      files.set(clean, Buffer.from(tar.subarray(offset, offset + size)));
    }
    offset += Math.ceil(size / 512) * 512;
  }
  return files;
}

/**
 * A hash of what an archive holds: one line per file, sorted. Compression is not part of it, so
 * it is what two builds of the same source are compared by.
 */
export function contentDigest(files) {
  if (!files.has(BUNDLE_FILE) || files.get(BUNDLE_FILE).length === 0) {
    fail(`the archive has no ${BUNDLE_FILE}`);
  }
  const names = [...files.keys()].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  const lines = names.map((name) => `${sha256Hex(files.get(name))}  ${files.get(name).length}  ${name}\n`);
  return sha256Hex(Buffer.from(lines.join(''), 'utf8'));
}

export function archiveOf(files) {
  const archive = gzipSync(tarOf(files), { level: 9 });
  if (archive.length > MAX_ARCHIVE_BYTES) {
    fail(`the archive is ${archive.length} bytes; the app accepts at most ${MAX_ARCHIVE_BYTES}`);
  }
  return archive;
}

/** The name an archive has as a release asset, and in a local folder of archives. */
export const archiveName = (sha256) => `ota-${sha256}.tar.gz`;

/**
 * The signed archive of a descriptor: from a local folder, or else from the release of the
 * version it is for. Whatever the store returns, only the signed bytes are accepted.
 */
export async function archiveFor(descriptor, archivesDir) {
  const name = archiveName(descriptor.sha256);
  let archive;
  if (archivesDir !== undefined) {
    const path = [join(archivesDir, name), join(archivesDir, descriptor.platform, name)].find((candidate) => existsSync(candidate));
    archive = readFileSync(path ?? fail(`${name} is not in ${archivesDir}`));
  } else {
    const url = `https://github.com/${REPOSITORY}/releases/download/v${descriptor.build.split('+')[0]}/${name}`;
    const response = await fetch(url);
    if (!response.ok) {
      fail(`${url}: HTTP ${response.status}. Upload the archive to that release first.`);
    }
    if (Number(response.headers.get('content-length')) > MAX_ARCHIVE_BYTES) {
      fail(`${url} is larger than an archive may be`);
    }
    archive = Buffer.from(await response.arrayBuffer());
  }
  if (archive.length !== descriptor.size || sha256Hex(archive) !== descriptor.sha256) {
    fail(`${name} is not the archive its descriptor signs`);
  }
  return archive;
}

// --- Building ---------------------------------------------------------------------------------

/**
 * A bundle hash only means something if the dependencies are exactly the locked ones: an older
 * node_modules builds a different bundle without any error.
 */
export function staleDependencies(checkout = root) {
  const locked = JSON.parse(readFileSync(join(checkout, 'package-lock.json'), 'utf8')).packages;
  const installedPath = join(checkout, 'node_modules/.package-lock.json');
  if (!existsSync(installedPath)) {
    return ['node_modules is missing'];
  }
  const installed = JSON.parse(readFileSync(installedPath, 'utf8')).packages;
  const stale = [];
  for (const [path, entry] of Object.entries(installed)) {
    const want = locked[path];
    if (want === undefined || want.version !== entry.version) {
      stale.push(`${path}: installed ${entry.version}, locked ${want?.version ?? 'nothing'}`);
    }
  }
  for (const [path, want] of Object.entries(locked)) {
    // Optional packages are per platform, so their absence says nothing.
    if (path !== '' && !want.optional && !want.link && installed[path] === undefined) {
      stale.push(`${path}: locked ${want.version}, not installed`);
    }
  }
  return stale;
}

function hermesc(checkout) {
  const folder = { darwin: 'osx-bin', linux: 'linux64-bin', win32: 'win64-bin' }[process.platform];
  const binary = join(checkout, 'node_modules/hermes-compiler/hermesc', folder ?? '', 'hermesc');
  if (folder === undefined || !existsSync(binary) && !existsSync(`${binary}.exe`)) {
    fail(`no Hermes compiler for ${process.platform} in node_modules/hermes-compiler`);
  }
  return binary;
}

function filesUnder(folder) {
  const files = new Map();
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.isFile()) {
        files.set(relative(folder, path).split(sep).join('/'), readFileSync(path));
      } else {
        fail(`${path} is neither a file nor a folder`);
      }
    }
  };
  walk(folder);
  return files;
}

/**
 * The one recipe (docs/OTA_BUNDLES.md): the release bundle command with a source map, the Hermes
 * compiler with -O and -output-source-map, assets beside the bundle. On Android the result is
 * byte for byte the bundle inside a release APK built from the same source.
 */
export function buildArchive(platform, outDir, checkout = root) {
  if (!PLATFORMS.includes(platform)) {
    fail(`--platform must be one of ${PLATFORMS.join(', ')}`);
  }
  const stale = staleDependencies(checkout);
  if (stale.length > 0) {
    fail(`node_modules does not match package-lock.json; run npm ci first.\n  ${stale.slice(0, 5).join('\n  ')}`);
  }
  const work = join(outDir, platform);
  const staging = join(work, 'staging');
  const contents = join(work, 'contents');
  rmSync(work, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });
  mkdirSync(contents, { recursive: true });

  const jsName = platform === 'android' ? 'index.android.bundle' : 'main.jsbundle';
  const run = (command, args, cwd) => execFileSync(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  run(
    process.execPath,
    [
      join(checkout, 'node_modules/react-native/cli.js'),
      'bundle',
      '--platform', platform,
      '--dev', 'false',
      '--minify', 'false',
      '--entry-file', 'index.js',
      '--bundle-output', join(staging, jsName),
      '--sourcemap-output', join(staging, `${jsName}.packager.map`),
      '--assets-dest', contents,
      '--reset-cache',
    ],
    checkout,
  );
  // A relative input name: without the source-map flag the compiler writes the input path into
  // the bytecode, and with it the name still must not depend on where the checkout lives.
  run(
    hermesc(checkout),
    ['-emit-binary', '-max-diagnostic-width=80', '-O', '-output-source-map', '-out', `${jsName}.hbc`, jsName],
    staging,
  );
  writeFileSync(join(contents, BUNDLE_FILE), readFileSync(join(staging, `${jsName}.hbc`)));

  const files = filesUnder(contents);
  const archive = archiveOf(files);
  const sha256 = sha256Hex(archive);
  const archivePath = join(work, archiveName(sha256));
  writeFileSync(archivePath, archive);
  const summary = {
    platform,
    for_build: buildOf(platform, checkout),
    sha256,
    size: archive.length,
    content_digest: contentDigest(files),
    files: [...files.keys()].sort(),
  };
  writeFileSync(join(work, 'build.json'), `${JSON.stringify(summary, null, 2)}\n`);
  rmSync(staging, { recursive: true, force: true });
  rmSync(contents, { recursive: true, force: true });
  return { ...summary, archive: archivePath };
}

// --- check ------------------------------------------------------------------------------------

/** Returns a list of problems; empty means the vectors and the committed descriptors are sound. */
export function check(checkout = root) {
  const errors = [];
  const attempt = (label, action) => {
    try {
      action();
    } catch (error) {
      errors.push(`${label}: ${error.message}`);
    }
  };

  // The committed vectors were written by the Go side. Reproducing them here proves the two
  // signers agree on the payload bytes and the envelope, not only that each can read the other.
  attempt(VECTORS_PATH, () => {
    const vectors = JSON.parse(readFileSync(join(checkout, VECTORS_PATH), 'utf8'));
    const seed = Buffer.from(vectors.test_key.seed_b64, 'base64');
    const testKey = publicKeyRawFromSeed(seed);
    if (testKey.toString('hex') !== vectors.test_key.public_key_hex || keyIdOf(testKey) !== vectors.test_key.key_id) {
      fail('test_key does not derive from its seed');
    }
    for (const vector of vectors.vectors) {
      const descriptor = verifyEnvelope(JSON.parse(vector.envelope_json), [testKey]);
      const payload = descriptorPayload(
        descriptor.sha256 === null ? { ...descriptor, size: undefined, canary: false } : descriptor,
      );
      if (payload !== vector.payload_json) {
        fail(`vector ${vector.name}: this tool writes a different payload`);
      }
      const envelope = signEnvelope(seed, payload);
      if (envelope.payload_b64 !== vector.payload_b64 || envelope.sig !== vector.sig) {
        fail(`vector ${vector.name}: this tool signs differently`);
      }
    }
    if (pinnedKeys(readFileSync(join(checkout, BINDING_PATH), 'utf8')).some((key) => key.equals(testKey))) {
      fail('the committed test key is pinned in the binding');
    }
  });

  errors.push(...descriptorFiles(checkout).errors);
  return errors;
}

// --- verify -----------------------------------------------------------------------------------

/** Builds commits in clean folders: an export of the commit, `npm ci`, then the one recipe. */
function cleanBuilder(checkout) {
  const work = mkdtempSync(join(tmpdir(), 'ota-verify-'));
  const exported = new Map();
  return {
    build(commit, platform, outDir = join(work, `${commit}-out`)) {
      if (!exported.has(commit)) {
        const directory = join(work, commit);
        mkdirSync(directory);
        const tar = execFileSync('git', ['archive', '--format=tar', commit], { cwd: checkout, maxBuffer: 1024 * 1024 * 1024 });
        execFileSync('tar', ['-xf', '-', '-C', directory], { input: tar });
        // The child's output goes to this process's stderr, so that stdout stays the report.
        execFileSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: directory, stdio: ['ignore', 2, 2] });
        exported.set(commit, directory);
      }
      return buildArchive(platform, outDir, exported.get(commit));
    },
    contentDigest(commit, platform) {
      return this.build(commit, platform).content_digest;
    },
    cleanup: () => rmSync(work, { recursive: true, force: true }),
  };
}

/**
 * Proves that every committed descriptor's archive is what its public source builds, and that
 * the source changes nothing a store build compiles in. Returns one line per verified descriptor
 * and throws with every problem found.
 */
export async function verify({ checkout = root, archivesDir, builder = cleanBuilder(checkout) } = {}) {
  const verified = [];
  const errors = [];
  try {
    for (const { path, descriptor, source } of soundDescriptors(checkout)) {
      if (descriptor.sha256 === null) {
        continue;
      }
      try {
        const archive = await archiveFor(descriptor, archivesDir);
        const { commit, base } = guardedSource(`refs/tags/${source}`, checkout);
        const built = buildAt(descriptor.platform, commit, checkout);
        if (built !== descriptor.build) {
          fail(`the tag ${source} builds ${built}, and the descriptor is for ${descriptor.build}`);
        }
        const signed = contentDigest(untar(gunzipSync(archive)));
        const rebuilt = builder.contentDigest(commit, descriptor.platform);
        if (signed !== rebuilt) {
          fail(`the signed archive holds ${signed}, and the tag ${source} builds ${rebuilt}`);
        }
        verified.push(`${path}: seq ${descriptor.seq} is the tag ${source} (${commit.slice(0, 12)}, over ${base}), content digest ${signed}`);
      } catch (error) {
        errors.push(`${path}: ${error.message}`);
      }
    }
  } finally {
    builder.cleanup();
  }
  if (errors.length > 0) {
    fail(`\n  ${errors.join('\n  ')}`);
  }
  return verified;
}

/** Writes every signed archive to outDir/<sha256>, for the publisher to upload. */
export async function collect(outDir, { checkout = root, archivesDir } = {}) {
  mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const { descriptor } of soundDescriptors(checkout)) {
    if (descriptor.sha256 !== null && !written.includes(descriptor.sha256)) {
      writeFileSync(join(outDir, descriptor.sha256), await archiveFor(descriptor, archivesDir));
      written.push(descriptor.sha256);
    }
  }
  return written;
}

// --- Command line -----------------------------------------------------------------------------

function parseArgs(argv) {
  const options = { _: [] };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      options._.push(arg);
    } else if (['--canary', '--tombstone', '--allow-unpinned'].includes(arg)) {
      options[arg.slice(2)] = true;
    } else {
      if (index + 1 >= argv.length) {
        fail(`${arg} needs a value`);
      }
      options[arg.slice(2)] = argv[++index];
    }
  }
  return options;
}

function seedFromEnvironment() {
  const encoded = process.env[SEED_ENV];
  if (!encoded) {
    fail(`${SEED_ENV} is not set. The signing seed stays with the operator; pass it in the environment for this one command.`);
  }
  const seed = Buffer.from(encoded, 'base64');
  if (seed.length !== 32 || seed.toString('base64') !== encoded.trim()) {
    fail(`${SEED_ENV} must be 32 bytes of standard base64`);
  }
  return seed;
}

async function main(argv) {
  const [command, ...rest] = argv;
  const options = parseArgs(rest);
  switch (command) {
    case 'build': {
      const out = resolve(options.out ?? join(root, 'build/ota'));
      let result;
      if (options.source === undefined) {
        result = buildArchive(options.platform, out);
      } else {
        const builder = cleanBuilder(root);
        try {
          result = builder.build(guardedSource(options.source, root).commit, options.platform, out);
        } finally {
          builder.cleanup();
        }
      }
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    case 'digest': {
      const archive = readFileSync(options._[0] ?? fail('usage: ota.mjs digest ARCHIVE'));
      console.log(
        JSON.stringify(
          { sha256: sha256Hex(archive), size: archive.length, content_digest: contentDigest(untar(gunzipSync(archive))) },
          null,
          2,
        ),
      );
      return;
    }
    case 'sign': {
      const platform = options.platform;
      const fields = { platform, seq: Number(options.seq) };
      const file = {};
      if (options.tombstone) {
        if (options.archive !== undefined || options.canary || options.source !== undefined) {
          fail('--tombstone takes none of --archive, --canary and --source');
        }
        Object.assign(fields, { build: options.build ?? buildOf(platform), sha256: null });
      } else {
        const archive = readFileSync(options.archive ?? fail('sign needs --archive ARCHIVE or --tombstone'));
        // Signing an archive the app would refuse to unpack would burn its sequence number.
        contentDigest(untar(gunzipSync(archive)));
        Object.assign(fields, { sha256: sha256Hex(archive), size: archive.length, canary: options.canary === true });
        if (options.source === undefined) {
          // Only a descriptor for a development engine goes without a public source.
          fields.build = options['allow-unpinned'] ? options.build ?? buildOf(platform) : fail('sign needs --source TAG: the public tag the archive was built from');
        } else {
          if (!TAG_RE.test(options.source)) {
            fail(`--source must be a tag name, got ${JSON.stringify(options.source)}`);
          }
          fields.build = buildAt(platform, guardedSource(`refs/tags/${options.source}`, root).commit);
          if (options.build !== undefined && options.build !== fields.build) {
            fail(`the tag ${options.source} builds ${fields.build}, not ${options.build}`);
          }
          file.source = options.source;
        }
      }
      const payload = descriptorPayload(fields);
      const seed = seedFromEnvironment();
      const publicKey = publicKeyRawFromSeed(seed);
      if (!options['allow-unpinned'] && !pinnedKeys().some((key) => key.equals(publicKey))) {
        fail(`the seed's public key ${publicKey.toString('hex')} is not pinned in ${BINDING_PATH}; no app would accept this descriptor`);
      }
      if (options['allow-unpinned'] && options.out === undefined) {
        fail(`--allow-unpinned needs --out FILE: an unpinned descriptor never goes under ${DESCRIPTORS_DIR}`);
      }
      const out = resolve(options.out ?? join(root, DESCRIPTORS_DIR, `${platform}-${fields.build}.json`));
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify({ ...signEnvelope(seed, payload), ...file }, null, 2)}\n`);
      console.log(`signed ${payload}\n  -> ${out}`);
      if (file.source !== undefined) {
        console.log(
          `next: the archive must be named ${archiveName(fields.sha256)} on the release v${fields.build.split('+')[0]}:\n` +
            `  gh release upload v${fields.build.split('+')[0]} ${options.archive}`,
        );
      }
      return;
    }
    case 'guard': {
      const revision = options.source ?? fail('usage: ota.mjs guard --source REF');
      const { base, changed } = guardedSource(revision, root);
      console.log(`✓ ${revision} differs from ${base} in ${changed.length} file(s), all of them over-the-air source.`);
      return;
    }
    case 'verify': {
      const verified = await verify({ archivesDir: options.archives });
      console.log(verified.length === 0 ? '✓ No committed descriptor has an archive to verify.' : verified.map((line) => `✓ ${line}`).join('\n'));
      return;
    }
    case 'collect': {
      const written = await collect(resolve(options.out ?? fail('usage: ota.mjs collect --out DIR')), { archivesDir: options.archives });
      console.log(`collected ${written.length} archive(s)`);
      return;
    }
    case 'check': {
      const errors = check();
      if (errors.length > 0) {
        fail(`\n  ${errors.join('\n  ')}`);
      }
      console.log('✓ OTA signing vectors and committed descriptors are sound.');
      return;
    }
    case 'keygen': {
      const seed = randomBytes(32);
      const publicKey = publicKeyRawFromSeed(seed);
      console.log(
        JSON.stringify(
          {
            warning: 'seed_b64 is SECRET. Keep it offline with the operator. It never goes to CI or into the repository.',
            seed_b64: seed.toString('base64'),
            public_key_hex: publicKey.toString('hex'),
            key_id: keyIdOf(publicKey),
            pin_in: `${BINDING_PATH} (openRungOtaSigningKeys)`,
          },
          null,
          2,
        ),
      );
      return;
    }
    default:
      fail('usage: ota.mjs build|digest|sign|guard|check|verify|collect|keygen (see the top of scripts/ota.mjs)');
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  });
}
