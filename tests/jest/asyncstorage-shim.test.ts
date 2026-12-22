import { withAllDocsKeysSupport } from '../../src/database/services/PouchDatabaseService';

// Simulates `pouchdb-adapter-asyncstorage@6.4.1`: `_allDocs` only honours the
// single `key` filter and returns every document when given `keys`.
function createKeysIgnoringAdapter() {
  const docs = new Map<string, any>([
    ['a', { _id: 'a', _rev: '1-a', value: 'first' }],
    ['b', { _id: 'b', _rev: '1-b', value: 'second' }],
    ['c', { _id: 'c', _rev: '1-c', value: 'third' }],
  ]);

  const adapter: any = function (this: any, _opts: any, callback: any) {
    callback(null, {
      _allDocs(allDocsOpts: any, done: any) {
        let entries = Array.from(docs.entries());
        if (allDocsOpts.key) {
          entries = entries.filter(([id]) => id === allDocsOpts.key);
        }

        done(null, {
          total_rows: docs.size,
          offset: 0,
          rows: entries.map(([id, doc]) => ({
            id,
            key: id,
            value: { rev: doc._rev },
            ...(allDocsOpts.include_docs ? { doc } : {}),
          })),
        });
      },
    });
  };

  adapter.use_prefix = false;
  adapter.valid = () => false;
  return adapter;
}

function createApi(adapter: any): Promise<any> {
  return new Promise((resolve, reject) => {
    adapter.call({}, {}, (error: any, api: any) => {
      if (error) reject(error);
      else resolve(api);
    });
  });
}

function allDocs(api: any, opts: any): Promise<any> {
  return new Promise((resolve, reject) => {
    api._allDocs(opts, (error: any, result: any) => {
      if (error) reject(error);
      else resolve(result);
    });
  });
}

describe('withAllDocsKeysSupport', () => {
  it('returns only the requested keys in order, marking missing keys', async () => {
    const adapter = withAllDocsKeysSupport(createKeysIgnoringAdapter());
    const api = await createApi(adapter);

    const result = await allDocs(api, {
      keys: ['c', 'missing', 'a'],
      include_docs: true,
    });

    expect(result.rows).toHaveLength(3);
    expect(result.rows[0].id).toBe('c');
    expect(result.rows[0].doc.value).toBe('third');
    expect(result.rows[1]).toEqual({ key: 'missing', error: 'not_found' });
    expect(result.rows[2].id).toBe('a');
    expect(result.rows[2].doc.value).toBe('first');
    expect(result.total_rows).toBe(3);
  });

  it('keeps single-key and full scans unchanged', async () => {
    const adapter = withAllDocsKeysSupport(createKeysIgnoringAdapter());
    const api = await createApi(adapter);

    const byKey = await allDocs(api, { key: 'b', include_docs: true });
    expect(byKey.rows.map((row: any) => row.id)).toEqual(['b']);

    const all = await allDocs(api, { include_docs: true });
    expect(all.rows.map((row: any) => row.id)).toEqual(['a', 'b', 'c']);
  });

  it('preserves adapter flags and is idempotent', () => {
    const original = createKeysIgnoringAdapter();
    const once = withAllDocsKeysSupport(original);
    const twice = withAllDocsKeysSupport(once);

    expect(once.use_prefix).toBe(false);
    expect(typeof once.valid).toBe('function');
    expect(twice).toBe(once);
  });
});
