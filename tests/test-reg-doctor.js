async function test() {
  try {
    const res = await fetch('http://127.0.0.1:3000/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Doctor',
        lastName: 'Test',
        email: 'doctor@bwino.com',
        phoneNumber: '0970000001',
        password: 'password123',
        role: 'DOCTOR',
        credentials: 'HPCZ-12345'
      })
    });
    const data = await res.json();
    if (res.ok) {
      console.log('SUCCESS:', data);
    } else {
      console.log('FAILED:', data);
    }
  } catch (err) {
    console.log('ERROR:', err.message);
  }
}

test();
