import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  commentRules,
  ConventionRule,
  findCommentViolations,
  findMissingCounterparts,
  findUndocumented,
  findViolations,
  sourceFiles,
  violationMessage,
} from '../../test-support/conventions';

// Patterns we cleaned up on purpose (see CLAUDE.md). A failing rule means: change the code as the
// message says. Extend an allowedIn list only with a reason.
const rules: ConventionRule[] = [
  {
    name: 'Error responses are JSON { error }, never plain text',
    pattern: /\b(c|context)\.text\(/,
    instead: "c.json({ error: '...' }, status) -- CLAUDE.md 'Schrijfroutes'",
    allowedIn: { 'app.ts': '/health answers a plain "ok" for the container health check' },
  },
  {
    name: 'Request bodies are not read and validated by hand',
    pattern: /\.req\.json\(/,
    instead: "validateJson(schema) on the route + c.req.valid('json'); a body passed on to Madoc: readJsonBody / forwardJsonBody -- CLAUDE.md 'Schrijfroutes'",
    allowedIn: {
      'madoc-client/client.ts': 'readJsonBody itself',
      'controllers/client-errors.controller.ts': 'public endpoint that always answers 204, an invalid report is silently dropped',
    },
  },
  {
    name: 'Only madoc-client talks HTTP to Madoc',
    pattern: /(^|[^\w.])fetch\(/,
    instead: 'a function in madoc-client/ (serviceJson, madocFetch, ...)',
    allowedIn: { 'madoc-client/': 'the Madoc HTTP layer' },
  },
  {
    name: 'Code that hits an error does not log it itself',
    pattern: /\bconsole\.\w+\(/,
    instead: "throw the error (app.onError + request-log store it), or passErrorOn(c, err) -- CLAUDE.md 'Fouten en logging'",
    allowedIn: {
      'index.ts': 'startup and unhandled rejections, before/outside any request',
      'infrastructure/request-log.ts': 'the one request line on stdout',
      'infrastructure/error-response.ts': 'app.onError, the central error handler',
      'repositories/app-log.repository.ts': 'fallback when app_log itself cannot be written',
    },
  },
  {
    name: 'Every cache is listed in caches.ts',
    pattern: /new (SwrCache|SiteCache)\b/,
    instead: 'an entry in infrastructure/cache/caches.ts, with its ttl and why',
    allowedIn: {
      'infrastructure/cache/caches.ts': 'the list of caches itself',
      'infrastructure/cache/site-cache.ts': 'a SiteCache is built on one SwrCache',
    },
  },
  {
    name: 'Path params are validated on the route, not by hand',
    pattern: /c\.req\.param\(/,
    instead:
      "validateParams({ id: intId, slug: safeSegment, quarter: honourBoardQuarter, ... }) + c.req.valid('param') -- CLAUDE.md 'Schrijfroutes'",
  },
  {
    name: 'A controller does not import from another controller',
    pattern: /from '\.\/[\w-]+\.controller\.js'/,
    instead: "move the shared part to auth/ (guards like requireReviewerOrAdmin), infrastructure/, logic/ or services/",
  },
  {
    name: 'Ids that go into a Madoc URL are checked by validateParams or madocPath',
    pattern: /\bisSafeSegment\(/,
    instead: "validateParams({ x: safeSegment }) on the route, or madocPath for a service-JWT call",
    allowedIn: {
      'madoc-client/': 'isSafeSegment itself and madocPath',
      'infrastructure/validate-params.ts': 'the safeSegment building block',
    },
  },
  {
    name: 'A route that needs the site uses requireSiteId',
    pattern: /Could not resolve site/,
    instead: 'const siteId = await requireSiteId(c); if (siteId instanceof Response) return siteId;',
    allowedIn: { 'auth/auth.ts': 'requireSiteId itself' },
  },
  {
    name: 'One slugify, in shared',
    pattern: /function slugify\b/,
    instead: "import { slugify } from '@dissco-cs/shared-types'",
  },
  {
    name: 'No hand-written language fallback chain',
    pattern: /\.nl \|\|/,
    instead: "firstFilledLang(field) from '@dissco-cs/shared-types' (order of SITE_PAGE_LANGS)",
  },
  {
    name: 'A .logic.ts file stays pure, so its tests need no env vars, database or Madoc',
    pattern: /from ['"](hono|.*\/config\.js|.*\/client\.js|.*\/pools\.js|.*repositories\/.*)['"]/,
    instead: "pass the data in as arguments; fetch it in the controller, madoc-client or repository that calls the logic -- CLAUDE.md 'Tests'",
    onlyIn: /\.logic\.ts$/,
  },
  {
    // Madoc* types keep Madoc's own shape, so a controller may trim one down and pass it on.
    name: 'A controller does not build a DTO itself',
    pattern: /:\s*(?!Madoc)\w+Dto(\[\])?\s*=\s*[{[]|satisfies\s+(?!Madoc)\w+Dto\b/,
    instead: "a toXDto(row) mapper at the bottom of the repository (// ---- DTO mapping ----) -- CLAUDE.md 'DTO's'",
    onlyIn: /^controllers\//,
  },
  {
    name: 'Files are not stored in the database',
    pattern: /\bBYTEA\b/i,
    instead: 'the file on disk through FileStore (infrastructure/file-store.ts), only its metadata in a table',
  },
  {
    name: 'Only FileStore writes to disk',
    pattern:
      /from ['"](node:)?fs\/promises['"]|\b(writeFile|writeFileSync|createWriteStream|rename|renameSync|rm|rmSync|unlink|unlinkSync|mkdir|mkdirSync)\(/,
    instead: 'a FileStore method (infrastructure/file-store.ts), which keeps every path inside the files folder',
    allowedIn: { 'infrastructure/file-store.ts': 'FileStore itself' },
  },
  {
    // A token read without checking its signature can be made up by anyone (see verifiedJwt).
    name: 'Only auth/ reads a user token, and only after checking its signature',
    pattern: /from ['"]jose['"]|\.split\(['"]\.['"]\)|base64['"]\)\.toString/,
    instead: 'requestMadocUserIdentity / requireUser / requireSiteAdmin from auth/auth.ts',
    allowedIn: { 'auth/jwt-verify.ts': 'the signature check itself' },
  },
  {
    name: 'No silently swallowed errors',
    pattern: /\.catch\(\(\) => \{\s*\}\)|catch\s*(\(\w*\))?\s*\{\s*\}/,
    instead: 'let the error through, or handle it visibly',
  },
];

describe('backend conventions', () => {
  const srcDir = join(__dirname, '..', 'src');
  const sharedDir = join(__dirname, '..', '..', 'shared', 'types');

  it.each(rules.map(rule => [rule.name, rule] as const))('%s', (_name, rule) => {
    const violations = findViolations(srcDir, rule);
    expect(violations, violationMessage(rule, violations)).toEqual([]);
  });

  // shared/types has no test setup of its own, so its comments are checked from here.
  it.each(commentRules.map(rule => [rule.name, rule] as const))('%s', (_name, rule) => {
    const violations = [...findCommentViolations(srcDir, rule), ...findCommentViolations(sharedDir, rule)];
    expect(violations, violationMessage(rule, violations)).toEqual([]);
  });

  it('Every Madoc call and shared helper has a contract (JSDoc)', () => {
    const missing = [
      ...findUndocumented(join(srcDir, 'madoc-client'), { members: false }),
      ...findUndocumented(sharedDir, { members: false }),
    ];
    const instead = 'a /** */ block: what it does, @param per input, Returns: -- CLAUDE.md §7';
    expect(missing, `Every Madoc call and shared helper has a contract\nInstead: ${instead}\nFound:\n  ${missing.join('\n  ')}`).toEqual([]);
  });

  // One kind of code per folder: controllers/ answers HTTP, logic/ holds the pure rules (tested in
  // test/logic/), services/ combines repositories, Madoc and caches for several controllers.
  it('A .logic.ts file lives in logic/, and controllers/ holds only controllers', () => {
    const misplaced = sourceFiles(srcDir)
      .map(path => relative(srcDir, path).split(sep).join('/'))
      .filter(path => (path.endsWith('.logic.ts') && !path.startsWith('logic/')) || (path.startsWith('controllers/') && !path.endsWith('.controller.ts')));
    const instead = 'pure rules go to logic/<subject>.logic.ts, code that combines repositories and Madoc for several controllers to services/';
    expect(misplaced, `A .logic.ts file lives in logic/, and controllers/ holds only controllers\nInstead: ${instead}\nFound:\n  ${misplaced.join('\n  ')}`).toEqual([]);
  });

  it('Every DTO mapper is in mappers.test.ts', () => {
    const repositoriesDir = join(srcDir, 'repositories');
    const tested = readFileSync(join(__dirname, 'repositories', 'mappers.test.ts'), 'utf8');
    const missing = readdirSync(repositoriesDir)
      .flatMap(file => [...readFileSync(join(repositoriesDir, file), 'utf8').matchAll(/export function (to[A-Z]\w*)\(/g)].map(match => match[1]))
      .filter(mapper => !tested.includes(mapper));
    const instead = "add an it() with the exact keys to test/repositories/mappers.test.ts -- CLAUDE.md 'DTO's'";
    expect(missing, `Every DTO mapper is in mappers.test.ts\nInstead: ${instead}\nFound:\n  ${missing.join('\n  ')}`).toEqual([]);
  });

  it('A repository and its controller have the same name', () => {
    const missing = findMissingCounterparts(
      { dir: join(srcDir, 'repositories'), suffix: '.repository.ts' },
      { dir: join(srcDir, 'controllers'), suffix: '.controller.ts' },
      { 'app-log': 'filled by the request log and client-errors.controller.ts, it has no routes of its own' }
    );
    const instead = "name the controller after its subject, like forum.controller.ts and forum.repository.ts -- CLAUDE.md 'Schrijfroutes'";
    expect(missing, `A repository and its controller have the same name\nInstead: ${instead}\nFound:\n  ${missing.join('\n  ')}`).toEqual([]);
  });

  // A public route about one project reads with the service token or from our own tables, so
  // Madoc's "unpublished projects are for site admins only" does not hold there unless it asks.
  it('A public route about one project checks isProjectVisible', () => {
    const notChecked: Record<string, string> = {
      '/:projectId/manual/attachment/:lang': 'loaded without the visitor token (plain link, pdf.js); only /manual reveals the file, and that one is checked',
    };
    const source = readFileSync(join(srcDir, 'controllers', 'projects.controller.ts'), 'utf8');
    const missing = source
      .split(/\bapp\.(?=(?:get|post|put|patch|delete)\()/)
      .slice(1)
      .filter(route => route.includes('requireSiteId(') && !route.includes('isProjectVisible('))
      .map(route => route.match(/^\w+\(['`]([^'`]+)/)?.[1] ?? route.slice(0, 60))
      .filter(path => !(path in notChecked));
    const instead = 'if (!(await isProjectVisible(c, siteId, projectId))) answer 404 or null (services/project-visibility.service.ts)';
    expect(missing, `A public route about one project checks isProjectVisible\nInstead: ${instead}\nFound:\n  ${missing.join('\n  ')}`).toEqual([]);
  });

  // Madoc's public project route answers a project the caller may not see with 200 and a
  // placeholder (id -1), which only fetchSiteProject turns into a 404.
  it("Madoc's public project route is read through fetchSiteProject", () => {
    const missing = sourceFiles(srcDir)
      .filter(path => /publicSitePath\([^)]*`\/projects\/\$\{/.test(readFileSync(path, 'utf8')))
      .filter(path => !readFileSync(path, 'utf8').includes('fetchSiteProject('))
      .map(path => relative(srcDir, path).split(sep).join('/'));
    const instead = 'fetchSiteProject(path, userToken) from madoc-client/projects.ts';
    expect(missing, `Madoc's public project route is read through fetchSiteProject\nInstead: ${instead}\nFound:\n  ${missing.join('\n  ')}`).toEqual([]);
  });

  it('A setting with one value per site is a column in site_settings, not a table of its own', () => {
    const migrations = readFileSync(join(srcDir, 'database', 'migrations.ts'), 'utf8');
    const tables = [...migrations.matchAll(/CREATE TABLE IF NOT EXISTS \$\{schemaRef\}\.(\w+) \(\s*site_id INTEGER PRIMARY KEY/g)].map(match => match[1]);
    const extra = tables.filter(table => table !== 'site_settings');
    const instead = 'add a column to site_settings, and a repository that reads and writes only its own columns';
    expect(extra, `A setting with one value per site is a column in site_settings\nInstead: ${instead}\nFound:\n  ${extra.join('\n  ')}`).toEqual([]);
  });

  // pg returns a BIGSERIAL or BIGINT column as text ("5"), whatever the row type says, so an id
  // compared with === in the frontend never matches. The columns are read from the migrations, so a
  // new table is covered without changing this test.
  it('A BIGINT column goes through fromBigint in a mapper', () => {
    const migrations = readFileSync(join(srcDir, 'database', 'migrations.ts'), 'utf8');
    const columns = [...new Set([...migrations.matchAll(/^\s+(\w+) BIG(?:SERIAL|INT)\b/gm)].map(match => match[1]))];
    const rule: ConventionRule = {
      name: 'A BIGINT column goes through fromBigint in a mapper',
      pattern: new RegExp(`^(?!.*fromBigint\\().*:\\s*\\w+\\.(${columns.join('|')})\\b`),
      instead: "id: fromBigint(row.id) (database/bigint.ts), and number in the DTO -- CLAUDE.md 'DTO's'",
      onlyIn: /^repositories\//,
    };
    const violations = findViolations(srcDir, rule);
    expect(violations, violationMessage(rule, violations)).toEqual([]);
  });
});
