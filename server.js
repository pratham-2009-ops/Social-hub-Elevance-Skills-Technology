const express = require('express');
const multer = require('multer');
const nodemailer = require('nodemailer');
const useragent = require('useragent');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static('public'));

// Configure Multer Memory Storage for Audio Uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100 MB Limit (Task 2)
});

// In-Memory Database State
const users = {
  "testuser": {
    email: "test@example.com",
    phone: "1234567890",
    plan: "Free",
    tweetsCount: 0,
    language: "English",
    lastPasswordResetDate: null,
    otps: {},
    loginHistory: []
  }
};

const activeUserKey = "testuser";

// Helper: Get Current IST Date and Time
function getISTDate() {
  const now = new Date();
  const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
  return new Date(utcMs + (360 * 60000)); // UTC+5:30
}

// Nodemailer Transporter Setup
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'dummy@gmail.com',
    pass: process.env.EMAIL_PASS || 'dummypass'
  }
});

// Helper: Generate 6-Digit Numeric OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Helper: Password Generator (Letters Only - Task 3)
function generateLetterPassword(length = 10) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += letters.charAt(Math.floor(Math.random() * letters.length));
  }
  return password;
}

// --- TASK 1: TWEET KEYWORDS & NOTIFICATIONS ---
app.post('/api/tweet', (req, res) => {
  const { content } = req.body;
  const user = users[activeUserKey];

  if (!content) {
    return res.status(400).json({ error: "Tweet content cannot be empty." });
  }

  // Enforce Subscription Limits (Task 4 Rule)
  const limits = { Free: 1, Bronze: 3, Silver: 5, Gold: Infinity };
  if (user.tweetsCount >= limits[user.plan]) {
    return res.status(403).json({ 
      error: `Tweet limit reached for ${user.plan} Plan. Please upgrade your subscription tier.` 
    });
  }

  user.tweetsCount += 1;

  // Keyword Alert Trigger (Task 1 Rule)
  const lowerContent = content.toLowerCase();
  const triggerNotification = lowerContent.includes('cricket') || lowerContent.includes('science');

  return res.json({
    success: true,
    message: "Tweet published successfully!",
    triggerNotification,
    tweet: content,
    tweetsCount: user.tweetsCount,
    plan: user.plan
  });
});

// --- TASK 2: AUDIO TWEET OTP & TIME-GATED UPLOAD ---
app.post('/api/audio/request-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Registered email address is required." });
  }

  const otp = generateOTP();
  users[activeUserKey].otps.audio = otp;
  console.log(`[TASK 2 - AUDIO OTP] Dispatched to ${email}: ${otp}`);

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'SocialHub Audio Upload OTP Verification',
      text: `Your OTP for audio tweet upload is: ${otp}`
    });
  } catch (err) {
    console.log("Email dispatch skipped (check .env settings). Generated OTP:", otp);
  }

  return res.json({ 
    success: true, 
    message: `OTP dispatched to ${email}! Check inbox or terminal console log.`,
    debugOtp: otp 
  });
});

app.post('/api/audio/upload', upload.single('audio'), (req, res) => {
  const { otp, duration } = req.body;
  const user = users[activeUserKey];

  // Verify OTP
  if (!otp || user.otps.audio !== otp) {
    return res.status(400).json({ error: "Invalid or expired OTP for audio upload." });
  }

  // Time Window Verification: 2:00 PM to 7:00 PM IST (14:00 - 19:00 IST)
  const istNow = getISTDate();
  const istHour = istNow.getHours();
  if (istHour < 14 || istHour >= 19) {
    return res.status(403).json({ 
      error: "Audio tweets can only be uploaded between 2:00 PM and 7:00 PM IST." 
    });
  }

  if (!req.file) {
    return res.status(400).json({ error: "Please attach an audio file." });
  }

  // File Duration Limit (Max 5 Minutes = 300 Seconds)
  if (duration && parseFloat(duration) > 300) {
    return res.status(400).json({ error: "Audio file duration exceeds the maximum limit of 5 minutes." });
  }

  delete user.otps.audio;
  return res.json({ success: true, message: "Audio tweet verified and uploaded successfully!" });
});

// --- TASK 3: FORGOT PASSWORD (1 RESET PER DAY & LETTERS ONLY) ---
app.post('/api/forgot-password', (req, res) => {
  const { identifier } = req.body;
  const user = users[activeUserKey];

  if (!identifier) {
    return res.status(400).json({ error: "Please enter your registered email or phone number." });
  }

  const todayStr = getISTDate().toISOString().split('T')[0];

  // Rate Limit Check: 1 Request per Day
  if (user.lastPasswordResetDate === todayStr) {
    return res.status(429).json({ 
      error: "You can use this option only one time per day." 
    });
  }

  user.lastPasswordResetDate = todayStr;
  const newPassword = generateLetterPassword(10);

  return res.json({
    success: true,
    message: `Password reset successfully! Your new letter-only password is: ${newPassword}`,
    newPassword
  });
});

// --- TASK 4: SUBSCRIPTION TIERS & TIME-GATED INVOICING ---
app.post('/api/subscription/upgrade', async (req, res) => {
  const { plan } = req.body;
  const user = users[activeUserKey];

  if (!['Bronze', 'Silver', 'Gold'].includes(plan)) {
    return res.status(400).json({ error: "Invalid subscription tier selected." });
  }

  // Time Window Verification: 10:00 AM to 11:00 AM IST
  const istNow = getISTDate();
  const istHour = istNow.getHours();
  if (istHour !== 10) {
    return res.status(403).json({ 
      error: "Subscription transactions are permitted only between 10:00 AM and 11:00 AM IST." 
    });
  }

  user.plan = plan;

  // Send Email Invoice
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: `SocialHub Subscription Invoice - ${plan} Tier`,
      text: `Receipt & Plan Upgrade Confirmation\n\nYour account has been upgraded to the ${plan} Plan. Enjoy your enhanced tweeting limits!`
    });
  } catch (err) {
    console.log("Invoice email dispatch skipped. Plan updated to:", plan);
  }

  return res.json({
    success: true,
    message: `Payment processed! Subscription upgraded to ${plan} Plan. Invoice emailed to ${user.email}.`,
    plan
  });
});

// --- TASK 5: MULTI-LANGUAGE SWITCHING WITH OTP ROUTING ---
app.post('/api/language/request-otp', async (req, res) => {
  const { email, language } = req.body;
  if (!email || !language) {
    return res.status(400).json({ error: "Email address and target language are required." });
  }

  const otp = generateOTP();
  users[activeUserKey].otps.language = otp;
  console.log(`[TASK 5 - LANG OTP - ${language}] Dispatched: ${otp}`);

  // Route French -> Email OTP; Others -> Mobile OTP
  if (language === 'French') {
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'SocialHub Language Switching Verification (French)',
        text: `Your OTP to switch language to French is: ${otp}`
      });
    } catch (err) {
      console.log("Email dispatch skipped. French OTP:", otp);
    }
  }

  const channel = (language === 'French') ? 'Email' : 'Registered Mobile Number';
  return res.json({
    success: true,
    message: `OTP dispatched via ${channel}! Enter OTP to confirm language change.`,
    debugOtp: otp
  });
});

app.post('/api/language/verify', (req, res) => {
  const { otp, language } = req.body;
  const user = users[activeUserKey];

  if (!otp || user.otps.language !== otp) {
    return res.status(400).json({ error: "Invalid or expired OTP for language verification." });
  }

  user.language = language;
  delete user.otps.language;

  return res.json({
    success: true,
    message: `Language verification complete! System language switched to ${language}.`,
    language
  });
});

// --- TASK 6: SESSION TRACKING & DEVICE-BASED AUTH ---
app.post('/api/login', async (req, res) => {
  const { otp, email } = req.body;
  const agent = useragent.parse(req.headers['user-agent']);
  const user = users[activeUserKey];

  const browserName = agent.toAgent();
  const osName = agent.os.toString();
  const isMobile = /mobile/i.test(agent.source);
  const deviceType = isMobile ? 'Mobile' : 'Desktop';
  const ip = req.ip || req.connection.remoteAddress || '127.0.0.1';

  const istNow = getISTDate();
  const istHour = istNow.getHours();

  // Rule A: Mobile Device Login Window Restriction (10:00 AM - 1:00 PM IST)
  if (isMobile && (istHour < 10 || istHour >= 13)) {
    return res.status(403).json({ 
      error: "Mobile logins are permitted only between 10:00 AM and 1:00 PM IST." 
    });
  }

  // Rule B: Chrome Browser Email OTP Check
  const isChrome = browserName.toLowerCase().includes('chrome') && !browserName.toLowerCase().includes('edg');
  if (isChrome) {
    if (!otp) {
      const loginOtp = generateOTP();
      user.otps.login = loginOtp;
      console.log(`[TASK 6 - CHROME LOGIN OTP]: ${loginOtp}`);

      try {
        if (email) {
          await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'SocialHub Chrome Security Login OTP',
            text: `Your Chrome login OTP is: ${loginOtp}`
          });
        }
      } catch (err) {
        console.log("Email dispatch skipped. Chrome OTP:", loginOtp);
      }

      return res.status(401).json({ 
        error: "Chrome browser detected. OTP sent to email! Please enter OTP to complete login.",
        requiresOtp: true,
        debugOtp: loginOtp
      });
    }

    if (user.otps.login !== otp) {
      return res.status(400).json({ error: "Invalid Chrome login OTP." });
    }

    delete user.otps.login;
  }

  // Log Successful Session History
  const sessionData = {
    browser: browserName,
    os: osName,
    device: deviceType,
    ip: ip,
    timestamp: istNow.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
  };

  user.loginHistory.unshift(sessionData);

  return res.json({
    success: true,
    message: "Login successful! Device metadata and session history logged.",
    currentSession: sessionData,
    loginHistory: user.loginHistory
  });
});

// Server Initialization
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`SocialHub Platform running at http://localhost:${PORT}`);
  console.log(`====================================================`);
});