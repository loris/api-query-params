import { execFileSync } from 'node:child_process';
import test from 'ava';
import aqp from '../src/index.js';



test('filter: basic', (t) => {
  const res = aqp('key=value');
  t.truthy(res);
  t.deepEqual(res.filter, { key: 'value' });
});

test('filter: number casting', (t) => {
  const res = aqp('key1=10&key2=1.2&key3=0&key4=0001');
  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: 10,
    key2: 1.2,
    key3: 0,
    key4: '0001',
  });
});

test('filter: number casting (number overflow)', (t) => {
  const res = aqp('key1=115524599024168443300');
  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: '115524599024168443300',
  });
});

test('filter: boolean casting', (t) => {
  const res = aqp('key1=true&key2=false');
  t.truthy(res);
  t.deepEqual(res.filter, { key1: true, key2: false });
});

test('filter: regex casting', (t) => {
  const res = aqp(
    'key1=/regex/&key2=/regexi/i&key3=/^regex, with comma$/&key4=/flags/gm'
  );

  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: /regex/,
    key2: /regexi/i,
    key3: /^regex, with comma$/,
    key4: /flags/gm,
  });
});

test('filter: date casting', (t) => {
  const res = aqp(
    'key1=2016-04&key2=2016-04-12&key3=2016-04-02 08:00&key4=foo-2019-05-14-bar&key5=4999-30-50'
  );
  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: new Date('2016-04'),
    key2: new Date('2016-04-12'),
    key3: new Date('2016-04-02 08:00'),
    key4: 'foo-2019-05-14-bar',
    key5: '4999-30-50',
  });
});

test('filter: null casting', (t) => {
  const res = aqp('key=null');
  t.truthy(res);
  t.deepEqual(res.filter, { key: null });
});

test('filter: force casting', (t) => {
  const res = aqp(
    'key1=string(10)&key2=date(2016)&key3=string(null)&key4=string(a,b,c)'
  );
  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: '10',
    key2: new Date('2016'),
    key3: 'null',
    key4: 'a,b,c',
  });
});

test('filter: custom casters', (t) => {
  const res = aqp('key1=lowercase(VALUE)&key2=int(10.5)', {
    casters: {
      lowercase: (val) => val.toLowerCase(),
      int: (val) => parseInt(val, 10),
    },
  });
  t.truthy(res);
  t.deepEqual(res.filter, { key1: 'value', key2: 10 });
});

test('filter: customize built-in casters', (t) => {
  const res = aqp('key1=10&key2=true&key3=VALUE', {
    casters: {
      number: (val) => val,
      boolean: (val) => (val === 'true' ? '1' : '0'),
      string: (val) => val.toLowerCase(),
    },
  });
  t.truthy(res);
  t.deepEqual(res.filter, { key1: '10', key2: '1', key3: 'value' });
});

test('filter: force param casting', (t) => {
  const res = aqp(
    'key1=VALUE&key2=10.5&key3=20&key4=foo&key5=   foo   ,  bar',
    {
      casters: {
        lowercase: (val) => val.toLowerCase(),
        int: (val) => parseInt(val, 10),
        trim: (val) => val.trim(),
      },
      castParams: {
        key1: 'lowercase',
        key2: 'int',
        key3: 'string',
        key4: 'unknown',
        key5: 'trim',
      },
    }
  );
  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: 'value',
    key2: 10,
    key3: '20',
    key4: 'foo',
    key5: { $in: ['foo', 'bar'] },
  });
});

test('filter: $gt operator', (t) => {
  const res = aqp('key>value');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $gt: 'value' } });
});

test('filter: $lt operator', (t) => {
  const res = aqp('key<value');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $lt: 'value' } });
});

test('filter: $gte operator', (t) => {
  const res = aqp('key>=value');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $gte: 'value' } });
});

test('filter: $lte operator', (t) => {
  const res = aqp('key<=value');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $lte: 'value' } });
});

test('filter: $ne operator', (t) => {
  const res = aqp('key!=value');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $ne: 'value' } });
});

test('filter: $ne operator with null value', (t) => {
  const res = aqp('key!=null');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $ne: null } });
});

test('filter: $not operator (with regex)', (t) => {
  const res = aqp('key!=/value/');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $not: /value/ } });
});

test('filter: $in operator (multiple keys)', (t) => {
  const res = aqp('key=a&key=b');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $in: ['a', 'b'] } });
});

test('filter: $in operator (multiple keys), with casters', (t) => {
  const res = aqp('key=string(1)&key=string(2)');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $in: ['1', '2'] } });
});

test('filter: $in operator (comma-separated)', (t) => {
  const res = aqp('key=a,b');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $in: ['a', 'b'] } });
});

test('filter: $in operator (comma-separated), with casters', (t) => {
  const res = aqp('key=string(1),string(2)');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $in: ['1', '2'] } });
});

test('filter: $in operator (comma-separated regexes)', (t) => {
  const res = aqp('key=/a/,/b/');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $in: [/a/, /b/] } });
});

test('filter: $in operator (comma-separated regexes containing commas)', (t) => {
  const res = aqp('key=/a,b/,/b,a/');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $in: [/a,b/, /b,a/] } });
});

test('filter: regex lists preserve flags, commas, paths and empty patterns', (t) => {
  t.deepEqual(aqp('key!=/a,b/i,/c/d/g,//m').filter, {
    key: { $nin: [/a,b/i, /c\/d/g, /(?:)/m] },
  });
});

test('filter: a regex list needs a separate final closing slash', (t) => {
  t.deepEqual(aqp({ key: '/a/,/i' }).filter, { key: /a\/,/i });
});

test('filter: malformed regex lists finish within a bounded time', (t) => {
  // A blocked event loop cannot enforce its own timeout.
  t.notThrows(() =>
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
          import assert from 'node:assert/strict';
          import aqp from './src/index.js';
          const parts = Array(30).fill('//m');
          const key = [...parts, '//x'].join(',');
          const expected = { $in: [...parts.map(() => /(?:)/m), '//x'] };
          for (const query of ['key=' + key, { key }]) {
            assert.deepEqual(aqp(query).filter.key, expected);
          }
        `,
      ],
      { cwd: new URL('../', import.meta.url), timeout: 3000 }
    )
  );
});

test('filter: $nin operator (multiple keys)', (t) => {
  const res = aqp('key!=a&key!=b');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $nin: ['a', 'b'] } });
});

test('filter: $nin operator (comma-separated)', (t) => {
  const res = aqp('key!=a,b');
  t.truthy(res);
  t.deepEqual(res.filter, { key: { $nin: ['a', 'b'] } });
});

test('filter: $exists operator', (t) => {
  const res = aqp('key1&!key2');
  t.truthy(res);
  t.deepEqual(res.filter, {
    key1: { $exists: true },
    key2: { $exists: false },
  });
});

test('filter: advanced usage with filter param', (t) => {
  const res = aqp('filter={"$or":[{"key1":"value1"},{"key2":"value2"}]}');
  t.truthy(res);
  t.deepEqual(res.filter, { $or: [{ key1: 'value1' }, { key2: 'value2' }] });
});

test('filter: filter param merges with other operators', (t) => {
  const res = aqp('foo=bar&filter={"key":"value"}');
  t.truthy(res);
  t.deepEqual(res.filter, { foo: 'bar', key: 'value' });
});

test('filter: filter param throws error if invalid JSON string', (t) => {
  t.throws(() => aqp('filter={key:value1}'), {
    message: 'Invalid JSON string: {key:value1}',
  });
});

test('filter: filter param skips JSON parsing if already an object', (t) => {
  const res = aqp({
    foo: 'bar',
    filter: { $or: [{ key1: 'value1' }, { key2: 'value2' }] },
  });
  t.truthy(res);
  t.deepEqual(res.filter, {
    foo: 'bar',
    $or: [{ key1: 'value1' }, { key2: 'value2' }],
  });
});

test('filter: ignore default keys', (t) => {
  const res = aqp('key=value&skip=0&limit=10&fields=id,name&sort=name');
  t.truthy(res);
  t.truthy(res.filter);
  t.falsy(res.filter.skip);
  t.falsy(res.filter.limit);
  t.falsy(res.filter.fields);
  t.falsy(res.filter.sort);
  t.deepEqual(res.filter, { key: 'value' });
});

test('filter: ignore custom keys', (t) => {
  const res = aqp('key=value&$skip=0&$limit=10&$fields=id,name&$sort=name', {
    skipKey: '$skip',
    limitKey: '$limit',
    projectionKey: '$fields',
    sortKey: '$sort',
  });
  t.truthy(res);
  t.truthy(res.filter);
  t.falsy(res.filter.$skip);
  t.falsy(res.filter.$limit);
  t.falsy(res.filter.$fields);
  t.falsy(res.filter.$sort);
  t.deepEqual(res.filter, { key: 'value' });
});

test('filter: ignore blacklisted keys', (t) => {
  const res = aqp('key1>value1&key2=value2&key3<=value3', {
    blacklist: ['key1', 'key3'],
  });
  t.truthy(res);
  t.truthy(res.filter);
  t.falsy(res.filter.key1);
  t.falsy(res.filter.key3);
  t.deepEqual(res.filter, { key2: 'value2' });
});

test('options: reuse frozen options without a blacklist', (t) => {
  const options = Object.freeze({});

  t.deepEqual(aqp('name=Ada', options).filter, { name: 'Ada' });
  t.deepEqual(aqp('name=Lin', options).filter, { name: 'Lin' });
  t.deepEqual(options, {});
});

test('options: keep a frozen blacklist and inherited operator keys', (t) => {
  const options = Object.create({ limitKey: 'max' });
  options.blacklist = Object.freeze(['private']);
  Object.freeze(options);

  t.deepEqual(aqp('name=Ada&private=sample&max=3', options), {
    limit: 3,
    filter: { name: 'Ada' },
  });
  t.deepEqual(options.blacklist, ['private']);
});

test('filter: ignore all but whitelisted keys', (t) => {
  const res = aqp('key1>value1&key2=value2&!key3', {
    whitelist: ['key2'],
  });
  t.truthy(res);
  t.truthy(res.filter);
  t.falsy(res.filter.key1);
  t.falsy(res.filter.key3);
  t.deepEqual(res.filter, { key2: 'value2' });
});

test('filter: ignore reserved keys even when whitelisted', (t) => {
  const reservedFields = ['__proto__', 'constructor', 'prototype'];
  const query = Object.fromEntries(reservedFields.map((key) => [key, 'field']));
  query.filter = Object.fromEntries(
    reservedFields.map((key) => [key, 'original'])
  );
  query.name = 'Ada';
  const expected = { ...query.filter, name: 'Ada' };

  const { filter } = aqp(query, { whitelist: [...reservedFields, 'name'] });

  t.deepEqual(filter, expected);
});

test('filter: keep ordinary field names and dotted paths', (t) => {
  const { filter } = aqp(
    'prototype=sample&profile.prototype=display&toString=label'
  );

  t.deepEqual(filter, { 'profile.prototype': 'display', toString: 'label' });
});

test('skip', (t) => {
  const res = aqp('skip=10');
  t.truthy(res);
  t.is(res.skip, 10);
});

test('skip (custom key)', (t) => {
  const res = aqp('offset=10', { skipKey: 'offset' });
  t.truthy(res);
  t.is(res.skip, 10);
});

test('limit', (t) => {
  const res = aqp('limit=10');
  t.truthy(res);
  t.is(res.limit, 10);
});

test('limit (custom key)', (t) => {
  const res = aqp('max=10', { limitKey: 'max' });
  t.truthy(res);
  t.is(res.limit, 10);
});

test('projection (includes)', (t) => {
  const res = aqp('fields=a,b,c');
  t.truthy(res);
  t.deepEqual(res.projection, { a: 1, b: 1, c: 1 });
});

test('projection (includes + _id exclude)', (t) => {
  const res = aqp('fields=a,b,-_id');
  t.truthy(res);
  t.deepEqual(res.projection, { a: 1, b: 1, _id: 0 });
});

test('projection (excludes)', (t) => {
  const res = aqp('fields=-a,-b,-c');
  t.truthy(res);
  t.deepEqual(res.projection, { a: 0, b: 0, c: 0 });
});

test('projection (mix of includes/excludes)', (t) => {
  const res = aqp('fields=a,b,-c');
  t.truthy(res);
  t.deepEqual(res.projection, { c: 0 });
});

test('projection (multiple keys)', (t) => {
  const res = aqp('fields=a&fields=b');
  t.truthy(res);
  t.deepEqual(res.projection, { a: 1, b: 1 });
});

test('projection (custom key)', (t) => {
  const res = aqp('select=a,b,c', { projectionKey: 'select' });
  t.truthy(res);
  t.deepEqual(res.projection, { a: 1, b: 1, c: 1 });
});

test('projection (JSON string)', (t) => {
  const res = aqp('fields={"status":1,"comments":{"$slice":[20,10]}}');
  t.truthy(res);
  t.deepEqual(res.projection, { status: 1, comments: { $slice: [20, 10] } });
});

test('populate', (t) => {
  const res = aqp('populate=a,b,c');
  t.truthy(res);
  t.deepEqual(res.population, [{ path: 'a' }, { path: 'b' }, { path: 'c' }]);
});

test('populate: handle and deduplicate literal path names', (t) => {
  const { population } = aqp({
    populate: 'toString,author,constructor,toString',
  });

  t.deepEqual(population, [
    { path: 'toString' },
    { path: 'author' },
    { path: 'constructor' },
  ]);
});

test('populate (nested)', (t) => {
  const res = aqp('populate=a,b.b1,c.c1.c2');
  t.truthy(res);
  t.deepEqual(res.population, [
    {
      path: 'a',
    },
    {
      path: 'b',
      populate: {
        path: 'b1',
      },
    },
    {
      path: 'c',
      populate: {
        path: 'c1',
        populate: {
          path: 'c2',
        },
      },
    },
  ]);
});

test('populate (nested, no duplicated)', (t) => {
  const res = aqp('populate=a,a.a1,a.a1.a2');
  t.truthy(res);
  t.deepEqual(res.population, [
    {
      path: 'a',
      populate: {
        path: 'a1',
        populate: {
          path: 'a2',
        },
      },
    },
  ]);
});

test('populate (nested) and projection', (t) => {
  const res = aqp(
    'populate=a,b.b1,c.c1.c2&fields=j,k,foo.bar,a.x,b.x,b.y,b.b1.x,c.x,c.c1.x,c.c1.c2.x,c.c1.c2.y'
  );
  t.truthy(res);
  t.deepEqual(res.projection, { j: 1, k: 1, 'foo.bar': 1 });
  t.deepEqual(res.population, [
    {
      path: 'a',
      select: { x: 1 },
    },
    {
      path: 'b',
      select: { x: 1, y: 1 },
      populate: {
        path: 'b1',
        select: { x: 1 },
      },
    },
    {
      path: 'c',
      select: { x: 1 },
      populate: {
        path: 'c1',
        select: { x: 1 },
        populate: {
          path: 'c2',
          select: { x: 1, y: 1 },
        },
      },
    },
  ]);
});

test('sort', (t) => {
  const res = aqp('sort=a,+b,-c');
  t.truthy(res);
  t.deepEqual(res.sort, { a: 1, b: 1, c: -1 });
});

test('sort (multiple keys)', (t) => {
  const res = aqp('sort=a&sort=-b');
  t.truthy(res);
  t.deepEqual(res.sort, { a: 1, b: -1 });
});

test('sort (custom key)', (t) => {
  const res = aqp('order=a,-b', { sortKey: 'order' });
  t.truthy(res);
  t.deepEqual(res.sort, { a: 1, b: -1 });
});

test('complex response', (t) => {
  const res = aqp(`sort=+a,-b&skip=10&limit=50
    &fields=foo,-_id&key1=a&key2=true,c&key3=string(10)
    &key4>4&key4<=15&key5=/foo/i&key6&!key7`);
  t.deepEqual(res, {
    filter: {
      key1: 'a',
      key2: { $in: [true, 'c'] },
      key3: '10',
      key4: { $gt: 4, $lte: 15 },
      key5: /foo/i,
      key6: { $exists: true },
      key7: { $exists: false },
    },
    skip: 10,
    limit: 50,
    projection: { _id: 0, foo: 1 },
    sort: { a: 1, b: -1 },
  });
});

test('query already parsed', (t) => {
  const res = aqp({ key: 'foo', limit: '50' });
  t.deepEqual(res, {
    filter: {
      key: 'foo',
    },
    limit: 50,
  });
});

test('empty query', (t) => {
  const res = aqp();
  t.deepEqual(res, {
    filter: {},
  });
});

test('filter: handles value with slashes', (t) => {
  const res = aqp('key=foo/bar');
  t.truthy(res);
  t.deepEqual(res.filter, {
    key: 'foo/bar',
  });
});

test('duplicate key with different operators (fix #133)', (t) => {
  t.deepEqual(aqp('key=a&key!=b').filter, {
    key: { $eq: 'a', $ne: 'b' },
  });
  t.deepEqual(aqp('key!=a&key=b').filter, {
    key: { $ne: 'a', $eq: 'b' },
  });
});

test('filter: file path with slashes and wildcard regex (fix #151)', (t) => {
  const res = aqp({ file: '/^path/to/my/file_.+\\.tld/' });
  t.deepEqual(res.filter, { file: /^path\/to\/my\/file_.+\.tld/ });
});

test('filter: file path with slashes as string (fix #151)', (t) => {
  const res = aqp({ file: 'path/to/my/file_123.tld' });
  t.deepEqual(res.filter, { file: 'path/to/my/file_123.tld' });
});

test('filter: $ne operator with custom caster returning object (fix #149)', (t) => {
  // Simulates ObjectId or similar object-returning caster
  class ObjectId {
    constructor(value) {
      this.value = value;
    }
  }
  const res = aqp('_id!=64514704b973cc48c724d563', {
    casters: {
      mongoId: (val) => new ObjectId(val),
    },
    castParams: {
      _id: 'mongoId',
    },
  });
  t.truthy(res);
  t.truthy(res.filter._id.$ne);
  t.falsy(res.filter._id.$not);
  t.true(res.filter._id.$ne instanceof ObjectId);
  t.is(res.filter._id.$ne.value, '64514704b973cc48c724d563');
});

test('populate: limit depth with populationMaxDepth=1 (fix #141)', (t) => {
  const res = aqp('populate=by.by.by.by', { populationMaxDepth: 1 });
  t.truthy(res);
  t.deepEqual(res.population, [{ path: 'by' }]);
});

test('populate: limit depth with populationMaxDepth=2 (fix #141)', (t) => {
  const res = aqp('populate=a.b.c.d', { populationMaxDepth: 2 });
  t.truthy(res);
  t.deepEqual(res.population, [
    {
      path: 'a',
      populate: {
        path: 'b',
      },
    },
  ]);
});

test('populate: populationMaxDepth with multiple paths (fix #141)', (t) => {
  const res = aqp('populate=a.a1.a2,b.b1', { populationMaxDepth: 2 });
  t.truthy(res);
  t.deepEqual(res.population, [
    {
      path: 'a',
      populate: {
        path: 'a1',
      },
    },
    {
      path: 'b',
      populate: {
        path: 'b1',
      },
    },
  ]);
});

test('populate: no depth limit when populationMaxDepth is not set (fix #141)', (t) => {
  const res = aqp('populate=a.b.c');
  t.truthy(res);
  t.deepEqual(res.population, [
    {
      path: 'a',
      populate: {
        path: 'b',
        populate: {
          path: 'c',
        },
      },
    },
  ]);
});
