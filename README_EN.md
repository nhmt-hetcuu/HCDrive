<p align="center">
  <img src="frontend/public/pwa-512x512.svg" alt="HCDrive" width="88" height="88" />
</p>

<h1 align="center">HCDrive</h1>

<p align="center">
  Self-hosted cloud storage gateway: merge multiple Google Drive accounts and S3-compatible buckets into a single unified drive,<br />
  streaming data directly through the server without local disk storage.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: Apache 2.0" src="https://img.shields.io/badge/license-Apache%202.0-2563eb" /></a>
  <img alt="Node.js 20+" src="https://img.shields.io/badge/node-20%2B-339933?logo=node.js&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/react-19-61DAFB?logo=react&logoColor=black" />
  <img alt="Express 5" src="https://img.shields.io/badge/express-5-000000?logo=express&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/docker-ready-2496ED?logo=docker&logoColor=white" />
</p>

<p align="center">
  <a href="README.md">Tiếng Việt</a> · <b>English</b>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#features">Features</a> ·
  <a href="DOCS-GIAO-DIEN-DEMO.md">UI Demo</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#api">API</a> ·
  <a href="#troubleshooting">Troubleshooting</a>
</p>

<p align="center">
  <img src="docs/screenshots/all-files.png" alt="HCDrive — My Drive" width="100%" />
</p>

---

## Overview

Each free Google account provides 15 GB of storage. Managing multiple accounts often fragments your data: one account is full while others are empty, requiring constant switching to locate files.

**HCDrive** unifies unlimited **Google Drive** accounts and **S3-compatible** buckets (Cloudflare R2, AWS S3, MinIO, Wasabi, Backblaze B2…) into a single Material You interface:

- **Unified drive for all accounts:** Folders sharing the same path across multiple accounts are unified automatically, with light/dark themes, English/Vietnamese UI, and PWA support.
- **Zero local disk storage:** Uploads and downloads stream directly between the browser and cloud providers; the server only keeps metadata in its database.
- **Smart upload routing:** New files are routed automatically by most available space, round-robin, or custom priority order.

---

## Features

### Home & Unified File Explorer

<p align="center">
  <img src="docs/screenshots/home.png" alt="HCDrive — Home Dashboard" width="100%" />
</p>

- **Directory Tree Uploads:** Upload files or entire folder hierarchies (`webkitdirectory`) with resumable upload support.
- **Cross-Account Copy:** Copy any file or folder directly between connected Google Drive accounts via context menu, streamed through memory with zero disk buffering.
- **Streaming ZIP & Previews:** Compress folders or multi-file selections into ZIP downloads on the fly; preview images, video (Plyr), audio, PDF, code, text, and Office documents in browser.
- **Multi-Select & Search:** Shift/Ctrl range selection, batch operations, Google Drive full-text search, and quick filter chips.

### Storage & Upload Routing

<p align="center">
  <img src="docs/screenshots/storage.png" alt="HCDrive — Storage Quota & Upload Routing" width="100%" />
</p>

- **Unified Quota Tracker:** Real-time total pooled capacity and per-account breakdown across Google Drive and S3 buckets.
- **Intelligent Routing Policies:** Choose Most Available, Round-Robin, or Priority List; full or rate-limited accounts are automatically skipped.
- **Incremental Sync & Portability:** Google Drive Changes API polling and JSON export/import of connected storage tokens.

### Google Drive Integration & Sharing

- **1-Click Multi-Account Edit Grant:** Automatically detects whether the current user signed in with Google (or has a linked Google identity) and grants native Drive editor access on files across any connected account with a single click.
- **Drive Operations:** Duplicate files, create Drive shortcuts, manage comments and file versions, lock files, transfer ownership, toggle download restrictions, and empty Drive trash.
- **Public & Direct Sharing:** Expirable public share links with embeddable previews, native Google email sharing, and internal HCDrive Viewer/Editor invites.

### Share Management (Courses & Shared Folders)

<p align="center">
  <img src="docs/screenshots/library.png" alt="HCDrive — Share Management" width="100%" />
</p>

- **Dual-Mode Display:** Toggle *Course Mode* (continuous Plyr video/audio player, resume playback, playlist, progress checkmarks) or *Standard Folder Explorer* (multi-level breadcrumbs, List/Grid views, popup previews, folder ZIP download).
- **Multi-Account Save to Drive:** Save entire shared courses or folders to any connected Google Drive account via direct streaming copy.
- **Download Controls & Bypass:** Automatically bypasses upstream Google Drive download/copy blocks via signed proxy streams while respecting sharer `allowDownload` toggles on `/library/s/:token`.

### Login, Admin & Security

<table>
  <tr>
    <td width="38%" valign="top">
      <img src="docs/screenshots/login.png" alt="HCDrive — Login" width="100%" />
    </td>
    <td width="62%" valign="top">
      <img src="docs/screenshots/settings.png" alt="HCDrive — Security Settings" width="100%" />
    </td>
  </tr>
</table>

- **Auth & Sessions:** Email/password and Google OAuth sign-in, linked Google identities, device session inspector with remote sign-out.
- **Bot & Proxy Hardening:** Built-in **Cloudflare Turnstile** / **Google reCAPTCHA v2** configuration and automatic **Cloudflare / reverse proxy** detection for accurate client IP tracking.
- **Platform Controls:** Scoped developer API keys, Argon2 password hashing, AES-256 encrypted tokens, IDOR protection, rate limiting, audit logs, and database backup/restore.

---

## Quick Start

The recommended deployment method is Docker: an All-in-One container containing the frontend, backend, and SQLite database running on a single port.

**Prerequisites:** Docker and Docker Compose.

```bash
git clone https://github.com/nhmt-hetcuu/HCDrive.git
cd HCDrive
cp .env.docker.example .env
```

### 1. Configure `.env`

Open `.env` and set random 32+ character strings for `JWT_ACCESS_SECRET` and `TOKEN_ENCRYPTION_KEY`:

```env
FRONTEND_URL="http://localhost:5173"
JWT_ACCESS_SECRET="generate-a-random-string-at-least-32-chars-long"
TOKEN_ENCRYPTION_KEY="exactly-32-chars-aes-encryption-key!"

# Google OAuth Credentials (can also be configured later via Settings UI)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
```

### 2. Launch Container

```bash
docker compose up -d --build
```

Open your browser at **http://localhost:5173** and register your initial administrator account.

### Useful Docker Commands

```bash
# View live application logs
docker compose logs -f 9drive

# Restart container
docker compose restart 9drive

# Stop container
docker compose down

# Seed Google OAuth credentials from .env into the database
docker compose exec 9drive npm run seed:google-config
```

---

## Configuration

### Connecting Google Drive

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. In **APIs & Services → Library**, search for **Google Drive API** and click **Enable**.
3. In **OAuth consent screen**:
   - Choose User Type: **External**.
   - Fill in App Name, Support Email, and Developer Contact.
   - Add the following Scopes:
     ```txt
     https://www.googleapis.com/auth/drive
     https://www.googleapis.com/auth/userinfo.email
     https://www.googleapis.com/auth/userinfo.profile
     ```
   - In **Test users**, add your Google email address while the app is in Testing mode.
4. In **Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Authorized JavaScript origins: `http://localhost:5173` (or your domain).
   - Authorized redirect URIs: `http://localhost:4000/connected-accounts/google/callback` (or your backend domain).
   - Copy the generated **Client ID** and **Client Secret**.
5. In HCDrive, navigate to **Settings → Google Credentials**, paste the credentials, and save.

### Production Nginx Reverse Proxy

When running behind Nginx, disable request buffering so large file uploads stream directly without hitting server disk:

```nginx
server {
    listen 80;
    server_name drive.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name drive.example.com;

    ssl_certificate /etc/letsencrypt/live/drive.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/drive.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:5173;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Direct streaming: no buffering, no upload size limit
        proxy_request_buffering off;
        proxy_buffering off;
        client_max_body_size 0;
        proxy_read_timeout 1h;
        proxy_send_timeout 1h;
    }
}
```

---

## Local Development

**Prerequisites:** Node.js 20+ and npm.

```bash
# Generate backend/.env and frontend/.env with random secrets, install dependencies
bash ./setup.sh                                          # Linux / macOS
powershell -ExecutionPolicy Bypass -File .\setup.ps1     # Windows

# Backend: http://localhost:4000
cd backend
npm run prisma:migrate
npm run dev

# Frontend: http://localhost:5173 (in a separate terminal)
cd frontend
npm run dev
```

Before committing changes, verify the TypeScript build:

```bash
cd backend && npm run build
cd frontend && npm run build
```

---

## Architecture

```text
Browser Client ── React 19 · Vite · Tailwind CSS 4 (Material You / PWA)
      │  HTTPS
      ▼
HCDrive Backend ── Express 5 · TypeScript
      │  ├─ Auth: JWT sessions, Scoped API Keys, Captcha verification
      │  ├─ Virtual Filesystem: Merged folders across multiple accounts, search, share management
      │  ├─ Upload Routing: Quota pooling, auto account selection, rate limit mitigation
      │  └─ Streaming Engine: Direct chunked proxy to/from cloud providers (Zero Disk Storage)
      │
      ├─ Prisma + SQLite ── File & folder metadata, user accounts, AES-256 tokens, Argon2 hashes
      ├─ Google Drive API v3 ── Connected account 1, 2, 3…
      └─ S3 API ── Cloudflare R2, AWS S3, MinIO, Backblaze B2…
```

---

## API

Full interactive API documentation is available inside the application at **`/api-docs`**, featuring cURL examples, schema models, and request/response samples. Authenticated routes expect the `Authorization: Bearer <accessToken>` header.

<p align="center">
  <img src="docs/screenshots/api-docs.png" alt="HCDrive — Interactive API Docs" width="100%" />
</p>

### Uploading via Developer API Key

Generate an API key in **Settings → API Keys**:

```bash
curl -X POST https://drive.example.com/api/v1/uploads \
  -H "Authorization: Bearer 9d_live_xxxxxxxx" \
  -F 'filesMeta=[{"fieldName":"file-0","fileName":"report.pdf","mimeType":"application/pdf","sizeBytes":"20480"}]' \
  -F "file-0=@./report.pdf;type=application/pdf"
```

---

## Troubleshooting

<details>
<summary><b>"Quota exceeded for quota metric 'Queries' … Requests per minute"</b></summary>

Your Google Cloud project's default query quota has been exceeded for the minute. HCDrive will automatically pause syncing for that account for 60 seconds and redirect uploads to other connected accounts. To resolve permanently, configure your own OAuth Client ID in Settings.
</details>

<details>
<summary><b>"Google Drive API has not been used in project … or it is disabled"</b></summary>

Ensure the **Google Drive API** is enabled in the exact Google Cloud project matching your OAuth Client ID (*APIs & Services → Library → Google Drive API → Enable*).
</details>

<details>
<summary><b>"Access blocked … Error 403: access_denied"</b></summary>

Your Google OAuth consent screen is in **Testing** mode. Add the Google account email you want to connect under *OAuth consent screen → Test users*.
</details>

<details>
<summary><b>"redirect_uri_mismatch"</b></summary>

The Redirect URI in Google Cloud Console must match your `FRONTEND_URL` + `/connected-accounts/google/callback` exactly.
</details>

<details>
<summary><b>Large uploads fail when running behind Nginx</b></summary>

Ensure `client_max_body_size 0;`, `proxy_request_buffering off;`, and increased `proxy_read_timeout` / `proxy_send_timeout` are configured in your Nginx block as shown above.
</details>

<details>
<summary><b>Locked out due to Captcha</b></summary>

Set `DISABLE_CAPTCHA=true` in your `.env` file, run `docker compose up -d`, sign in to update your keys in **Settings → Security**, and remove the environment variable afterwards.
</details>

---

## Support the Project

If you find HCDrive useful for managing your cloud storage, consider supporting its development:

<p align="center">
  <img src="https://img.vietqr.io/image/MB-01001200910010-compact2.png?amount=&addInfo=Donate%20HCDrive&accountName=NGUYEN%20HOANG%20MINH%20TRI" alt="VietQR MB Bank - NGUYEN HOANG MINH TRI" width="280" />
</p>

| Information | Details |
|---|---|
| **Bank** | **MB Bank** (Military Commercial Joint Stock Bank) |
| **Account Number** | `01001200910010` |
| **Account Holder** | **NGUYEN HOANG MINH TRI** |
| **Transfer Content** | `Donate HCDrive` |

---

## License

Distributed under the [Apache License 2.0](LICENSE).
