require('dotenv').config();

const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcrypt');
const {
  initDb,
  saveSubmission,
  getAll,
  getById,
  getAdminByUsername,
  getAdminById,
  getAllAdmins,
  countAdmins,
  createAdmin,
  updateAdmin,
  deleteAdmin,
} = require('./db');
const {
  getSessionSecret,
  requireAdmin,
  isAdminAuthenticated,
  attemptLogin,
  logout,
  validateUsername,
  validatePassword,
} = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${unique}${ext}`);
  },
});

const allowedMime = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (allowedMime.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, JPG, and PNG files are allowed.'));
    }
  },
});

const uploadFields = upload.fields([
  { name: 'cet_result', maxCount: 1 },
  { name: 'shs_certificate', maxCount: 1 },
  { name: 'shs_report_card', maxCount: 1 },
]);

app.set('trust proxy', 1);

app.use(express.json());
app.use(
  session({
    secret: getSessionSecret(),
    resave: false,
    saveUninitialized: false,
    name: 'sr.sid',
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 8 * 60 * 60 * 1000,
    },
  })
);

// --- Admin auth routes (public) ---
app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }
  const result = await attemptLogin(req, username, password);
  if (!result.ok) return res.status(result.status).json({ error: result.error });
  res.json({ success: true });
});

app.post('/api/admin/logout', requireAdmin, async (req, res) => {
  try {
    await logout(req);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Logout failed.' });
  }
});

app.get('/api/admin/session', (req, res) => {
  res.json({
    authenticated: isAdminAuthenticated(req),
    username: req.session?.adminUser || null,
    adminId: req.session?.adminId || null,
  });
});

app.get('/api/admin/accounts', requireAdmin, async (_req, res) => {
  try {
    const accounts = await getAllAdmins();
    res.json(accounts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch admin accounts.' });
  }
});

app.post('/api/admin/accounts', requireAdmin, async (req, res) => {
  try {
    const username = req.body?.username?.trim();
    const password = req.body?.password;

    const usernameError = validateUsername(username);
    if (usernameError) return res.status(400).json({ error: usernameError });

    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ error: passwordError });

    const existing = await getAdminByUsername(username);
    if (existing) {
      return res.status(409).json({ error: 'Username is already taken.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const id = await createAdmin(username, passwordHash);
    const account = await getAdminById(id);
    res.status(201).json(account);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create admin account.' });
  }
});

app.put('/api/admin/accounts/:id', requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid account ID.' });
    }

    const account = await getAdminById(id);
    if (!account) {
      return res.status(404).json({ error: 'Admin account not found.' });
    }

    const isSelf = req.session.adminId === id;
    const updates = {};
    const newUsername = req.body?.username?.trim();
    const newPassword = req.body?.password;
    const currentPassword = req.body?.currentPassword;

    if (newUsername !== undefined && newUsername !== account.username) {
      const usernameError = validateUsername(newUsername);
      if (usernameError) return res.status(400).json({ error: usernameError });

      const taken = await getAdminByUsername(newUsername);
      if (taken && taken.id !== id) {
        return res.status(409).json({ error: 'Username is already taken.' });
      }
      updates.username = newUsername;
    }

    if (newPassword) {
      const passwordError = validatePassword(newPassword);
      if (passwordError) return res.status(400).json({ error: passwordError });

      if (isSelf) {
        if (!currentPassword) {
          return res.status(400).json({ error: 'Current password is required to set a new password.' });
        }
        const self = await getAdminByUsername(account.username);
        const currentMatch = await bcrypt.compare(currentPassword, self.password_hash);
        if (!currentMatch) {
          return res.status(401).json({ error: 'Current password is incorrect.' });
        }
      }

      updates.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    if (!updates.username && !updates.passwordHash) {
      return res.status(400).json({ error: 'No changes provided.' });
    }

    await updateAdmin(id, updates);
    const updated = await getAdminById(id);

    if (isSelf && updates.username) {
      req.session.adminUser = updated.username;
    }

    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update admin account.' });
  }
});

app.delete('/api/admin/accounts/:id', requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) {
      return res.status(400).json({ error: 'Invalid account ID.' });
    }

    if (req.session.adminId === id) {
      return res.status(400).json({ error: 'You cannot delete your own account while logged in.' });
    }

    const total = await countAdmins();
    if (total <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last admin account.' });
    }

    const account = await getAdminById(id);
    if (!account) {
      return res.status(404).json({ error: 'Admin account not found.' });
    }

    await deleteAdmin(id);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete admin account.' });
  }
});

app.get('/admin/login', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin-login.html'));
});

app.get('/admin', requireAdmin, (_req, res) => {
  res.sendFile(path.join(__dirname, 'private', 'admin.html'));
});

// --- Protected admin API & uploads ---
app.get('/api/submissions', requireAdmin, async (_req, res) => {
  try {
    const rows = await getAll();
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch submissions.' });
  }
});

app.get('/api/submissions/:id', requireAdmin, async (req, res) => {
  try {
    const row = await getById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Submission not found.' });
    res.json(row);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch submission.' });
  }
});

app.get('/uploads/:filename', requireAdmin, (req, res) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.join(uploadsDir, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File not found.' });
  }
  res.sendFile(filePath);
});

// --- Public registration ---
app.post('/api/register', (req, res) => {
  uploadFields(req, res, async (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: err.message });
    }
    if (err) {
      return res.status(400).json({ error: err.message });
    }

    try {
      const body = req.body;
      const files = req.files || {};

      const requiredFiles = ['cet_result', 'shs_certificate', 'shs_report_card'];
      for (const field of requiredFiles) {
        if (!files[field] || !files[field][0]) {
          return res.status(400).json({ error: `Missing required file: ${field.replace(/_/g, ' ')}` });
        }
      }

      const gpa = parseFloat(body.gpa);
      if (Number.isNaN(gpa) || gpa < 88) {
        return res.status(400).json({ error: 'GPA must be at least 88.' });
      }

      const essay = (body.academic_goals_essay || '').trim();
      const wordCount = essay.split(/\s+/).filter(Boolean).length;
      if (wordCount < 20 || wordCount > 100) {
        return res.status(400).json({ error: 'Academic goals essay must be 20–100 words.' });
      }

      const skills = [
        'critical_thinking',
        'written_communication',
        'mathematical_reasoning',
        'time_management',
        'research_skills',
      ];
      for (const skill of skills) {
        if (!body[skill]) {
          return res.status(400).json({ error: `Missing skill rating: ${skill.replace(/_/g, ' ')}` });
        }
      }

      let extracurricular = [];
      if (body.extracurricular) {
        extracurricular = Array.isArray(body.extracurricular)
          ? body.extracurricular
          : [body.extracurricular];
      }

      const id = await saveSubmission({
        full_name: body.full_name?.trim(),
        date_of_birth: body.date_of_birth,
        gender: body.gender,
        civil_status: body.civil_status,
        residential_address: body.residential_address?.trim(),
        phone: body.phone?.trim(),
        email: body.email?.trim(),
        citizenship_status: body.citizenship_status,
        academic_status: body.academic_status,
        gpa,
        extracurricular: JSON.stringify(extracurricular),
        academic_goals_essay: essay,
        critical_thinking: body.critical_thinking,
        written_communication: body.written_communication,
        mathematical_reasoning: body.mathematical_reasoning,
        time_management: body.time_management,
        research_skills: body.research_skills,
        cet_result_path: files.cet_result[0].filename,
        shs_certificate_path: files.shs_certificate[0].filename,
        shs_report_card_path: files.shs_report_card[0].filename,
        form_clarity_rating: body.form_clarity_rating
          ? parseInt(body.form_clarity_rating, 10)
          : null,
      });

      res.status(201).json({
        success: true,
        message: 'Registration submitted successfully!',
        id,
      });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Failed to save registration.' });
    }
  });
});

app.use(express.static(path.join(__dirname, 'public')));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error.' });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Student Registration app running at http://localhost:${PORT}`);
      if (process.env.ADMIN_PASSWORD === undefined) {
        console.warn('[security] Default admin seeded as admin/changeme. Set ADMIN_PASSWORD in .env before first run in production.');
      }
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MySQL:', err.message);
    process.exit(1);
  });
