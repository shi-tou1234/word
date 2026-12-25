const test = require('node:test');
const assert = require('node:assert/strict');
const { createTranslationLookup } = require('../server/translation-lookup');

test('并发查词只请求一次，不混淆大小写，命中不会延长有效期', async () => {
    let time = 0;
    const calls = [];
    const lookup = createTranslationLookup(word => {
        calls.push(word);
        return { word, definitions: ['example'] };
    }, { now: () => time, ttl: 10 });
    await Promise.all([lookup('US'), lookup('US'), lookup('us')]);
    time = 9;
    assert.equal((await lookup('US')).word, 'US');
    time = 10;
    await lookup('US');
    assert.deepEqual(calls, ['US', 'us', 'US']);
});

test('容量受限时淘汰最久未访问项', async () => {
    const calls = [];
    const lookup = createTranslationLookup(word => {
        calls.push(word);
        return { definitions: [word] };
    }, { limit: 2 });
    for (const word of ['a', 'b', 'a', 'c', 'a', 'b']) await lookup(word);
    assert.deepEqual(calls, ['a', 'b', 'c', 'b']);
});

test('失败和空结果都不进入缓存', async () => {
    let calls = 0;
    const lookup = createTranslationLookup(() => {
        if (++calls === 1) throw Error('offline');
        return { definitions: calls === 2 ? [] : ['ok'] };
    });
    await assert.rejects(lookup('a'), /offline/);
    assert.deepEqual((await lookup('a')).definitions, []);
    assert.deepEqual((await lookup('a')).definitions, ['ok']);
});
