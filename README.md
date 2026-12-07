# HealthNFC - Healthcare NFC Card Frontend

A modern, secure frontend for healthcare NFC card system. Patients can upload medical records, and doctors can request access via NFC wristband scanning with two-factor authentication.

## Features

### Patient Portal
- **Dashboard** - Overview of files, access requests, and NFC card status
- **File Management** - Upload, organize, and manage medical documents (PDF, images, documents)
- **Access Requests** - Approve/reject doctor access requests with OTP verification
- **NFC Card** - Manage NFC wristband, view QR code, and security settings

### Doctor Portal
- **Dashboard** - Statistics, recent requests, and quick actions
- **NFC Scanner** - Scan patient NFC cards manually or via camera
- **Access Requests** - Manage outgoing access requests and view approved files
- **Scan History** - Complete audit trail of all NFC scans

### Security Features
- End-to-end encryption for all data
- Two-factor authentication (OTP) for every access request
- Real-time notifications
- Automatic expiry of access requests (24 hours)
- Revocable access at any time
- Complete audit trail

## Tech Stack

- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite 5
- **Styling**: Tailwind CSS 3
- **State Management**: Zustand
- **Forms**: React Hook Form with Zod validation
- **Routing**: React Router 6
- **Icons**: Lucide React
- **Notifications**: React Hot Toast
- **Animations**: Framer Motion

## Project Structure

```
src/
├── components/
│   ├── ui/              # Reusable UI components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx
│   │   ├── Modal.tsx
│   │   ├── Dropdown.tsx
│   │   ├── Tabs.tsx
│   │   ├── Avatar.tsx
│   │   ├── Progress.tsx
│   │   └── FileUpload.tsx
│   ├── layout/
│   │   ├── Header.tsx
│   │   └── Layout.tsx
│   └── auth/
│       └── ProtectedRoute.tsx
├── pages/
│   ├── auth/
│   │   ├── LoginPage.tsx
│   │   └── RegisterPage.tsx
│   ├── patient/
│   │   ├── Dashboard.tsx
│   │   ├── Files.tsx
│   │   ├── AccessRequests.tsx
│   │   └── NFC.tsx
│   └── doctor/
│       ├── Dashboard.tsx
│       ├── Scan.tsx
│       ├── AccessRequests.tsx
│       └── History.tsx
├── stores/
│   ├── authStore.ts
│   ├── fileStore.ts
│   └── accessStore.ts
├── lib/
│   ├── api.ts
│   └── utils.ts
├── types/
│   └── index.ts
├── App.tsx
├── main.tsx
└── index.css
```

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
cd healthcare-nfc-frontend

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Start development server
npm run dev
```

The app will be available at `http://localhost:3000`

### Build for Production

```bash
npm run build
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `http://localhost:8000/api` |
| `VITE_ENABLE_CAMERA_SCAN` | Enable camera-based NFC scanning | `false` |
| `VITE_ENABLE_PWA` | Enable Progressive Web App features | `false` |

## API Integration

The frontend expects a backend API with the following endpoints:

### Authentication
- `POST /auth/login` - User login
- `POST /auth/register` - User registration
- `POST /auth/otp/request` - Request OTP
- `POST /auth/otp/verify` - Verify OTP
- `GET /auth/me` - Get current user

### Patient Endpoints
- `GET /patient/profile` - Get patient profile
- `PATCH /patient/profile` - Update profile
- `GET /patient/files` - List files
- `POST /patient/files` - Upload file
- `DELETE /patient/files/:id` - Delete file
- `GET /patient/access-requests` - Get access requests
- `POST /patient/access-requests/:id/respond` - Respond to request
- `POST /patient/access-requests/:id/send-otp` - Send OTP
- `POST /patient/access-requests/:id/verify-otp` - Verify OTP
- `GET /patient/nfc` - Get NFC info
- `POST /patient/nfc/activate` - Activate NFC
- `POST /patient/nfc/deactivate` - Deactivate NFC

### Doctor Endpoints
- `GET /doctor/profile` - Get doctor profile
- `PATCH /doctor/profile` - Update profile
- `POST /doctor/access-requests` - Create access request
- `GET /doctor/access-requests` - List access requests
- `GET /doctor/access-requests/:id/files` - Get approved files
- `POST /doctor/access-requests/:id/revoke` - Revoke access
- `POST /doctor/nfc/scan` - Scan NFC card
- `GET /doctor/nfc/history` - Get scan history

## Design System

### Colors
- **Primary**: Green (`#16a34a`) - Success, approvals
- **Medical**: Blue (`#0ea5e9`) - Primary brand, medical actions
- **Alert**: Amber (`#f59e0b`) - Warnings, pending states
- **Danger**: Red (`#ef4444`) - Errors, rejections

### Components
All UI components are built with accessibility in mind:
- Proper ARIA attributes
- Keyboard navigation support
- Focus management
- Color contrast compliance
- Screen reader support

## Security Considerations

1. **Token Storage**: Auth tokens stored in localStorage (consider httpOnly cookies for production)
2. **File Upload**: Client-side validation with server-side verification
3. **OTP Flow**: Time-limited codes with rate limiting
4. **NFC Security**: Encrypted card IDs, no sensitive data on card
5. **Audit Logging**: All access events logged server-side

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

Web NFC API (for camera scanning) requires Chrome on Android or compatible browsers.

## License

MIT License - see LICENSE file for details