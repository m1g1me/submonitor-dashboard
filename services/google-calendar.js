const { createHash, randomBytes } = require('node:crypto');
const { readFile, writeFile, rename } = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');

const SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const LOOPBACK = '127.0.0.1';
const EVENT_LIMIT = 3;

function authorize(clientId, openBrowser, signal) {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return new Promise((resolve, reject) => {
    let redirect;
    let settled = false;
    const timeout = setTimeout(() => finish(new Error('expired')), 180_000);
    const onAbort = () => finish(new Error('canceled'));
    function finish(error, code) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      signal.removeEventListener('abort', onAbort);
      server.close();
      if (error) reject(error);
      else resolve({ code, redirect_uri: redirect, code_verifier: verifier });
    }
    const server = createServer((request, response) => {
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Connection', 'close');
      if (request.method !== 'GET' || !request.url?.startsWith('/callback?')) {
        response.writeHead(404).end();
        return;
      }
      const data = new URLSearchParams(request.url.slice('/callback?'.length));
      if (data.get('state') !== state) {
        response.writeHead(400).end('認証要求を確認できませんでした。');
        return;
      }
      const code = data.get('code');
      if (!code || data.has('error')) {
        response.end('接続は承認されませんでした。ダッシュボードに戻ってください。');
        finish(new Error('denied'));
        return;
      }
      response.end('Google の認証が完了しました。ダッシュボードに戻ってください。');
      finish(null, code);
    });
    signal.addEventListener('abort', onAbort, { once: true });
    server.once('error', finish);
    server.listen(0, LOOPBACK, () => {
      if (signal.aborted) {
        finish(new Error('canceled'));
        return;
      }
      redirect = `http://${LOOPBACK}:${server.address().port}/callback`;
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      url.search = new URLSearchParams({
        client_id: clientId, redirect_uri: redirect, scope: SCOPE,
        response_type: 'code', access_type: 'offline', prompt: 'consent select_account',
        state, code_challenge: challenge, code_challenge_method: 'S256'
      });
      Promise.resolve().then(() => openBrowser(url.href)).catch(finish);
    });
  });
}

function createGoogleCalendar({ credentialsFile, userData, safeStorage, openBrowser, fetcher = fetch }) {
  const tokenFile = path.join(userData, 'google-calendar-token.bin');
  const lifetime = new AbortController();
  let access;
  let pendingRead;
  let pendingConnect;
  const requestSignal = () => AbortSignal.any([lifetime.signal, AbortSignal.timeout(12_000)]);

  async function clientCredentials() {
    try {
      const { installed } = JSON.parse((await readFile(credentialsFile, 'utf8')).replace(/^\uFEFF/, ''));
      if (typeof installed?.client_id === 'string' && installed.client_id.endsWith('.apps.googleusercontent.com') &&
          typeof installed.client_secret === 'string' && installed.client_secret) {
        return { client_id: installed.client_id, client_secret: installed.client_secret };
      }
    } catch (error) {
      if (error.code === 'ENOENT') return null;
    }
    return false;
  }

  async function tokenRequest(client, values) {
    const response = await fetcher(TOKEN_URL, {
      method: 'POST', redirect: 'error', signal: requestSignal(),
      body: new URLSearchParams({ ...client, ...values })
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) {
      throw new Error(data.error === 'invalid_grant' ? 'reauthorize' : 'token-error');
    }
    access = {
      key: client.client_id, value: data.access_token,
      expires: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 30_000
    };
    return data;
  }

  async function saveToken(client, refreshToken) {
    const value = await safeStorage.encryptStringAsync(JSON.stringify({
      clientId: client.client_id, refreshToken
    }));
    await writeFile(tokenFile + '.tmp', value);
    await rename(tokenFile + '.tmp', tokenFile);
  }

  async function accessToken(client) {
    if (access?.key === client.client_id && access.expires > Date.now()) return access.value;
    let encrypted;
    try {
      encrypted = await readFile(tokenFile);
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
    const decoded = await safeStorage.decryptStringAsync(encrypted);
    if (decoded.isTemporarilyUnavailable) throw new Error('storage');
    const { clientId, refreshToken } = JSON.parse(decoded.result);
    if (clientId !== client.client_id || !refreshToken) return null;
    const result = await tokenRequest(client, { grant_type: 'refresh_token', refresh_token: refreshToken });
    if (decoded.shouldReEncrypt || result.refresh_token) {
      await saveToken(client, result.refresh_token || refreshToken);
    }
    return result.access_token;
  }

  async function findEvents(token) {
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')].join('-');
    const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
    url.search = new URLSearchParams({
      timeMin: now.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '50',
      fields: 'nextPageToken,items(summary,start,status,attendees(self,responseStatus),eventType)'
    });
    const signal = requestSignal();
    const events = [];
    while (true) {
      const response = await fetcher(url.href, {
        headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal
      });
      if (response.status === 401) {
        access = undefined;
        return { status: 'reauthorize' };
      }
      if (!response.ok) return { status: 'error' };
      const data = await response.json();
      const upcoming = (data.items ?? []).filter(event => {
        if (event.status === 'cancelled' || ['workingLocation', 'birthday'].includes(event.eventType) ||
            event.attendees?.some(attendee => attendee.self && attendee.responseStatus === 'declined')) return false;
        return event.start?.dateTime ? Date.parse(event.start.dateTime) >= now.getTime()
          : event.start?.date >= today;
      });
      for (const event of upcoming) {
        events.push({
          title: event.summary || '予定',
          start: event.start.dateTime ?? event.start.date,
          allDay: !event.start.dateTime
        });
        if (events.length === EVENT_LIMIT) return { status: 'ok', events };
      }
      if (!data.nextPageToken) return events.length ? { status: 'ok', events } : { status: 'empty' };
      url.searchParams.set('pageToken', data.nextPageToken);
    }
  }

  async function getUpcoming() {
    const client = await clientCredentials();
    if (!client) return { status: client === null ? 'unconfigured' : 'invalid-config' };
    try {
      const token = await accessToken(client);
      return token ? await findEvents(token) : { status: 'disconnected' };
    } catch (error) {
      return { status: error.message === 'reauthorize' ? 'reauthorize' : 'error' };
    }
  }

  async function connect() {
    const client = await clientCredentials();
    if (!client) return { status: client === null ? 'unconfigured' : 'invalid-config' };
    try {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return { status: 'storage-error' };
      const grant = await authorize(client.client_id, openBrowser, lifetime.signal);
      const tokens = await tokenRequest(client, { ...grant, grant_type: 'authorization_code' });
      if (!tokens.refresh_token || (tokens.scope && !tokens.scope.split(' ').includes(SCOPE))) {
        access = undefined;
        return { status: 'consent-required' };
      }
      await saveToken(client, tokens.refresh_token);
      return await findEvents(tokens.access_token);
    } catch (error) {
      access = undefined;
      if (error.message === 'denied' || error.message === 'expired') return { status: error.message };
      return { status: 'connect-error' };
    }
  }

  return {
    getUpcoming() {
      if (!pendingRead) pendingRead = getUpcoming().finally(() => { pendingRead = undefined; });
      return pendingRead;
    },
    connect() {
      if (!pendingConnect) pendingConnect = connect().finally(() => { pendingConnect = undefined; });
      return pendingConnect;
    },
    dispose() { lifetime.abort(); }
  };
}

module.exports = { createGoogleCalendar };
