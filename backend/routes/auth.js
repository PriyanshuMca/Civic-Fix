const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_ROLES = ['citizen', 'authority', 'staff', 'admin'];

function signUserToken(user) {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
      department: user.department || '',
      ward: user.ward || ''
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, department, ward, inviteCode } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email already registered' });
    }

    const requestedRole = String(role || 'citizen').toLowerCase().trim();
    let safeRole = 'citizen';

    if (requestedRole === 'authority' || requestedRole === 'staff') {
      if (process.env.AUTHORITY_INVITE_CODE && inviteCode !== process.env.AUTHORITY_INVITE_CODE) {
        return res.status(403).json({ message: 'Invalid authority invite code' });
      }
      safeRole = 'authority';
    } else if (requestedRole === 'admin') {
      return res.status(403).json({ message: 'Admin accounts cannot be self-registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: safeRole,
      department: safeRole === 'authority' ? String(department || '').trim() : '',
      ward: safeRole === 'citizen' ? String(ward || '').trim() : ''
    });

    const token = signUserToken(user);

    return res.status(201).json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        ward: user.ward
      }
    });
  } catch (err) {
    return res.status(500).json({ message: 'Registration failed', error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signUserToken(user);

    return res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        ward: user.ward
      }
    });
  } catch (err) {
    return res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

router.get('/users', verifyToken, authorizeRoles('admin'), async (req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  return res.json(users);
});

router.patch('/users/:id/role', verifyToken, authorizeRoles('admin'), async (req, res) => {
  const { role, department, ward } = req.body;
  const updates = {};

  if (role !== undefined) {
    const normalizedRole = String(role).toLowerCase().trim();
    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    updates.role = normalizedRole;
  }

  if (department !== undefined) {
    updates.department = String(department).trim();
  }

  if (ward !== undefined) {
    updates.ward = String(ward).trim();
  }

  const user = await User.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true
  }).select('-password');

  if (!user) return res.status(404).json({ message: 'User not found' });
  return res.json(user);
});

module.exports = router;