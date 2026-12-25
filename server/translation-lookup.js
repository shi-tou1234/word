// 只共享相同拼写的查询。请求失败或上游没有释义时，下次允许重试。
function createTranslationLookup(fetchWord, { limit = 256, ttl = 15 * 60 * 1000, now = Date.now } = {}) {
    const cache = new Map();
    const pending = new Map();
    return function lookup(word) {
        const hit = cache.get(word);
        if (hit) {
            cache.delete(word);
            if (hit.expires > now()) {
                cache.set(word, hit);
                return Promise.resolve(hit.value);
            }
        }
        if (pending.has(word)) return pending.get(word);
        const request = Promise.resolve().then(() => fetchWord(word)).then(value => {
            if (value.definitions?.length && limit > 0) {
                if (cache.size >= limit) cache.delete(cache.keys().next().value);
                cache.set(word, { value, expires: now() + ttl });
            }
            return value;
        }).finally(() => pending.delete(word));
        pending.set(word, request);
        return request;
    };
}

module.exports = { createTranslationLookup };
