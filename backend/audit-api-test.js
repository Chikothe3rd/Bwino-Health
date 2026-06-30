// Backend API Smoke Test
const http = require('http');

function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const opts = {
      hostname: '127.0.0.1', port: 3000, path, method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (token) opts.headers['Authorization'] = `Bearer ${token}`;
    const req = http.request(opts, res => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  // 2.3 Health endpoint
  try {
    const health = await request('GET', '/');
    console.log(`✅ 2.3 Health endpoint: ${health.status} — ${JSON.stringify(health.body).substring(0, 80)}`);
  } catch (e) {
    console.error('❌ 2.3 Health endpoint FAILED:', e.message);
  }

  // 2.4 Auth flow — register + login
  const testEmail = `audit-test-${Date.now()}@test.com`;
  let token = null;
  try {
    const reg = await request('POST', '/auth/register', {
      email: testEmail,
      password: 'AuditTest123!',
      role: 'PATIENT',
      firstName: 'Audit',
      lastName: 'Test'
    });
    console.log(`✅ 2.4a Register: ${reg.status} — ${reg.body?.access_token ? 'token received' : JSON.stringify(reg.body).substring(0, 100)}`);
    token = reg.body?.access_token;
  } catch (e) {
    console.error('❌ 2.4a Register FAILED:', e.message);
  }

  if (!token) {
    try {
      const login = await request('POST', '/auth/login', {
        email: testEmail,
        password: 'AuditTest123!'
      });
      console.log(`✅ 2.4b Login: ${login.status} — ${login.body?.access_token ? 'token received' : JSON.stringify(login.body).substring(0, 100)}`);
      token = login.body?.access_token;
    } catch (e) {
      console.error('❌ 2.4b Login FAILED:', e.message);
    }
  }

  // 2.5 Protected endpoint
  if (token) {
    try {
      const profile = await request('GET', '/users/profile', null, token);
      console.log(`✅ 2.5 Profile endpoint: ${profile.status} — ${JSON.stringify(profile.body).substring(0, 120)}`);
    } catch (e) {
      console.error('❌ 2.5 Profile FAILED:', e.message);
    }
  } else {
    console.log('⚠️  2.5 Skipped (no token)');
  }

  // 2.6 Admin endpoint (will fail without ADMIN token — that's expected)
  try {
    const admin = await request('GET', '/admin/dashboard', null, token);
    console.log(`ℹ️  2.6 Admin dashboard: ${admin.status} — ${admin.status === 403 ? 'Correctly rejected non-admin' : JSON.stringify(admin.body).substring(0, 100)}`);
  } catch (e) {
    console.error('❌ 2.6 Admin endpoint FAILED:', e.message);
  }

  // Cleanup: delete the test user
  if (token) {
    try {
      const del = await request('DELETE', '/users/profile', null, token);
      console.log(`🧹 Cleanup: ${del.status}`);
    } catch (e) { /* ignore */ }
  }
}
main();
