async function testLoginAndReset() {
  const email = 'test@bwino.com';
  const password = 'password123';

  console.log('--- TESTING LOGIN ---');
  try {
    const loginRes = await fetch('http://127.0.0.1:3000/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const loginData = await loginRes.json();
    if (loginRes.ok) {
      console.log('LOGIN SUCCESS:', loginData.user.email);
    } else {
      console.log('LOGIN FAILED:', loginData);
    }
  } catch (err) {
    console.log('LOGIN ERROR:', err.message);
  }

  console.log('\n--- TESTING FORGOT PASSWORD (SENDGRID) ---');
  try {
    const resetRes = await fetch('http://127.0.0.1:3000/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const resetData = await resetRes.json();
    if (resetRes.ok) {
      console.log('RESET REQUEST SUCCESS:', resetData.message);
    } else {
      console.log('RESET REQUEST FAILED:', resetData);
    }
  } catch (err) {
    console.log('RESET REQUEST ERROR:', err.message);
  }
}

testLoginAndReset();
