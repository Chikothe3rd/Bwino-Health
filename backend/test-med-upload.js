import fs from 'fs';
import { Blob } from 'buffer';

async function test() {
  const loginRes = await fetch('http://localhost:3000/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'pharmacy3@example.com', password: 'password123' })
  });
  
  let token;
  const data = await loginRes.json();
  if (loginRes.ok && data.access_token) {
    console.log('Login success:', data);
    token = data.access_token;
  } else {
    const regRes = await fetch('http://localhost:3000/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pharmacy3@example.com', password: 'password123', role: 'PHARMACY', businessName: 'Test Pharma 3' })
    });
    const regData = await regRes.json();
    console.log('Reg success:', regData);
    token = regData.access_token;
  }

  const medRes = await fetch('http://localhost:3000/pharmacy/medicines', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: JSON.stringify({
      name: 'Test Med',
      price: 10,
      stock: 100,
      category: 'General'
    })
  });
  
  if (!medRes.ok) {
    console.error('Failed to create medicine', await medRes.text());
    return;
  }
  const medicine = await medRes.json();
  console.log('Created medicine:', medicine);

  fs.writeFileSync('test-image.jpg', 'fake image data');
  const fileData = fs.readFileSync('test-image.jpg');
  const blob = new Blob([fileData], { type: 'image/jpeg' });
  
  const form = new FormData();
  form.append('file', blob, 'test-image.jpg');
  
  const imgRes = await fetch(`http://localhost:3000/pharmacy/medicines/${medicine.id}/image`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` }, // fetch sets multipart boundary automatically
    body: form
  });

  if (!imgRes.ok) {
    console.error('Failed to upload image', await imgRes.text());
  } else {
    console.log('Uploaded image:', await imgRes.json());
  }
}

test().catch(console.error);
