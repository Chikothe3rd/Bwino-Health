async function registerUser(body) {
  const url = 'http://127.0.0.1:3000/auth/register';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (res.ok) {
      console.log(`✅ Success registering ${body.role || 'PATIENT'}: ${body.email}`);
      return data;
    } else {
      console.log(`❌ Failed registering ${body.role || 'PATIENT'} (${body.email}):`, data);
      return null;
    }
  } catch (err) {
    console.log(`❌ Error registering ${body.role || 'PATIENT'} (${body.email}):`, err.message);
    return null;
  }
}

async function main() {
  console.log('--- Creating Test Users via REST API ---');

  // 1. Patient User
  const patient = await registerUser({
    email: 'patient@bwinohealth.com',
    password: 'BwinoPatient@2026',
    role: 'PATIENT',
    firstName: 'Jane',
    lastName: 'Mwanza',
    phoneNumber: '0970000002',
    gender: 'FEMALE',
    ageGroup: 'ADULT',
    location: 'Lusaka'
  });

  // 2. Doctor User
  const doctor = await registerUser({
    email: 'doctor@bwinohealth.com',
    password: 'BwinoDoctor@2026',
    role: 'DOCTOR',
    firstName: 'Chipo',
    lastName: 'Tembo',
    phoneNumber: '0970000003',
    gender: 'MALE',
    age: '35',
    specialization: 'Pediatrics',
    credentials: 'HPCZ-PEDI-789',
    university: 'University of Zambia',
    experience: '8 years'
  });

  // 3. Pharmacy User
  const pharmacy = await registerUser({
    email: 'pharmacy@bwinohealth.com',
    password: 'BwinoPharmacy@2026',
    role: 'PHARMACY',
    businessName: 'Zambia Community Pharmacy',
    phoneNumber: '0970000004',
    address: 'Great East Road, Lusaka'
  });

  console.log('\nTest users setup finished.');
}

main();
