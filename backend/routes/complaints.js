const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { GoogleGenAI } = require('@google/genai');
const Complaint = require('../models/Complaint');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) return cb(null, true);
    return cb(new Error('Only image files are allowed'));
  }
});

async function analyzeWithAI({ title, description, location, filePath, mimeType }) {
  if (!process.env.GEMINI_API_KEY) {
    return {
      summary: description.slice(0, 120),
      suggestedCategory: 'General',
      suggestedDepartment: 'General',
      suggestedPriority: 'Medium'
    };
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const parts = [
    `Analyze this civic complaint and return ONLY strict JSON with keys summary, suggestedCategory, suggestedDepartment (Roads|Water|Electricity|Sanitation|General), suggestedPriority (Low|Medium|High). Title: ${title}. Location: ${location}. Description: ${description}`
  ];

  if (filePath && fs.existsSync(filePath)) {
    const base64Data = fs.readFileSync(filePath).toString('base64');
    parts.push({ inlineData: { data: base64Data, mimeType: mimeType || 'image/jpeg' } });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: parts
  });

  const raw = (response.text || '').replace(/```json|```/g, '').trim();
  try {
    return JSON.parse(raw);
  } catch {
    return {
      summary: raw.slice(0, 140),
      suggestedCategory: 'General',
      suggestedDepartment: 'General',
      suggestedPriority: 'Medium'
    };
  }
}

router.post('/analyze', verifyToken, upload.single('image'), async (req, res) => {
  try {
    const { title = '', description = '', location = '' } = req.body;
    const analysis = await analyzeWithAI({
      title,
      description,
      location,
      filePath: req.file?.path,
      mimeType: req.file?.mimetype
    });
    return res.json(analysis);
  } catch (err) {
    return res.status(500).json({ message: 'AI analysis failed', error: err.message });
  }
});

router.post('/', verifyToken, upload.single('image'), async (req, res) => {
  try {
    const { title, description, category, priority, location } = req.body;
    if (!title || !description) {
      return res.status(400).json({ message: 'Title and description are required' });
    }

    const aiAnalysis = await analyzeWithAI({
      title,
      description,
      location: location || '',
      filePath: req.file?.path,
      mimeType: req.file?.mimetype
    });

    const trackingId = `CF-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
    const complaint = await Complaint.create({
      trackingId,
      title,
      description,
      category: category || aiAnalysis.suggestedCategory || 'General',
      priority: priority || aiAnalysis.suggestedPriority || 'Medium',
      department: aiAnalysis.suggestedDepartment || 'Unassigned',
      location: location || '',
      imageUrl: req.file ? `/uploads/${req.file.filename}` : '',
      aiAnalysis,
      createdBy: req.user.id
    });

    return res.status(201).json(complaint);
  } catch (err) {
    return res.status(500).json({ message: 'Failed to create complaint', error: err.message });
  }
});

router.get('/', verifyToken, async (req, res) => {
  const filter = ['admin', 'staff'].includes(req.user.role) ? {} : { createdBy: req.user.id };
  const complaints = await Complaint.find(filter)
    .populate('createdBy', 'name email role')
    .populate('assignedTo', 'name email department')
    .sort({ createdAt: -1 });
  return res.json(complaints);
});

router.get('/track/:trackingId', async (req, res) => {
  const complaint = await Complaint.findOne({ trackingId: req.params.trackingId.toUpperCase() })
    .select('-createdBy -assignedTo');
  if (!complaint) return res.status(404).json({ message: 'Tracking ID not found' });
  return res.json(complaint);
});

router.patch('/:id', verifyToken, authorizeRoles('admin', 'staff'), async (req, res) => {
  const { status, department, assignedTo, priority } = req.body;
  const complaint = await Complaint.findByIdAndUpdate(
    req.params.id,
    {
      ...(status ? { status } : {}),
      ...(department ? { department } : {}),
      ...(assignedTo !== undefined ? { assignedTo } : {}),
      ...(priority ? { priority } : {})
    },
    { new: true }
  );
  if (!complaint) return res.status(404).json({ message: 'Complaint not found' });
  return res.json(complaint);
});

module.exports = router;