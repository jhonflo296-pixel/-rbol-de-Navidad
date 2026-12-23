// Adaptador de desarrollo para Node 24. El Worker publicado usa su propia base D1.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export function makeEnv(filename, key) {
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
  const path = filename instanceof URL ? fileURLToPath(filename) : filename;
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const OWNER_HASH = createHash('sha256').update(key, 'utf8').digest('hex');
  const db = new DatabaseSync(path);
  const execute = Symbol('execute');

  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('ROLLBACK');
      throw error;
    }
  }

  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
    transaction(() => {
      const existing = db.prepare(
        "SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' LIMIT 1"
      ).get();
      if (!existing) db.exec(readFileSync(new URL('./drizzle/0000_tree.sql', import.meta.url), 'utf8'));
    });
  } catch (error) {
    db.close();
    throw error;
  }

  const total = db.prepare('SELECT total_changes() AS n');
  function statement(sql, values = []) {
    const query = db.prepare(sql);
    function executeStatement() {
      const before = total.get().n;
      const results = query.all(...values).map(row => ({ ...row }));
      const changes = total.get().n - before;
      return { success: true, results, meta: { changes } };
    }
    return {
      bind(...args) { return statement(sql, args); },
      async first(column) {
        const row = query.get(...values);
        if (!row) return null;
        return column === undefined ? { ...row } : row[column];
      },
      async all() { return executeStatement(); },
      async run() { return executeStatement(); },
      [execute]: executeStatement,
    };
  }
  const DB = {
    prepare(sql) { return statement(sql); },
    async batch(statements) {
      return transaction(() => statements.map(item => item[execute]()));
    },
    close() { db.close(); },
  };
  return { DB, OWNER_HASH };
}

if (import.meta.main) {
  const { default: worker } = await import('./dist/server/index.js');
  const host = '127.0.0.1';
  const port = 4319;
  // Esta clave de ejemplo funciona exclusivamente en el servidor local.
  const env = makeEnv(new URL('./.local/arbol.sqlite', import.meta.url), 'ABCD-EFGH-2345');
  const server = createServer(async (incoming, outgoing) => {
    try {
      const authority = incoming.headers.host;
      if (![host + ':' + port, 'localhost:' + port].includes(authority) ||
          !incoming.url.startsWith('/') || incoming.url.startsWith('//')) {
        outgoing.writeHead(400).end();
        return;
      }
      const init = { method: incoming.method, headers: incoming.headers };
      if (!['GET', 'HEAD'].includes(incoming.method)) {
        init.body = incoming;
        init.duplex = 'half';
      }
      const request = new Request('http://' + authority + incoming.url, init);
      const response = await worker.fetch(request, env, {
        waitUntil(task) { Promise.resolve(task).catch(console.error); },
      });
      const headers = Object.fromEntries(response.headers);
      const cookies = response.headers.getSetCookie();
      if (cookies.length) headers['set-cookie'] = cookies;
      const bytes = incoming.method === 'HEAD' ? null : Buffer.from(await response.arrayBuffer());
      outgoing.writeHead(response.status, headers);
      outgoing.end(bytes);
    } catch (error) {
      console.error(error);
      if (!outgoing.headersSent) outgoing.writeHead(500, { 'Content-Type': 'application/json' });
      outgoing.end('{"error":"down"}');
    }
  });
  server.once('close', () => env.DB.close());
  server.listen(port, host, () => console.log('Árbol local en http://' + host + ':' + port + '/richy-da-freitas'));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
}
