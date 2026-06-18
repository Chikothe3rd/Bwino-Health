import { io } from 'socket.io-client';

const API_URL = 'http://127.0.0.1:3000';
const WS_URL = 'http://127.0.0.1:3000';

async function runTest() {
  console.log('🚀 Starting Telemedicine Flow Verification...');

  try {
    // 1. Register Doctor
    console.log('--- Registering Doctor ---');
    const docRes = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Dr. Mike',
        lastName: 'Zimba',
        email: `mike.zimba.${Date.now()}@bwino.com`,
        password: 'password123',
        role: 'DOCTOR',
        specialization: 'Cardiology',
        credentials: 'MD-12345'
      })
    });
    const docData = await docRes.json();
    if (!docRes.ok) throw new Error(`Doctor registration failed: ${docData.message}`);
    const docToken = docData.access_token;
    const docId = docData.user.id;
    console.log('✅ Doctor registered:', docId);

    // 2. Register Patient
    console.log('--- Registering Patient ---');
    const patRes = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Alice',
        lastName: 'Patient',
        email: `alice.patient.${Date.now()}@bwino.com`,
        password: 'password123',
        role: 'PATIENT'
      })
    });
    const patData = await patRes.json();
    if (!patRes.ok) throw new Error(`Patient registration failed: ${patData.message}`);
    const patToken = patData.access_token;
    const patId = patData.user.id;
    console.log('✅ Patient registered:', patId);

    // 3. Connect Sockets
    console.log('--- Connecting Sockets ---');
    
    const docSocket = io(WS_URL, { auth: { token: docToken }, transports: ['websocket'] });
    const patSocket = io(WS_URL, { auth: { token: patToken }, transports: ['websocket'] });

    await new Promise((resolve, reject) => {
        let connected = 0;
        docSocket.on('connect', () => {
            console.log('✅ Doctor Socket Connected');
            docSocket.emit('register', docId);
            connected++;
            if (connected === 2) resolve();
        });
        patSocket.on('connect', () => {
            console.log('✅ Patient Socket Connected');
            patSocket.emit('register', patId);
            connected++;
            if (connected === 2) resolve();
        });
        setTimeout(() => reject(new Error('Socket connection timed out')), 5000);
    });

    // 4. Patient calls Doctor
    console.log('--- Initiating Call ---');
    patSocket.emit('call-user', {
      doctorId: docId,
      patientId: patId,
      patientName: 'Alice Patient'
    });

    // 5. Doctor receives and accepts call
    const roomId = await new Promise((resolve, reject) => {
      docSocket.on('incoming-call', (data) => {
        console.log('✅ Doctor received incoming call from:', data.patientName);
        console.log('--- Accepting Call ---');
        docSocket.emit('accept-call', { callerSocketId: data.callerSocketId });
      });

      patSocket.on('call-accepted', (data) => {
        console.log('✅ Patient received call-accepted. Room ID:', data.roomId);
        resolve(data.roomId);
      });

      docSocket.on('call-accepted', (data) => {
        console.log('✅ Doctor received call-accepted. Room ID:', data.roomId);
      });

      setTimeout(() => reject(new Error('Call acceptance timed out')), 10000);
    });

    console.log('🎉 Telemedicine flow verified successfully! Room ID:', roomId);

    // 6. Verify Monitoring Assignment
    console.log('--- Verifying Monitoring Assignment ---');
    const assignmentsRes = await fetch(`${API_URL}/monitoring/doctor/${docId}`, {
        headers: { Authorization: `Bearer ${docToken}` }
    });
    const assignments = await assignmentsRes.json();
    const found = assignments.find(a => a.patientId === patId || a.patient?.id === patId || a.patient?.userId === patId);
    if (found) {
        console.log('✅ Automated Monitoring Assignment verified.');
    } else {
        console.warn('⚠️ Monitoring Assignment not found. Assignments:', assignments);
    }

    // 7. Test Account Deletion (Offboarding)
    console.log('--- Testing Account Deletion ---');
    const delRes = await fetch(`${API_URL}/auth/delete-account`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${patToken}` }
    });
    if (delRes.ok) {
        console.log('✅ Patient Account Deleted.');
    } else {
        const delData = await delRes.json();
        throw new Error(`Account deletion failed: ${delData.message}`);
    }

    docSocket.disconnect();
    patSocket.disconnect();
    process.exit(0);

  } catch (err) {
    console.error('❌ TEST FAILED:', err.message);
    process.exit(1);
  }
}

runTest();
