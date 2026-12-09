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
- **Build Tool**: Vite
- **Styling**: Tailwind CSS 3
- **State Management**: Zustand
- **Forms**: React Hook Form with Zod validation
- **Routing**: React Router 7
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

- Node.js 18.18 or newer (includes npm)
- Git

### Run it locally

```bash
git clone https://github.com/ritvikmahajan0201-blip/healthcare-nfc-frontend.git
cd healthcare-nfc-frontend
npm install     # also installs the mock API in mock-api/
npm start       # starts the API on :3001 and the app on http://localhost:3000
```

No `.env` file is needed: in development the app talks to the bundled mock API at `http://localhost:3001`.
`npm start` runs in demo mode, so new accounts are approved instantly. Stop it with Ctrl+C.
The mock API keeps data in memory, so accounts disappear when it stops.

### Demo sign-up and sign-in

- **Patient:** "Create account" → Patient. Email and phone codes appear on screen in a toast
  (they are also printed in the terminal). Use a real-format ID, for example a valid Aadhaar number,
  a photo or PDF of any document, and a selfie taken with the camera (uploading a photo is not allowed).
- **Doctor:** "Create account" → Doctor, with any registration number such as `MCI-12345`.
  On first sign-in you link an authenticator app (Google Authenticator, Microsoft Authenticator, Authy)
  by scanning the QR code; doctors use its 6-digit code at every sign-in.
- **Admin:** `admin@demo.local` / `DemoAdmin#2026`, also with an authenticator app.

### Google and Apple sign-in

These sign in to an account that already exists with the same email. They never create accounts,
so patients still verify their ID and doctors still need their authenticator code.

- **Without setup (development):** the buttons open a clearly labelled demo stand-in. You type the
  email of an account you created and are signed in as if Google or Apple had confirmed it.
  Google and Apple are not contacted. The API refuses the stand-in in production.
- **Real Google:** in [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create an
  OAuth client ID of type *Web application*, add `http://localhost:3000` (and your real site) under
  *Authorized JavaScript origins*, then put it in `.env` as `VITE_GOOGLE_CLIENT_ID=...` and restart `npm start`.
- **Real Apple:** needs a paid Apple Developer account and an HTTPS domain (Apple does not allow
  `localhost`). Create a *Services ID* with Sign in with Apple, register your domain and return URL,
  then set `VITE_APPLE_CLIENT_ID` (and `VITE_APPLE_REDIRECT_URI` if it differs from the site address).

If you run the API on its own, give it the same IDs as `GOOGLE_CLIENT_ID` and `APPLE_CLIENT_ID`.

### Run the two parts separately

```bash
npm run dev                 # web app only (port 3000)
cd mock-api && npm start    # API only (port 3001); set DEMO_AUTO_APPROVE=true for instant approval
```

### Build for Production

```bash
npm run build
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `http://localhost:3001` in development |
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