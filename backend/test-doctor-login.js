const http = require('http');

const payload = JSON.stringify({
  email: 'doctor.test@cardio.com',
  password: 'doctor123'
});

const req = http.request({
  hostname: 'localhost',
  port: 5000,
  path: '/api/auth/login',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': payload.length
  }
}, (res) => {
  let data = '';
  res.on('data', d => data += d);
  res.on('end', () => {
    try {
      const response = JSON.parse(data);
      console.log('✅ LOGIN SUCCESSFUL!\n');
      console.log('Status Code:', res.statusCode);
      console.log('Doctor Name:', response.user.name);
      console.log('Email:', response.user.email);
      console.log('Role:', response.user.role);
      console.log('Is Approved:', response.user.isApproved);
      console.log('JWT Token:', response.token.slice(0, 50) + '...');
      console.log('\nDestination:', response.destination);
    } catch (e) {
      console.log('Response:', data);
    }
    process.exit(0);
  });
});

req.setTimeout(5000, () => {
  console.log('Request timeout');
  process.exit(1);
});

req.on('error', (e) => {
  console.log('Error:', e.message);
  process.exit(1);
});

req.write(payload);
req.end();
