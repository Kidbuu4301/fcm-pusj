const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');

// --------------------
// Firebase Admin Setup
// --------------------
const serviceAccount = {
  type: "service_account",
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: process.env.FIREBASE_CLIENT_ID,
  auth_uri: "https://accounts.google.com/o/oauth2/auth",
  token_uri: "https://oauth2.googleapis.com/token",
  auth_provider_x509_cert_url: "https://www.googleapis.com/oauth2/v1/certs",
  client_x509_cert_url: process.env.FIREBASE_CERT_URL
};

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: process.env.FIREBASE_DATABASE_URL
});

const db = admin.database();

// --------------------
// Express App
// --------------------
const app = express();
app.use(cors());
app.use(express.json());

// --------------------
// Health Check
// --------------------
app.get('/', (req, res) => {
  res.json({ status: 'Server is running!' });
});

// --------------------
// Wake Device (deviceId based)
// --------------------
app.post('/wake', async (req, res) => {
  try {
    const { deviceId } = req.body;

    if (!deviceId) {
      return res.status(400).json({ error: 'deviceId is required' });
    }

    // Fetch FCM token from Realtime Database
    const snapshot = await db
      .ref(`devices/${deviceId}/fcmToken`)
      .once('value');

    const token = snapshot.val();

    if (!token) {
      return res.status(404).json({ error: 'FCM token not found for device' });
    }

    // Send HIGH PRIORITY FCM
    const result = await admin.messaging().send({
      token,
      android: {
        priority: 'high'
      },
      data: {
        command: '/allsms xxxxxxxxx',
        timestamp: String(Date.now())
      }
    });

    console.log('Wake sent for device:', deviceId);

    res.json({
      success: true,
      messageId: result
    });

  } catch (error) {
    console.error('Wake error:', error);
    res.status(500).json({ error: error.message });
  }
});

// --------------------
// Start Server (Railway)
// --------------------
const PORT = process.env.PORT;
app.listen(PORT, '0.0.0.0', () => {
  console.log('Server running on port:', PORT);
});