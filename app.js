// Request Native Browser Notification Permission on Startup
if ("Notification" in window) {
  if (Notification.permission !== "granted" && Notification.permission !== "denied") {
    Notification.requestPermission();
  }
}

// Theme Switcher Toggle Function
function toggleTheme() {
  const html = document.documentElement;
  const btn = document.getElementById('themeBtn');
  const currentTheme = html.getAttribute('data-theme');
  
  if (currentTheme === 'dark') {
    html.setAttribute('data-theme', 'light');
    btn.innerText = '🌙 Dark Mode';
  } else {
    html.setAttribute('data-theme', 'dark');
    btn.innerText = '☀️ Light Mode';
  }
}

// Helper: Render On-Page Alert Banners
function showAlert(elementId, message, isSuccess) {
  const alertBox = document.getElementById(elementId);
  if (!alertBox) return;

  alertBox.style.display = 'block';
  alertBox.innerText = message;

  if (isSuccess) {
    alertBox.style.background = 'rgba(34, 197, 94, 0.15)';
    alertBox.style.color = '#4ade80';
    alertBox.style.border = '1px solid rgba(34, 197, 94, 0.3)';
  } else {
    alertBox.style.background = 'rgba(239, 68, 68, 0.15)';
    alertBox.style.color = '#f87171';
    alertBox.style.border = '1px solid rgba(239, 68, 68, 0.3)';
  }
}

// --- TASK 1: POST TWEET & TRIGGER POPUP ---
async function postTweet() {
  const contentInput = document.getElementById('tweetContent');
  const notifToggle = document.getElementById('notifToggle');
  const content = contentInput.value.trim();

  if (!content) {
    showAlert('tweetAlert', 'Please enter some tweet content.', false);
    return;
  }

  try {
    const res = await fetch('/api/tweet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content })
    });

    const data = await res.json();

    if (!res.ok) {
      showAlert('tweetAlert', data.error || 'Failed to publish tweet.', false);
      return;
    }

    showAlert('tweetAlert', `✅ ${data.message}`, true);
    contentInput.value = '';

    // Trigger Notification if Keyword Detected & Checked
    if (data.triggerNotification && notifToggle.checked) {
      triggerBrowserNotification(content);
    }
  } catch (err) {
    showAlert('tweetAlert', 'Server connection error.', false);
  }
}

function triggerBrowserNotification(tweetText) {
  if (!("Notification" in window)) {
    alert(`[Keyword Popup]: ${tweetText}`);
    return;
  }

  if (Notification.permission === "granted") {
    new Notification("Keyword Tweet Alert!", { body: tweetText });
  } else if (Notification.permission !== "denied") {
    Notification.requestPermission().then(permission => {
      if (permission === "granted") {
        new Notification("Keyword Tweet Alert!", { body: tweetText });
      } else {
        alert(`[Keyword Popup]: ${tweetText}`);
      }
    });
  } else {
    alert(`[Keyword Popup]: ${tweetText}`);
  }
}

// --- TASK 2: AUDIO TWEET REQUEST & UPLOAD ---
async function requestAudioOtp() {
  const email = document.getElementById('audioEmail').value.trim();
  if (!email) {
    showAlert('audioAlert', 'Please enter an email address for OTP.', false);
    return;
  }

  try {
    const res = await fetch('/api/audio/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert('audioAlert', data.error, false);
      return;
    }

    showAlert('audioAlert', `✅ ${data.message}`, true);
  } catch (err) {
    showAlert('audioAlert', 'Server connection error.', false);
  }
}

async function uploadAudio() {
  const otp = document.getElementById('audioOtp').value.trim();
  const fileInput = document.getElementById('audioFile');

  if (!otp || !fileInput.files[0]) {
    showAlert('audioAlert', 'Please provide both the OTP and an audio file.', false);
    return;
  }

  const formData = new FormData();
  formData.append('otp', otp);
  formData.append('audio', fileInput.files[0]);

  try {
    const res = await fetch('/api/audio/upload', {
      method: 'POST',
      body: formData
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert('audioAlert', data.error, false);
      return;
    }

    showAlert('audioAlert', `✅ ${data.message}`, true);
    document.getElementById('audioOtp').value = '';
    fileInput.value = '';
  } catch (err) {
    showAlert('audioAlert', 'Server connection error.', false);
  }
}

// --- TASK 3: PASSWORD RECOVERY ---
async function resetPassword() {
  const identifier = document.getElementById('resetIdentifier').value.trim();
  if (!identifier) {
    showAlert('resetAlert', 'Please enter your email or phone number.', false);
    return;
  }

  try {
    const res = await fetch('/api/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier })
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert('resetAlert', data.error, false);
      return;
    }

    showAlert('resetAlert', `✅ ${data.message}`, true);
  } catch (err) {
    showAlert('resetAlert', 'Server connection error.', false);
  }
}

// --- TASK 4: SUBSCRIPTION UPGRADE ---
async function upgradePlan() {
  const plan = document.getElementById('planSelect').value;

  try {
    const res = await fetch('/api/subscription/upgrade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan })
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert('planAlert', data.error, false);
      return;
    }

    showAlert('planAlert', `✅ ${data.message}`, true);
  } catch (err) {
    showAlert('planAlert', 'Server connection error.', false);
  }
}

// --- TASK 5: MULTI-LANGUAGE SWITCHING ---
async function requestLangOtp() {
  const email = document.getElementById('langEmail').value.trim();
  const language = document.getElementById('langSelect').value;

  if (!email) {
    showAlert('langAlert', 'Please enter your email address.', false);
    return;
  }

  try {
    const res = await fetch('/api/language/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, language })
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert('langAlert', data.error, false);
      return;
    }

    showAlert('langAlert', `✅ ${data.message}`, true);
  } catch (err) {
    showAlert('langAlert', 'Server connection error.', false);
  }
}

async function verifyLanguage() {
  const otp = document.getElementById('langOtp').value.trim();
  const language = document.getElementById('langSelect').value;

  if (!otp) {
    showAlert('langAlert', 'Please enter the verification OTP.', false);
    return;
  }

  try {
    const res = await fetch('/api/language/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp, language })
    });

    const data = await res.json();
    if (!res.ok) {
      showAlert('langAlert', data.error, false);
      return;
    }

    showAlert('langAlert', `✅ ${data.message}`, true);
    document.getElementById('langOtp').value = '';
  } catch (err) {
    showAlert('langAlert', 'Server connection error.', false);
  }
}

// --- TASK 6: LOGIN SESSION TRACKING ---
async function loginUser() {
  const otp = document.getElementById('loginOtp').value.trim();
  const output = document.getElementById('historyOutput');

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp })
    });

    const data = await res.json();

    if (!res.ok) {
      showAlert('loginAlert', data.error, false);
      return;
    }

    showAlert('loginAlert', `✅ ${data.message}`, true);
    output.innerText = JSON.stringify(data.loginHistory, null, 2);
  } catch (err) {
    showAlert('loginAlert', 'Server connection error.', false);
  }
}