const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3001;
const JWT_SECRET = 'healthcare-nfc-secret-key-change-in-production';
const JWT_REFRESH_SECRET = 'healthcare-nfc-refresh-secret-change-in-production';

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// In-memory storage (replace with database in production)
const users = [];
const refreshTokens = [];
const screeningRequests = [];
const diagnosticReports = [];
const emergencyAccessRequests = [];
const auditLogs = [];
const captchaChallenges = [];

// Mock data for diagnostic reports
const mockDiagnosticReports = [
  {
    id: 'diag_1',
    patientId: 'pat_1',
    fileId: 'file_1',
    bodyPartId: 'heart',
    bodySystem: 'cardiovascular',
    title: 'Echocardiogram Report',
    findings: 'Normal left ventricular size and function. EF 60%. No wall motion abnormalities. Mild mitral valve regurgitation.',
    impression: 'Normal echocardiogram with trace mitral regurgitation',
    recommendations: ['Annual follow-up', 'Monitor blood pressure'],
    severity: 'normal',
    status: 'final',
    diagnosedAt: '2024-01-15T10:30:00Z',
    diagnosedBy: 'doc_1',
    verifiedBy: 'doc_1',
    verifiedAt: '2024-01-15T11:00:00Z',
    images: [
      { id: 'img_1', url: '/mock-files/echo_heart.jpg', thumbnailUrl: '/mock-files/echo_heart_thumb.jpg', type: 'ultrasound', bodyPart: 'Heart', view: 'Apical 4-chamber' },
      { id: 'img_2', url: '/mock-files/echo_heart2.jpg', thumbnailUrl: '/mock-files/echo_heart2_thumb.jpg', type: 'ultrasound', bodyPart: 'Heart', view: 'Parasternal long axis' }
    ],
    measurements: [
      { name: 'LVEF', value: 60, unit: '%', referenceRange: { min: 55, max: 70 }, status: 'normal' },
      { name: 'LVEDD', value: 4.8, unit: 'cm', referenceRange: { min: 3.9, max: 5.3 }, status: 'normal' }
    ],
    tags: ['cardiology', 'echocardiogram', 'heart'],
    aiAnalysis: {
      modelVersion: 'CardioAI-v2.1',
      analyzedAt: '2024-01-15T10:35:00Z',
      findings: [
        { condition: 'Normal cardiac function', probability: 0.95, severity: 'low', description: 'All parameters within normal limits', recommendedAction: 'Routine follow-up' }
      ],
      confidence: 0.95,
      flaggedForReview: false
    }
  },
  {
    id: 'diag_2',
    patientId: 'pat_1',
    fileId: 'file_2',
    bodyPartId: 'chest',
    bodySystem: 'respiratory',
    title: 'Chest CT Scan',
    findings: 'Small 4mm pulmonary nodule in right upper lobe. No mediastinal lymphadenopathy. Clear lung fields otherwise.',
    impression: 'Small indeterminate pulmonary nodule - recommend follow-up CT in 6 months',
    recommendations: ['Follow-up CT in 6 months', 'Smoking cessation counseling'],
    severity: 'mild',
    status: 'final',
    diagnosedAt: '2024-01-10T14:22:00Z',
    diagnosedBy: 'doc_2',
    verifiedBy: 'doc_2',
    verifiedAt: '2024-01-10T15:00:00Z',
    images: [
      { id: 'img_3', url: '/mock-files/ct_chest.jpg', thumbnailUrl: '/mock-files/ct_chest_thumb.jpg', type: 'ct', bodyPart: 'Chest', view: 'Axial' },
      { id: 'img_4', url: '/mock-files/ct_chest2.jpg', thumbnailUrl: '/mock-files/ct_chest2_thumb.jpg', type: 'ct', bodyPart: 'Chest', view: 'Coronal' }
    ],
    measurements: [
      { name: 'Nodule size', value: 4, unit: 'mm', referenceRange: { min: 0, max: 5 }, status: 'normal' }
    ],
    tags: ['radiology', 'chest', 'pulmonology'],
    aiAnalysis: {
      modelVersion: 'RadAI-v3.0',
      analyzedAt: '2024-01-10T14:25:00Z',
      findings: [
        { condition: 'Benign pulmonary nodule', probability: 0.82, severity: 'low', description: 'Low probability of malignancy based on size and characteristics', recommendedAction: 'Surveillance CT in 6 months' }
      ],
      confidence: 0.82,
      flaggedForReview: false
    }
  },
  {
    id: 'diag_3',
    patientId: 'pat_1',
    fileId: 'file_3',
    bodyPartId: 'brain',
    bodySystem: 'neurological',
    title: 'Brain MRI - Routine',
    findings: 'Normal brain parenchyma. No acute infarct, hemorrhage, or mass lesion. Ventricles normal in size and configuration.',
    impression: 'Normal brain MRI',
    recommendations: ['No further imaging needed'],
    severity: 'normal',
    status: 'final',
    diagnosedAt: '2024-01-05T09:15:00Z',
    diagnosedBy: 'doc_3',
    images: [
      { id: 'img_5', url: '/mock-files/mri_brain.jpg', thumbnailUrl: '/mock-files/mri_brain_thumb.jpg', type: 'mri', bodyPart: 'Brain', view: 'Axial T2' },
      { id: 'img_6', url: '/mock-files/mri_brain2.jpg', thumbnailUrl: '/mock-files/mri_brain2_thumb.jpg', type: 'mri', bodyPart: 'Brain', view: 'Sagittal T1' }
    ],
    tags: ['neurology', 'mri', 'brain'],
    aiAnalysis: {
      modelVersion: 'NeuroAI-v1.5',
      analyzedAt: '2024-01-05T09:20:00Z',
      findings: [
        { condition: 'Normal neuroanatomy', probability: 0.98, severity: 'low', description: 'No abnormal findings detected', recommendedAction: 'None' }
      ],
      confidence: 0.98,
      flaggedForReview: false
    }
  }
];

const mockBodyParts = [
  { id: 'heart', name: 'Heart', category: 'cardiovascular', icon: 'heart', description: 'Cardiac system including chambers, valves, vessels' },
  { id: 'brain', name: 'Brain', category: 'neurological', icon: 'brain', description: 'Central nervous system - brain and brainstem' },
  { id: 'spine', name: 'Spine', category: 'musculoskeletal', icon: 'columns', description: 'Vertebral column and spinal cord' },
  { id: 'chest', name: 'Chest/Lungs', category: 'respiratory', icon: 'lungs', description: 'Thoracic cavity, lungs, pleura' },
  { id: 'abdomen', name: 'Abdomen', category: 'digestive', icon: 'circle', description: 'Abdominal organs - liver, kidneys, GI tract' },
  { id: 'liver', name: 'Liver', category: 'digestive', icon: 'circle', description: 'Hepatic system' },
  { id: 'kidney', name: 'Kidneys', category: 'renal', icon: 'circle', description: 'Renal system' },
  { id: 'thyroid', name: 'Thyroid', category: 'endocrine', icon: 'circle', description: 'Endocrine gland' },
  { id: 'joints', name: 'Joints', category: 'musculoskeletal', icon: 'git-branch', description: 'Major joints - knee, shoulder, hip' },
  { id: 'skin', name: 'Skin', category: 'integumentary', icon: 'circle', description: 'Dermatological system' }
];

const mockEmergencyReasons = [
  { value: 'cardiac_arrest', label: 'Cardiac Arrest', icon: 'heart' },
  { value: 'stroke', label: 'Stroke / TIA', icon: 'brain' },
  { value: 'trauma', label: 'Major Trauma', icon: 'alert-triangle' },
  { value: 'sepsis', label: 'Sepsis / Septic Shock', icon: 'biohazard' },
  { value: 'respiratory_failure', label: 'Respiratory Failure', icon: 'lungs' },
  { value: 'anaphylaxis', label: 'Anaphylaxis', icon: 'alert-circle' },
  { value: 'poisoning', label: 'Poisoning / Overdose', icon: 'skull' },
  { value: 'unconscious_unknown', label: 'Unconscious - Unknown Cause', icon: 'help-circle' },
  { value: 'other_life_threatening', label: 'Other Life-Threatening Emergency', icon: 'alert-triangle' }
];

// Generate tokens
const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '15m' }
  );
};

const generateRefreshToken = (user) => {
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  );
  refreshTokens.push(token);
  return token;
};

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ success: false, error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ success: false, error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

// ==================== AUTH ROUTES ====================

// Register
app.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone, role } = req.body;

    // Validation
    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters' });
    }

    if (!['patient', 'doctor'].includes(role)) {
      return res.status(400).json({ success: false, error: 'Invalid role' });
    }

    // Check if user exists
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = {
      id: `usr_${Date.now()}`,
      name,
      email,
      password: hashedPassword,
      phone: phone || null,
      role,
      nfcCardId: role === 'patient' ? `NFC-${Math.random().toString(36).substr(2, 8).toUpperCase()}` : null,
      avatar: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    users.push(user);

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Return user without password
    const { password: _, ...userWithoutPassword } = user;

    res.status(201).json({
      success: true,
      data: {
        user: userWithoutPassword,
        token: accessToken,
        refreshToken
      },
      message: 'Account created successfully'
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

// Login
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password required' });
    }

    const user = users.find(u => u.email === email);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      data: {
        user: userWithoutPassword,
        token: accessToken,
        refreshToken
      },
      message: 'Login successful'
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

// Refresh token
app.post('/auth/refresh', (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({ success: false, error: 'Refresh token required' });
  }

  if (!refreshTokens.includes(refreshToken)) {
    return res.status(403).json({ success: false, error: 'Invalid refresh token' });
  }

  jwt.verify(refreshToken, JWT_REFRESH_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ success: false, error: 'Invalid refresh token' });
    }

    // Remove old refresh token
    const index = refreshTokens.indexOf(refreshToken);
    if (index > -1) refreshTokens.splice(index, 1);

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    res.json({
      success: true,
      data: {
        token: newAccessToken,
        refreshToken: newRefreshToken
      }
    });
  });
});

// Logout
app.post('/auth/logout', (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    const index = refreshTokens.indexOf(refreshToken);
    if (index > -1) refreshTokens.splice(index, 1);
  }
  res.json({ success: true, message: 'Logged out successfully' });
});

// Get current user
app.get('/auth/me', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }
  const { password: _, ...userWithoutPassword } = user;
  res.json({ success: true, data: userWithoutPassword });
});

// ==================== PATIENT ROUTES ====================

// Get patient files
app.get('/patient/files', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  // Mock files
  const mockFiles = [
    {
      id: 'file_1',
      patientId: req.user.id,
      name: 'Blood Test Results - Jan 2024',
      originalName: 'blood_test_jan2024.pdf',
      type: 'pdf',
      category: 'lab_results',
      size: 2400000,
      mimeType: 'application/pdf',
      url: '/mock-files/blood_test.pdf',
      thumbnailUrl: null,
      uploadedAt: '2024-01-15T10:30:00Z',
      uploadedBy: req.user.id,
      description: 'Annual blood work results',
      tags: ['annual', 'blood-work'],
      isEncrypted: true,
      status: 'uploaded'
    },
    {
      id: 'file_2',
      patientId: req.user.id,
      name: 'Chest X-Ray Report',
      originalName: 'chest_xray.jpg',
      type: 'image',
      category: 'imaging',
      size: 15200000,
      mimeType: 'image/jpeg',
      url: '/mock-files/chest_xray.jpg',
      thumbnailUrl: '/mock-files/chest_xray_thumb.jpg',
      uploadedAt: '2024-01-10T14:22:00Z',
      uploadedBy: req.user.id,
      description: 'Chest X-ray for routine checkup',
      tags: ['x-ray', 'chest'],
      isEncrypted: true,
      status: 'uploaded'
    }
  ];

  res.json({
    success: true,
    data: {
      data: mockFiles,
      total: mockFiles.length,
      page: 1,
      limit: 10,
      totalPages: 1
    }
  });
});

// Upload file
app.post('/patient/files', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  // In real app, handle multipart/form-data with multer
  const mockFile = {
    id: `file_${Date.now()}`,
    patientId: req.user.id,
    name: req.body.name || 'Uploaded File',
    originalName: req.body.name || 'uploaded_file',
    type: 'pdf',
    category: req.body.category || 'other',
    size: Math.floor(Math.random() * 5000000) + 100000,
    mimeType: 'application/pdf',
    url: '/mock-files/uploaded_file.pdf',
    thumbnailUrl: null,
    uploadedAt: new Date().toISOString(),
    uploadedBy: req.user.id,
    description: req.body.description || '',
    tags: [],
    isEncrypted: true,
    status: 'uploaded'
  };

  res.status(201).json({
    success: true,
    data: mockFile,
    message: 'File uploaded successfully'
  });
});

// Delete file
app.delete('/patient/files/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }
  res.json({ success: true, message: 'File deleted successfully' });
});

// Get patient access requests
app.get('/patient/access-requests', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  const mockRequests = [
    {
      id: 'req_1',
      patientId: req.user.id,
      doctorId: 'doc_1',
      doctorName: 'Dr. Sarah Johnson',
      doctorSpecialization: 'Cardiology',
      hospital: 'City General Hospital',
      requestedFiles: ['all'],
      status: 'pending',
      requestedAt: '2024-01-16T08:30:00Z',
      expiresAt: '2024-01-23T08:30:00Z'
    },
    {
      id: 'req_2',
      patientId: req.user.id,
      doctorId: 'doc_2',
      doctorName: 'Dr. Michael Chen',
      doctorSpecialization: 'Neurology',
      hospital: 'Metro Medical Center',
      requestedFiles: ['file_1'],
      status: 'otp_sent',
      requestedAt: '2024-01-15T11:15:00Z',
      expiresAt: '2024-01-22T11:15:00Z',
      otpExpiresAt: '2024-01-15T11:25:00Z'
    }
  ];

  res.json({
    success: true,
    data: mockRequests
  });
});

// Send OTP for access request
app.post('/patient/access-requests/:id/otp', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  // Generate mock OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  res.json({
    success: true,
    data: {
      otpCode: otp, // In real app, this would be sent via SMS/email
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString()
    },
    message: 'OTP sent to your registered phone/email'
  });
});

// Verify OTP
app.post('/patient/access-requests/:id/verify-otp', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  const { code } = req.body;
  // In real app, verify against stored OTP

  res.json({
    success: true,
    data: {
      approvedFiles: ['all'],
      status: 'approved'
    },
    message: 'OTP verified successfully'
  });
});

// Respond to access request (approve/reject)
app.post('/patient/access-requests/:id/respond', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  const { action, approvedFiles, rejectionReason } = req.body;

  res.json({
    success: true,
    data: {
      status: action === 'approve' ? 'approved' : 'rejected',
      approvedFiles: action === 'approve' ? (approvedFiles || ['all']) : undefined,
      rejectionReason: action === 'reject' ? rejectionReason : undefined
    },
    message: `Access request ${action}d successfully`
  });
});

// Get NFC card
app.get('/patient/nfc-card', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  const user = users.find(u => u.id === req.user.id);
  res.json({
    success: true,
    data: {
      nfcCardId: user?.nfcCardId || `NFC-${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
      qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=NFC-${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
      isActive: true,
      lastUsed: null,
      createdAt: user?.createdAt
    }
  });
});

// Regenerate NFC card
app.post('/patient/nfc-card/regenerate', authenticateToken, (req, res) => {
  if (req.user.role !== 'patient') {
    return res.status(403).json({ success: false, error: 'Patient access required' });
  }

  const newCardId = `NFC-${Math.random().toString(36).substr(2, 8).toUpperCase()}`;
  const userIndex = users.findIndex(u => u.id === req.user.id);
  if (userIndex > -1) {
    users[userIndex].nfcCardId = newCardId;
  }

  res.json({
    success: true,
    data: {
      nfcCardId: newCardId,
      qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${newCardId}`
    },
    message: 'NFC card regenerated successfully'
  });
});

// ==================== DOCTOR ROUTES ====================

// Scan NFC card
app.post('/doctor/scan', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const { nfcCardId, location, requestedFiles } = req.body;

  // Find patient by NFC card
  const patient = users.find(u => u.nfcCardId === nfcCardId && u.role === 'patient');

  if (!patient) {
    return res.status(404).json({ success: false, error: 'Patient not found for this NFC card' });
  }

  // Create access request
  const accessRequest = {
    id: `req_${Date.now()}`,
    patientId: patient.id,
    doctorId: req.user.id,
    doctorName: req.user.name,
    doctorSpecialization: 'General Medicine', // From doctor profile
    hospital: 'Hospital', // From doctor profile
    requestedFiles: requestedFiles || ['all'],
    status: 'pending',
    requestedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  };

  // Create NFC scan event
  const scanEvent = {
    id: `scan_${Date.now()}`,
    nfcCardId,
    scannedBy: req.user.id,
    scannedAt: new Date().toISOString(),
    location: location || 'Not specified',
    deviceInfo: req.headers['user-agent'],
    accessRequestId: accessRequest.id
  };

  res.json({
    success: true,
    data: {
      accessRequest,
      scanEvent,
      patient: {
        id: patient.id,
        name: patient.name,
        nfcCardId: patient.nfcCardId
      }
    },
    message: 'NFC card scanned successfully. Access request created.'
  });
});

// Get doctor access requests
app.get('/doctor/access-requests', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const mockRequests = [
    {
      id: 'req_1',
      patientId: 'pat_1',
      doctorId: req.user.id,
      doctorName: req.user.name,
      doctorSpecialization: 'Cardiology',
      hospital: 'City General Hospital',
      requestedFiles: ['all'],
      status: 'approved',
      requestedAt: '2024-01-16T08:30:00Z',
      respondedAt: '2024-01-16T09:00:00Z',
      expiresAt: '2024-01-23T08:30:00Z',
      approvedFiles: ['all']
    },
    {
      id: 'req_2',
      patientId: 'pat_2',
      doctorId: req.user.id,
      doctorName: req.user.name,
      doctorSpecialization: 'Cardiology',
      hospital: 'City General Hospital',
      requestedFiles: ['file_1'],
      status: 'pending',
      requestedAt: '2024-01-17T10:00:00Z',
      expiresAt: '2024-01-24T10:00:00Z'
    }
  ];

  res.json({
    success: true,
    data: mockRequests
  });
});

// Get approved files for access request
app.get('/doctor/access-requests/:id/files', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const mockFiles = [
    {
      id: 'file_1',
      name: 'Blood Test Results - Jan 2024',
      category: 'lab_results',
      size: 2400000,
      uploadedAt: '2024-01-15T10:30:00Z'
    },
    {
      id: 'file_2',
      name: 'Chest X-Ray Report',
      category: 'imaging',
      size: 15200000,
      uploadedAt: '2024-01-10T14:22:00Z'
    }
  ];

  res.json({
    success: true,
    data: mockFiles
  });
});

// Revoke access
app.post('/doctor/access-requests/:id/revoke', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  res.json({
    success: true,
    data: { status: 'revoked' },
    message: 'Access revoked successfully'
  });
});

// Get scan history
app.get('/doctor/scan-history', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const mockScans = [
    {
      id: 'scan_1',
      nfcCardId: 'NFC-ABC12345',
      scannedBy: req.user.id,
      scannedAt: '2024-01-16T08:30:00Z',
      location: 'Emergency Room',
      deviceInfo: 'NFC Reader v2.1',
      accessRequestId: 'req_1'
    },
    {
      id: 'scan_2',
      nfcCardId: 'NFC-DEF67890',
      scannedBy: req.user.id,
      scannedAt: '2024-01-15T14:22:00Z',
      location: 'Ward 3',
      deviceInfo: 'NFC Reader v2.1',
      accessRequestId: 'req_2'
    }
  ];

  res.json({
    success: true,
    data: mockScans
  });
});

// ==================== DIAGNOSTIC ROUTES ====================

// Get body parts
app.get('/doctor/diagnostic/body-parts', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }
  res.json({ success: true, data: mockBodyParts });
});

// Get diagnostic reports for a patient (filtered by body system/part)
app.get('/doctor/diagnostic/reports', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const { patientId, bodySystem, bodyPartId, status } = req.query;

  let reports = mockDiagnosticReports.filter(r => {
    if (patientId && r.patientId !== patientId) return false;
    if (bodySystem && r.bodySystem !== bodySystem) return false;
    if (bodyPartId && r.bodyPartId !== bodyPartId) return false;
    if (status && r.status !== status) return false;
    return true;
  });

  res.json({
    success: true,
    data: {
      data: reports,
      total: reports.length,
      page: 1,
      limit: 20,
      totalPages: 1
    }
  });
});

// Get single diagnostic report with full details
app.get('/doctor/diagnostic/reports/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const report = mockDiagnosticReports.find(r => r.id === req.params.id);
  if (!report) {
    return res.status(404).json({ success: false, error: 'Report not found' });
  }

  res.json({ success: true, data: report });
});

// Create diagnostic report
app.post('/doctor/diagnostic/reports', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const newReport = {
    id: `diag_${Date.now()}`,
    ...req.body,
    diagnosedBy: req.user.id,
    diagnosedAt: new Date().toISOString(),
    status: 'preliminary'
  };

  mockDiagnosticReports.push(newReport);

  // Audit log
  auditLogs.push({
    id: `audit_${Date.now()}`,
    userId: req.user.id,
    userRole: 'doctor',
    action: 'CREATE_DIAGNOSTIC_REPORT',
    resource: 'diagnostic_report',
    resourceId: newReport.id,
    details: { patientId: newReport.patientId, bodySystem: newReport.bodySystem },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    severity: 'info',
    createdAt: new Date().toISOString()
  });

  res.status(201).json({ success: true, data: newReport, message: 'Diagnostic report created' });
});

// Update diagnostic report
app.put('/doctor/diagnostic/reports/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const index = mockDiagnosticReports.findIndex(r => r.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'Report not found' });
  }

  mockDiagnosticReports[index] = { ...mockDiagnosticReports[index], ...req.body, updatedAt: new Date().toISOString() };

  res.json({ success: true, data: mockDiagnosticReports[index], message: 'Report updated' });
});

// ==================== EMERGENCY ACCESS ROUTES ====================

// Get emergency reasons
app.get('/doctor/emergency/reasons', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }
  res.json({ success: true, data: mockEmergencyReasons });
});

// Request emergency access
app.post('/doctor/emergency/request', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const { patientId, reason, justification, accessLevel } = req.body;

  if (!patientId || !reason || !justification) {
    return res.status(400).json({ success: false, error: 'Missing required fields' });
  }

  const patient = users.find(u => u.id === patientId && u.role === 'patient');
  if (!patient) {
    return res.status(404).json({ success: false, error: 'Patient not found' });
  }

  const emergencyRequest = {
    id: `emerg_${Date.now()}`,
    patientId,
    doctorId: req.user.id,
    doctorName: req.user.name,
    hospital: 'Hospital',
    department: 'Emergency',
    reason,
    justification,
    requestedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    status: 'requested',
    accessLevel: accessLevel || 'full',
    auditTrail: [{
      id: `audit_${Date.now()}`,
      action: 'EMERGENCY_ACCESS_REQUESTED',
      performedBy: req.user.id,
      performedAt: new Date().toISOString(),
      details: { reason, justification, accessLevel: accessLevel || 'full' },
      ipAddress: req.ip
    }],
    patientNotified: false,
    patientConsent: 'unreachable'
  };

  emergencyAccessRequests.push(emergencyRequest);

  // Audit log
  auditLogs.push({
    id: `audit_${Date.now()}`,
    userId: req.user.id,
    userRole: 'doctor',
    action: 'REQUEST_EMERGENCY_ACCESS',
    resource: 'emergency_access',
    resourceId: emergencyRequest.id,
    details: { patientId, reason, justification },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    severity: 'critical',
    createdAt: new Date().toISOString()
  });

  res.status(201).json({ success: true, data: emergencyRequest, message: 'Emergency access requested' });
});

// Get emergency access requests (for doctor)
app.get('/doctor/emergency/requests', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const requests = emergencyAccessRequests.filter(r => r.doctorId === req.user.id);
  res.json({ success: true, data: requests });
});

// Get emergency access request details
app.get('/doctor/emergency/requests/:id', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const request = emergencyAccessRequests.find(r => r.id === req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, error: 'Emergency request not found' });
  }

  res.json({ success: true, data: request });
});

// Revoke emergency access
app.post('/doctor/emergency/requests/:id/revoke', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const request = emergencyAccessRequests.find(r => r.id === req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, error: 'Emergency request not found' });
  }

  if (request.doctorId !== req.user.id) {
    return res.status(403).json({ success: false, error: 'Not authorized to revoke this request' });
  }

  request.status = 'revoked';
  request.auditTrail.push({
    id: `audit_${Date.now()}`,
    action: 'EMERGENCY_ACCESS_REVOKED',
    performedBy: req.user.id,
    performedAt: new Date().toISOString(),
    details: {},
    ipAddress: req.ip
  });

  res.json({ success: true, data: request, message: 'Emergency access revoked' });
});

// Get patient files for emergency access (full access)
app.get('/doctor/emergency/requests/:id/files', authenticateToken, (req, res) => {
  if (req.user.role !== 'doctor') {
    return res.status(403).json({ success: false, error: 'Doctor access required' });
  }

  const request = emergencyAccessRequests.find(r => r.id === req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, error: 'Emergency request not found' });
  }

  if (request.status !== 'active' && request.status !== 'approved') {
    return res.status(403).json({ success: false, error: 'Emergency access not active' });
  }

  // Return all patient files for emergency
  const patientFiles = mockDiagnosticReports.filter(r => r.patientId === request.patientId);

  request.auditTrail.push({
    id: `audit_${Date.now()}`,
    action: 'EMERGENCY_FILES_ACCESSED',
    performedBy: req.user.id,
    performedAt: new Date().toISOString(),
    details: { fileCount: patientFiles.length },
    ipAddress: req.ip
  });

  res.json({ success: true, data: patientFiles });
});

// ==================== ADMIN ROUTES ====================

const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, error: 'Admin access required' });
  }
  next();
};

// Admin dashboard stats
app.get('/admin/stats', authenticateToken, requireAdmin, (req, res) => {
  const stats = {
    totalPatients: users.filter(u => u.role === 'patient').length,
    totalDoctors: users.filter(u => u.role === 'doctor').length,
    totalAdmins: users.filter(u => u.role === 'admin').length,
    pendingScreening: screeningRequests.filter(s => s.status === 'pending' || s.status === 'under_review').length,
    activeEmergencyAccess: emergencyAccessRequests.filter(e => e.status === 'active' || e.status === 'approved').length,
    totalFiles: mockDiagnosticReports.length,
    totalAccessRequests: 0, // Would count from access requests
    scansLast24h: 0,
    systemHealth: 'healthy'
  };
  res.json({ success: true, data: stats });
});

// Get all users (admin)
app.get('/admin/users', authenticateToken, requireAdmin, (req, res) => {
  const { role, status, page = 1, limit = 20 } = req.query;

  let filteredUsers = users.map(u => {
    const { password, ...userWithoutPassword } = u;
    return userWithoutPassword;
  });

  if (role) {
    filteredUsers = filteredUsers.filter(u => u.role === role);
  }

  const start = (page - 1) * limit;
  const end = start + parseInt(limit);

  res.json({
    success: true,
    data: {
      data: filteredUsers.slice(start, end),
      total: filteredUsers.length,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(filteredUsers.length / limit)
    }
  });
});

// Get user details
app.get('/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const user = users.find(u => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }
  const { password, ...userWithoutPassword } = user;
  res.json({ success: true, data: userWithoutPassword });
});

// Update user (admin)
app.put('/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }

  const { password, ...updates } = req.body;
  users[index] = { ...users[index], ...updates, updatedAt: new Date().toISOString() };

  const { password: _, ...userWithoutPassword } = users[index];
  res.json({ success: true, data: userWithoutPassword, message: 'User updated' });
});

// Delete user (admin)
app.delete('/admin/users/:id', authenticateToken, requireAdmin, (req, res) => {
  const index = users.findIndex(u => u.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ success: false, error: 'User not found' });
  }

  users.splice(index, 1);
  res.json({ success: true, message: 'User deleted' });
});

// ==================== SCREENING ROUTES ====================

// Generate CAPTCHA challenge
app.get('/auth/captcha', (req, res) => {
  const challengeId = `captcha_${Date.now()}`;
  const type = 'math';
  const num1 = Math.floor(Math.random() * 10) + 1;
  const num2 = Math.floor(Math.random() * 10) + 1;
  const answer = (num1 + num2).toString();
  const challenge = `${num1} + ${num2} = ?`;

  const captcha = {
    id: challengeId,
    type,
    challenge,
    answer,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString()
  };

  captchaChallenges.push(captcha);

  // Clean old captchas
  const now = new Date().toISOString();
  const validCaptchas = captchaChallenges.filter(c => c.expiresAt > now);
  captchaChallenges.length = 0;
  captchaChallenges.push(...validCaptchas);

  res.json({
    success: true,
    data: {
      id: challengeId,
      type,
      challenge,
      expiresAt: captcha.expiresAt
    }
  });
});

// Verify CAPTCHA
app.post('/auth/captcha/verify', (req, res) => {
  const { captchaId, answer } = req.body;

  const captcha = captchaChallenges.find(c => c.id === captchaId);
  if (!captcha) {
    return res.status(400).json({ success: false, error: 'Invalid or expired CAPTCHA' });
  }

  if (captcha.expiresAt < new Date().toISOString()) {
    return res.status(400).json({ success: false, error: 'CAPTCHA expired' });
  }

  const valid = captcha.answer === answer.toString();

  // Remove used captcha
  const index = captchaChallenges.indexOf(captcha);
  if (index > -1) captchaChallenges.splice(index, 1);

  res.json({ success: true, data: { valid }, message: valid ? 'CAPTCHA verified' : 'Incorrect answer' });
});

// Submit screening request (patient registration with verification)
app.post('/auth/screening/submit', async (req, res) => {
  try {
    const {
      name, email, password, phone, dateOfBirth,
      governmentId, selfieUrl, captchaId, captchaAnswer
    } = req.body;

    // Validate required fields
    if (!name || !email || !password || !phone || !dateOfBirth || !governmentId || !selfieUrl || !captchaId || !captchaAnswer) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    // Verify CAPTCHA
    const captcha = captchaChallenges.find(c => c.id === captchaId);
    if (!captcha || captcha.answer !== captchaAnswer.toString() || captcha.expiresAt < new Date().toISOString()) {
      return res.status(400).json({ success: false, error: 'Invalid CAPTCHA' });
    }

    // Remove used captcha
    const captchaIndex = captchaChallenges.indexOf(captcha);
    if (captchaIndex > -1) captchaChallenges.splice(captchaIndex, 1);

    // Check if email already exists
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      return res.status(409).json({ success: false, error: 'Email already registered' });
    }

    // Calculate risk score (simple heuristic)
    let riskScore = 0;
    const emailDomain = email.split('@')[1];
    const suspiciousDomains = ['tempmail.com', '10minutemail.com', 'guerrillamail.com'];
    if (suspiciousDomains.includes(emailDomain)) riskScore += 30;
    if (password.length < 10) riskScore += 10;
    if (!phone.match(/^\+?[1-9]\d{9,14}$/)) riskScore += 15;

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create screening request
    const screeningRequest = {
      id: `screen_${Date.now()}`,
      userId: `usr_${Date.now()}`, // temporary ID
      email,
      name,
      phone,
      dateOfBirth,
      governmentId: {
        type: governmentId.type,
        number: governmentId.number.replace(/\d(?=\d{4})/g, '*'), // mask all but last 4
        documentUrl: governmentId.documentUrl,
        verified: false
      },
      selfieUrl,
      livenessCheck: {
        passed: true, // In real app, use face recognition service
        score: 0.95,
        checkedAt: new Date().toISOString()
      },
      emailVerified: false,
      phoneVerified: false,
      captchaPassed: true,
      riskScore: Math.min(riskScore, 100),
      status: riskScore > 50 ? 'flagged_suspicious' : 'pending',
      submittedAt: new Date().toISOString()
    };

    screeningRequests.push(screeningRequest);

    // Audit log
    auditLogs.push({
      id: `audit_${Date.now()}`,
      userId: screeningRequest.userId,
      userRole: 'patient',
      action: 'SCREENING_SUBMITTED',
      resource: 'screening_request',
      resourceId: screeningRequest.id,
      details: { email, riskScore: screeningRequest.riskScore },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      severity: 'info',
      createdAt: new Date().toISOString()
    });

    res.status(201).json({
      success: true,
      data: {
        screeningId: screeningRequest.id,
        status: screeningRequest.status,
        message: screeningRequest.status === 'flagged_suspicious'
          ? 'Registration submitted for manual review'
          : 'Registration submitted successfully'
      }
    });
  } catch (error) {
    console.error('Screening submit error:', error);
    res.status(500).json({ success: false, error: 'Screening submission failed' });
  }
});

// Get screening queue (admin)
app.get('/admin/screening', authenticateToken, requireAdmin, (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;

  let filtered = [...screeningRequests];
  if (status) {
    filtered = filtered.filter(s => s.status === status);
  }

  // Sort by submittedAt descending
  filtered.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

  const start = (page - 1) * limit;
  const end = start + parseInt(limit);

  res.json({
    success: true,
    data: {
      data: filtered.slice(start, end),
      total: filtered.length,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(filtered.length / limit)
    }
  });
});

// Get screening request details (admin)
app.get('/admin/screening/:id', authenticateToken, requireAdmin, (req, res) => {
  const request = screeningRequests.find(s => s.id === req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, error: 'Screening request not found' });
  }
  res.json({ success: true, data: request });
});

// Review screening request (admin)
app.post('/admin/screening/:id/review', authenticateToken, requireAdmin, (req, res) => {
  const { action, notes, rejectionReason } = req.body; // action: 'approve' | 'reject' | 'request_info'

  const request = screeningRequests.find(s => s.id === req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, error: 'Screening request not found' });
  }

  if (action === 'approve') {
    // Create actual user account
    const hashedPassword = '$2a$10$mock'; // In real app, would need password from secure storage

    const user = {
      id: request.userId,
      name: request.name,
      email: request.email,
      password: hashedPassword,
      phone: request.phone,
      role: 'patient',
      nfcCardId: `NFC-${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
      avatar: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    users.push(user);
    request.status = 'approved';
    request.reviewedAt = new Date().toISOString();
    request.reviewedBy = req.user.id;
    request.reviewNotes = notes;
  } else if (action === 'reject') {
    request.status = 'rejected';
    request.reviewedAt = new Date().toISOString();
    request.reviewedBy = req.user.id;
    request.rejectionReason = rejectionReason;
  } else if (action === 'request_info') {
    request.status = 'requires_additional_info';
    request.reviewedAt = new Date().toISOString();
    request.reviewedBy = req.user.id;
    request.reviewNotes = notes;
  }

  // Audit log
  auditLogs.push({
    id: `audit_${Date.now()}`,
    userId: req.user.id,
    userRole: 'admin',
    action: `SCREENING_${action.toUpperCase()}`,
    resource: 'screening_request',
    resourceId: request.id,
    details: { patientEmail: request.email, action, notes, rejectionReason },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
    severity: action === 'approve' ? 'info' : 'warning',
    createdAt: new Date().toISOString()
  });

  res.json({ success: true, data: request, message: `Screening request ${action}d` });
});

// ==================== AUDIT LOGS ====================

app.get('/admin/audit-logs', authenticateToken, requireAdmin, (req, res) => {
  const { userId, action, severity, page = 1, limit = 50 } = req.query;

  let filtered = [...auditLogs];
  if (userId) filtered = filtered.filter(a => a.userId === userId);
  if (action) filtered = filtered.filter(a => a.action.includes(action));
  if (severity) filtered = filtered.filter(a => a.severity === severity);

  // Sort by createdAt descending
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const start = (page - 1) * limit;
  const end = start + parseInt(limit);

  res.json({
    success: true,
    data: {
      data: filtered.slice(start, end),
      total: filtered.length,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(filtered.length / limit)
    }
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🏥 Healthcare NFC Mock API running on http://localhost:${PORT}`);
  console.log(`📝 Test endpoints:`);
  console.log(`   POST http://localhost:${PORT}/auth/register`);
  console.log(`   POST http://localhost:${PORT}/auth/login`);
  console.log(`   GET  http://localhost:${PORT}/patient/files`);
  console.log(`   GET  http://localhost:${PORT}/patient/access-requests`);
  console.log(`   POST http://localhost:${PORT}/doctor/scan`);
  console.log(`   GET  http://localhost:${PORT}/doctor/diagnostic/body-parts`);
  console.log(`   GET  http://localhost:${PORT}/doctor/diagnostic/reports`);
  console.log(`   POST http://localhost:${PORT}/doctor/emergency/request`);
  console.log(`   GET  http://localhost:${PORT}/admin/stats`);
  console.log(`   GET  http://localhost:${PORT}/admin/screening`);
  console.log(`   GET  http://localhost:${PORT}/auth/captcha`);
});