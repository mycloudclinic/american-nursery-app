/*
  Instagram Basic Display - Token Helper (No extra deps)
  - Starts a local callback server (http://localhost:54545/ig/callback)
  - Prints the authorization URL
  - Exchanges the code for a short-lived token, then for a long‑lived token
  - Prints INSTAGRAM_ACCESS_TOKEN (long-lived) and INSTAGRAM_USER_ID

  Requirements (set as env or you will be prompted):
  - INSTAGRAM_APP_ID
  - INSTAGRAM_APP_SECRET
  - INSTAGRAM_REDIRECT_URI (recommend http://localhost:54545/ig/callback)
*/

const http = require('http');

async function input(prompt) {
  return await new Promise((resolve) => {
    process.stdout.write(prompt);
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.once('data', (d) => {
      process.stdin.pause();
      resolve(d.toString().trim());
    });
  });
}

async function httpPostForm(url, form) {
  const body = new URLSearchParams(form).toString();
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`POST ${url} failed: ${res.status}`);
  return await res.json();
}

async function httpGet(url) {
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`);
  return await res.json();
}

async function main() {
  const APP_ID = process.env.INSTAGRAM_APP_ID || (await input('INSTAGRAM_APP_ID: '));
  const APP_SECRET = process.env.INSTAGRAM_APP_SECRET || (await input('INSTAGRAM_APP_SECRET: '));
  const REDIRECT_URI = process.env.INSTAGRAM_REDIRECT_URI || (await input('INSTAGRAM_REDIRECT_URI (e.g. http://localhost:54545/ig/callback): '));

  const server = http.createServer(async (req, res) => {
    try {
      if (!req.url) return;
      const u = new URL(req.url, 'http://localhost:54545');
      if (u.pathname !== '/ig/callback') {
        res.writeHead(404); res.end('Not Found'); return;
      }
      const code = u.searchParams.get('code');
      if (!code) {
        res.writeHead(400); res.end('Missing code'); return;
      }

      // 1) Exchange code for short-lived token
      const shortToken = await httpPostForm('https://api.instagram.com/oauth/access_token', {
        client_id: APP_ID,
        client_secret: APP_SECRET,
        grant_type: 'authorization_code',
        redirect_uri: REDIRECT_URI,
        code,
      });

      // 2) Exchange for long-lived token
      const longToken = await httpGet(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(APP_SECRET)}&access_token=${encodeURIComponent(shortToken.access_token)}`);

      // 3) Get user id/username
      const me = await httpGet(`https://graph.instagram.com/me?fields=id,username&access_token=${encodeURIComponent(longToken.access_token)}`);

      const output = {
        INSTAGRAM_USER_ID: me.id,
        INSTAGRAM_USERNAME: me.username,
        INSTAGRAM_ACCESS_TOKEN: longToken.access_token,
        note: 'Store the token securely; refresh before expiry using ig_refresh_token endpoint.'
      };

      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(`Success! You can close this tab.\n\n${JSON.stringify(output, null, 2)}`);

      console.log('\nInstagram token helper completed:\n');
      console.log(output);
      console.log('\nRefresh URL:');
      console.log(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${longToken.access_token}`);

      // graceful shutdown after success
      setTimeout(() => process.exit(0), 100);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end(`Error: ${err.message}`);
      console.error('Error during token exchange:', err);
    }
  });

  await new Promise((resolve) => server.listen(54545, resolve));

  const authUrl = new URL('https://api.instagram.com/oauth/authorize');
  authUrl.searchParams.set('client_id', APP_ID);
  authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
  authUrl.searchParams.set('scope', 'user_profile,user_media');
  authUrl.searchParams.set('response_type', 'code');

  console.log('\n1) Ensure your app has Instagram Basic Display configured and the redirect URI whitelisted.');
  console.log(`2) Open this URL in a browser and authorize:\n\n${authUrl.toString()}\n`);
  console.log('3) After authorizing, you will be redirected back here and tokens will be printed.');
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});


