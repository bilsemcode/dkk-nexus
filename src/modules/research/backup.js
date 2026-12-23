// The build inserts only the public URL. Never persist the research key.
const endpoint = '__PANEL_ENDPOINT__';
let db;
function local(op, value) {
  db ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('dkk-nexus-research-v1', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('panel');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return db.then(conn => new Promise((resolve, reject) => {
    const tx = conn.transaction('panel', op === 'get' ? 'readonly' : 'readwrite');
    const s = tx.objectStore('panel');
    const r = op === 'put' ? s.put(value, 'current') : s[op]('current');
    tx.oncomplete = () => resolve(r.result);
    tx.onabort = () => reject(tx.error);
  }));
}

export function createBackup(restore, notify) {
  let key = '', version = '', data = '', pending = Promise.resolve();
  const state = { message: '', busy: false, linked: false, saved: false };
  function queue(job) {
    state.busy = true;
    state.message = 'busy';
    const task = pending = pending.then(job).catch(e => {
      state.message = ['conflict','unauthorized','remote','key','size'].includes(e.message) ? e.message : 'localError';
      return false;
    }).finally(() => {
      if (pending === task) { state.busy = false; notify(); }
    });
    notify();
    return task;
  }
  async function api(action, extra = {}) {
    if (!key) throw Error('key');
    if (!endpoint.startsWith('https://')) throw Error('remote');
    const body = JSON.stringify({ action: 'panel_' + action, key, version, ...extra });
    if (body.length > 9000000) throw Error('size');
    const result = await fetch(endpoint, { method: 'POST', body, credentials: 'omit', signal: AbortSignal.timeout(45000) })
      .then(r => r.json()).catch(() => null);
    if (!result?.ok || typeof result.version !== 'string') throw Error(result?.error === 'conflict' ? 'conflict' : result?.error === 'unauthorized' ? 'unauthorized' : 'remote');
    return result;
  }
  async function persist() {
    await local('put', { data, version });
    state.saved = true;
    state.linked = !!version;
  }
  async function upload() {
    version = (await api('save', { data })).version;
    await persist();
    state.message = 'synced';
  }
  return {
    state,
    init: () => queue(async () => {
      const saved = await local('get');
      if (!saved) { state.message = ''; return; }
      ({data, version} = saved);
      state.saved = true; state.linked = !!version;
      restore(JSON.parse(data));
      state.message = version ? 'key' : 'local';
    }),
    save(snapshot) {
      const encoded = JSON.stringify(snapshot);
      return queue(async () => {
        data = encoded;
        await persist();
        if (key) await upload();
        else state.message = version ? 'key' : 'local';
      });
    },
    connect: (secret, download) => queue(async () => {
      key = secret.trim();
      try {
        const remote = await api('read');
        if (download) {
          if (!remote.data) { state.message = 'empty'; return; }
          restore(JSON.parse(remote.data));
          data = remote.data; version = remote.version;
          await persist();
        } else if (data) {
          if (remote.version !== version) throw Error('conflict');
          if (remote.data !== data) await upload();
        } else if (remote.data) {
          restore(JSON.parse(remote.data));
          data = remote.data; version = remote.version;
          await persist();
        }
        state.message = data ? 'synced' : 'connected';
      } catch (e) { key = ''; throw e; }
    }),
    clear: () => queue(async () => {
      if (version) await api('clear', { confirm: true });
      await local('delete');
      data = version = '';
      state.saved = state.linked = false;
      state.message = key ? 'connected' : '';
      return true;
    })
  };
}
