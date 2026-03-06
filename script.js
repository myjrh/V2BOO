// ==================== GLOBAL VARIABLES ====================
let currentUser = null;
let unsubscribeUser = null;
let theme = localStorage.getItem('theme') || 'dark';

// ==================== FIREBASE REFERENCES ====================
const auth = window.auth;
const db = window.db;

// ==================== INIT ON PAGE LOAD ====================
document.addEventListener('DOMContentLoaded', () => {
  // Set initial theme
  document.body.classList.add(theme);

  // Render sidebar (if container exists)
  renderSidebar();

  // Theme toggle button
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', toggleTheme);
  }

  // Sidebar toggle
  const menuToggle = document.getElementById('menu-toggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', toggleSidebar);
  }

  // Close sidebar when clicking outside on mobile
  document.addEventListener('click', (e) => {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('menu-toggle');
    if (sidebar && sidebar.classList.contains('open') && !sidebar.contains(e.target) && !toggle.contains(e.target)) {
      sidebar.classList.remove('open');
      document.querySelector('.main-content')?.classList.remove('shifted');
    }
  });

  // Check auth state and run page-specific code
  auth.onAuthStateChanged(async (user) => {
    currentUser = user;
    if (user) {
      // Set up real-time user data listener
      if (unsubscribeUser) unsubscribeUser();
      unsubscribeUser = db.collection('users').doc(user.uid).onSnapshot((doc) => {
        if (doc.exists) {
          window.userData = doc.data();
          updateUIWithUserData();
        }
      });
    } else {
      if (unsubscribeUser) unsubscribeUser();
      window.userData = null;
    }

    // Page-specific logic
    const path = window.location.pathname.split('/').pop();
    switch (path) {
      case 'index.html':
      case '':
        handleIndexPage();
        break;
      case 'login.html':
        handleLoginPage();
        break;
      case 'dashboard.html':
        handleDashboardPage();
        break;
      case 'deposit.html':
        handleDepositPage();
        break;
      case 'contact.html':
        handleContactPage();
        break;
      case 'terms.html':
        handleTermsPage();
        break;
      case 'admin.html':
        handleAdminPage();
        break;
    }
  });
});

// ==================== SIDEBAR ====================
function renderSidebar() {
  const container = document.getElementById('sidebar-container');
  if (!container) return;

  const menuItems = [
    { icon: '🏠', text: 'Home', link: 'dashboard.html', auth: true },
    { icon: '🚀', text: 'Services', link: 'dashboard.html#services', auth: true },
    { icon: '📞', text: 'Customer Support', link: 'contact.html', auth: false },
    { icon: '💰', text: 'Deposit', link: 'deposit.html', auth: true },
    { icon: '📜', text: 'Terms & Conditions', link: 'terms.html', auth: false },
    { icon: '💸', text: 'Earn Money', link: 'dashboard.html#earn', auth: true }
  ];

  let html = `
    <div class="sidebar" id="sidebar">
      <div class="logo">BoostifyX</div>
      <div class="tagline">Boost Your Social Power</div>
      <nav>
        <ul>
  `;

  menuItems.forEach(item => {
    // If item requires auth and user not logged in, we still show but link will redirect to login (handled by click)
    html += `<li><a href="${item.link}" class="sidebar-link" data-auth="${item.auth}">${item.icon} ${item.text}</a></li>`;
  });

  html += `
        </ul>
      </nav>
    </div>
  `;
  container.innerHTML = html;

  // Add click handlers to check auth
  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.addEventListener('click', (e) => {
      const requiresAuth = link.dataset.auth === 'true';
      if (requiresAuth && !currentUser) {
        e.preventDefault();
        window.location.href = 'login.html';
      }
    });
  });
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const mainContent = document.querySelector('.main-content');
  if (sidebar) {
    sidebar.classList.toggle('open');
    if (mainContent) {
      mainContent.classList.toggle('shifted', sidebar.classList.contains('open'));
    }
  }
}

// ==================== THEME ====================
function toggleTheme() {
  theme = theme === 'dark' ? 'light' : 'dark';
  document.body.classList.remove('dark', 'light');
  document.body.classList.add(theme);
  localStorage.setItem('theme', theme);
}

// ==================== AUTH PAGES ====================
function handleIndexPage() {
  // If user is logged in, redirect to dashboard
  if (currentUser) {
    window.location.href = 'dashboard.html';
  } else {
    // Show some landing content (we already have in HTML)
  }
}

function handleLoginPage() {
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const toggleSignup = document.getElementById('toggle-signup');
  const toggleLogin = document.getElementById('toggle-login');

  if (toggleSignup) {
    toggleSignup.addEventListener('click', (e) => {
      e.preventDefault();
      loginForm.style.display = 'none';
      signupForm.style.display = 'block';
    });
  }
  if (toggleLogin) {
    toggleLogin.addEventListener('click', (e) => {
      e.preventDefault();
      signupForm.style.display = 'none';
      loginForm.style.display = 'block';
    });
  }

  // Login
  const loginBtn = document.getElementById('login-btn');
  if (loginBtn) {
    loginBtn.addEventListener('click', async () => {
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      try {
        await auth.signInWithEmailAndPassword(email, password);
        window.location.href = 'dashboard.html';
      } catch (error) {
        alert('Login failed: ' + error.message);
      }
    });
  }

  // Signup
  const signupBtn = document.getElementById('signup-btn');
  if (signupBtn) {
    signupBtn.addEventListener('click', async () => {
      const email = document.getElementById('signup-email').value;
      const password = document.getElementById('signup-password').value;
      const referral = document.getElementById('signup-referral').value;

      try {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        const user = cred.user;

        // Generate unique user ID
        const userId = await generateUserId();

        // Create user doc
        await db.collection('users').doc(user.uid).set({
          email: user.email,
          userid: userId,
          balance: 0,
          referralBalance: 0,
          referralCode: userId + 'REF',
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          referredBy: referral || null
        });

        // Handle referral if provided
        if (referral) {
          const referrerQuery = await db.collection('users').where('referralCode', '==', referral).get();
          if (!referrerQuery.empty) {
            const referrerDoc = referrerQuery.docs[0];
            const referrerId = referrerDoc.id;
            // Give both users reward (e.g., ₹10 each)
            const reward = 10;
            await db.collection('users').doc(referrerId).update({
              referralBalance: firebase.firestore.FieldValue.increment(reward)
            });
            await db.collection('users').doc(user.uid).update({
              balance: firebase.firestore.FieldValue.increment(reward)
            });
            // Create referral record
            await db.collection('referrals').add({
              referrerId,
              newUserId: user.uid,
              reward,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
          }
        }

        window.location.href = 'dashboard.html';
      } catch (error) {
        alert('Signup failed: ' + error.message);
      }
    });
  }
}

async function generateUserId() {
  // Get last user ID from a counter collection or simply use timestamp + random
  // For simplicity, we'll use 'BX' + Math.floor(1000 + Math.random()*9000)
  // But to ensure uniqueness, we can check Firestore.
  let unique = false;
  let id;
  while (!unique) {
    id = 'BX' + Math.floor(1000 + Math.random() * 9000);
    const existing = await db.collection('users').where('userid', '==', id).get();
    if (existing.empty) unique = true;
  }
  return id;
}

// ==================== DASHBOARD ====================
function handleDashboardPage() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  // Load user data
  loadDashboardData();

  // Services dropdown
  loadServices();

  // Order form
  const orderForm = document.getElementById('order-form');
  if (orderForm) {
    orderForm.addEventListener('submit', placeOrder);
  }

  // Transfer referral balance
  const transferBtn = document.getElementById('transfer-referral');
  if (transferBtn) {
    transferBtn.addEventListener('click', transferReferralToBalance);
  }
}

async function loadDashboardData() {
  const user = currentUser;
  const userDoc = await db.collection('users').doc(user.uid).get();
  const userData = userDoc.data();

  document.getElementById('welcome-name').textContent = user.email.split('@')[0];
  document.getElementById('user-id-display').textContent = userData.userid;
  document.getElementById('balance-amount').textContent = '₹' + userData.balance.toFixed(2);
  document.getElementById('referral-balance').textContent = '₹' + userData.referralBalance.toFixed(2);
  document.getElementById('referral-code').textContent = userData.referralCode;

  // Load notifications
  const notifSnapshot = await db.collection('notifications')
    .where('userId', '==', user.uid)
    .orderBy('createdAt', 'desc')
    .limit(5)
    .get();
  const notifList = document.getElementById('notifications-list');
  if (notifList) {
    notifList.innerHTML = '';
    notifSnapshot.forEach(doc => {
      const data = doc.data();
      notifList.innerHTML += `
        <div class="notification">
          <span>${data.message}</span>
          <span class="time">${data.createdAt ? new Date(data.createdAt.toDate()).toLocaleString() : ''}</span>
        </div>
      `;
    });
  }

  // Load order history
  const ordersSnapshot = await db.collection('orders')
    .where('userId', '==', user.uid)
    .orderBy('createdAt', 'desc')
    .limit(10)
    .get();
  const ordersTable = document.getElementById('orders-table-body');
  if (ordersTable) {
    ordersTable.innerHTML = '';
    ordersSnapshot.forEach(doc => {
      const data = doc.data();
      ordersTable.innerHTML += `
        <tr>
          <td>${data.service}</td>
          <td>${data.link}</td>
          <td>${data.quantity}</td>
          <td>₹${data.price}</td>
          <td><span class="status ${data.status}">${data.status}</span></td>
        </tr>
      `;
    });
  }
}

async function loadServices() {
  const serviceSelect = document.getElementById('service-select');
  if (!serviceSelect) return;
  const snapshot = await db.collection('services').get();
  serviceSelect.innerHTML = '<option value="">Select Service</option>';
  snapshot.forEach(doc => {
    const data = doc.data();
    serviceSelect.innerHTML += `<option value="${doc.id}" data-rate="${data.rate}" data-min="${data.min}" data-max="${data.max}" data-buying="${data.buyingPrice}">${data.name} - ₹${data.rate}/unit</option>`;
  });
}

function placeOrder(e) {
  e.preventDefault();
  const serviceId = document.getElementById('service-select').value;
  const link = document.getElementById('order-link').value;
  const quantity = parseInt(document.getElementById('order-quantity').value);
  const coupon = document.getElementById('coupon-code').value; // not implemented, optional

  if (!serviceId || !link || !quantity) {
    alert('Please fill all fields');
    return;
  }

  const serviceOption = document.getElementById('service-select').selectedOptions[0];
  const rate = parseFloat(serviceOption.dataset.rate);
  const min = parseInt(serviceOption.dataset.min);
  const max = parseInt(serviceOption.dataset.max);
  const buyingPrice = parseFloat(serviceOption.dataset.buying);

  if (quantity < min || quantity > max) {
    alert(`Quantity must be between ${min} and ${max}`);
    return;
  }

  const price = rate * quantity;
  const userData = window.userData;
  if (userData.balance < price) {
    if (confirm('Insufficient balance. Go to deposit page?')) {
      window.location.href = 'deposit.html';
    }
    return;
  }

  // Place order
  db.collection('orders').add({
    userId: currentUser.uid,
    service: serviceOption.text.split(' - ')[0],
    link,
    quantity,
    price,
    buyingPrice: buyingPrice * quantity,
    profit: price - (buyingPrice * quantity),
    status: 'pending',
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  }).then(() => {
    // Deduct balance
    db.collection('users').doc(currentUser.uid).update({
      balance: firebase.firestore.FieldValue.increment(-price)
    });
    alert('Order placed successfully!');
    document.getElementById('order-form').reset();
    loadDashboardData(); // refresh
  }).catch(err => alert(err.message));
}

async function transferReferralToBalance() {
  const userData = window.userData;
  if (userData.referralBalance < 10) {
    alert('Minimum ₹10 required to transfer');
    return;
  }
  await db.collection('users').doc(currentUser.uid).update({
    balance: firebase.firestore.FieldValue.increment(userData.referralBalance),
    referralBalance: 0
  });
  alert('Referral balance transferred!');
  loadDashboardData();
}

// ==================== DEPOSIT ====================
function handleDepositPage() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  const amountInput = document.getElementById('deposit-amount');
  const generateBtn = document.getElementById('generate-qr');
  const qrContainer = document.getElementById('qr-container');
  const upiLink = document.getElementById('upi-link');
  const paidBtn = document.getElementById('i-have-paid');

  if (generateBtn) {
    generateBtn.addEventListener('click', () => {
      const amount = parseFloat(amountInput.value);
      if (isNaN(amount) || amount <= 0) {
        alert('Enter valid amount');
        return;
      }

      const upi = `upi://pay?pa=9019123302@fam&pn=Imran&am=${amount}&cu=INR`;
      upiLink.href = upi;
      upiLink.textContent = upi;

      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upi)}`;
      qrContainer.innerHTML = `<img src="${qrUrl}" alt="QR Code">`;
    });
  }

  if (paidBtn) {
    paidBtn.addEventListener('click', async () => {
      const amount = parseFloat(amountInput.value);
      if (isNaN(amount) || amount <= 0) {
        alert('Enter amount first');
        return;
      }

      await db.collection('deposits').add({
        userId: currentUser.uid,
        amount,
        status: 'pending',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      alert('Deposit request submitted! Wait for admin approval.');
      amountInput.value = '';
      qrContainer.innerHTML = '';
    });
  }
}

// ==================== CONTACT ====================
function handleContactPage() {
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const message = document.getElementById('contact-message').value;
      const whatsapp = `https://wa.me/+6282298431688?text=${encodeURIComponent(message)}`;
      window.open(whatsapp, '_blank');
    });
  }
}

// ==================== TERMS ====================
function handleTermsPage() {
  // Static page, no logic needed
}

// ==================== ADMIN ====================
function handleAdminPage() {
  // Check if user is admin (email = admin@boostifyx.com)
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  if (currentUser.email !== 'admin@boostifyx.com') {
    alert('Access denied');
    window.location.href = 'dashboard.html';
    return;
  }

  // Load admin sections
  loadAdminOrders();
  loadAdminDeposits();
  loadAdminServices();
  loadAdminStats();

  // Tab switching
  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      e.preventDefault();
      const target = tab.dataset.target;
      document.querySelectorAll('.admin-section').forEach(s => s.style.display = 'none');
      document.getElementById(target).style.display = 'block';
      document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });

  // Add service form
  const addServiceForm = document.getElementById('add-service-form');
  if (addServiceForm) {
    addServiceForm.addEventListener('submit', addService);
  }
}

async function loadAdminOrders() {
  const snapshot = await db.collection('orders').where('status', '==', 'pending').get();
  const tbody = document.getElementById('orders-admin-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  snapshot.forEach(doc => {
    const data = doc.data();
    tbody.innerHTML += `
      <tr>
        <td>${data.service}</td>
        <td>${data.link}</td>
        <td>${data.quantity}</td>
        <td>₹${data.price}</td>
        <td><button class="btn complete-order" data-id="${doc.id}">Complete</button></td>
      </tr>
    `;
  });

  document.querySelectorAll('.complete-order').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const orderId = e.target.dataset.id;
      await db.collection('orders').doc(orderId).update({ status: 'completed' });
      // Send notification to user
      const order = await db.collection('orders').doc(orderId).get();
      const data = order.data();
      await db.collection('notifications').add({
        userId: data.userId,
        message: `Your order for ${data.service} is completed.`,
        status: 'unread',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      loadAdminOrders();
    });
  });
}

async function loadAdminDeposits() {
  const snapshot = await db.collection('deposits').where('status', '==', 'pending').get();
  const tbody = document.getElementById('deposits-admin-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  snapshot.forEach(doc => {
    const data = doc.data();
    tbody.innerHTML += `
      <tr>
        <td>${data.userId}</td>
        <td>₹${data.amount}</td>
        <td><button class="btn approve-deposit" data-id="${doc.id}" data-user="${data.userId}" data-amount="${data.amount}">Approve</button></td>
      </tr>
    `;
  });

  document.querySelectorAll('.approve-deposit').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const depositId = e.target.dataset.id;
      const userId = e.target.dataset.user;
      const amount = parseFloat(e.target.dataset.amount);

      await db.collection('deposits').doc(depositId).update({ status: 'approved' });
      await db.collection('users').doc(userId).update({
        balance: firebase.firestore.FieldValue.increment(amount)
      });
      await db.collection('notifications').add({
        userId,
        message: `Your deposit of ₹${amount} has been approved.`,
        status: 'unread',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      loadAdminDeposits();
    });
  });
}

async function loadAdminServices() {
  const snapshot = await db.collection('services').get();
  const tbody = document.getElementById('services-admin-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  snapshot.forEach(doc => {
    const data = doc.data();
    tbody.innerHTML += `
      <tr>
        <td>${data.name}</td>
        <t