const API_URL = 'http://127.0.0.1:3000';

async function verifyDoctorProfileUpdate() {
  console.log('🚀 Verifying Doctor Profile Update...');

  try {
    // 1. Register a new Doctor
    const email = `doc.update.${Date.now()}@bwino.com`;
    const regRes = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Update',
        lastName: 'Test',
        email,
        password: 'password123',
        role: 'DOCTOR',
        specialization: 'General',
        credentials: 'X-123'
      })
    });
    const regData = await regRes.json();
    if (!regRes.ok) throw new Error(`Registration failed: ${regData.message}`);
    const token = regData.access_token;
    console.log('✅ Doctor registered.');

    // 2. Update Profile
    console.log('--- Updating Profile ---');
    const updateRes = await fetch(`${API_URL}/users/profile/doctor`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        phoneNumber: '+260977123456',
        specialization: 'Neurosurgeon',
        location: 'Lusaka Main Hospital',
        experience: '15 years',
        consultationHours: '9am - 5pm',
        nrc: '111111/11/1',
        profilePicture: 'https://example.com/avatar.jpg'
      })
    });
    if (!updateRes.ok) {
        const errData = await updateRes.json();
        throw new Error(`Update failed: ${errData.message}`);
    }
    console.log('✅ Profile update request successful.');

    // 3. Verify changes via /auth/profile
    console.log('--- Verifying Changes ---');
    const profileRes = await fetch(`${API_URL}/auth/profile`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const profileData = await profileRes.json();
    
    const doc = profileData.doctorProfile;
    const checks = [
        { key: 'phoneNumber', expected: '+260977123456', actual: profileData.phoneNumber },
        { key: 'specialization', expected: 'Neurosurgeon', actual: doc.specialization },
        { key: 'location', expected: 'Lusaka Main Hospital', actual: doc.location },
        { key: 'experience', expected: '15 years', actual: doc.experience },
        { key: 'consultationHours', expected: '9am - 5pm', actual: doc.consultationHours },
        { key: 'nrc', expected: '111111/11/1', actual: doc.nrc },
        { key: 'profilePicture', expected: 'https://example.com/avatar.jpg', actual: doc.profilePicture },
    ];

    let allPassed = true;
    checks.forEach(c => {
        if (c.actual === c.expected) {
            console.log(`✅ ${c.key} matches: ${c.actual}`);
        } else {
            console.error(`❌ ${c.key} mismatch! Expected: ${c.expected}, Actual: ${c.actual}`);
            allPassed = false;
        }
    });

    if (allPassed) {
        console.log('🎉 Doctor Profile Enhancement Verified Successfully!');
    } else {
        throw new Error('Verification failed due to mismatched fields.');
    }

    await new Promise(r => setTimeout(r, 1500));
    process.exit(0);

  } catch (err) {
    console.error('❌ VERIFICATION FAILED:', err.message);
    await new Promise(r => setTimeout(r, 1500));
    process.exit(1);
  }
}

verifyDoctorProfileUpdate();
