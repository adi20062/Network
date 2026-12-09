# Google OAuth 2.0 & Email OTP Setup Guide

This guide describes how to configure real Google OAuth 2.0 authentication and SMTP Email OTP delivery for **NETPROTOCOL EXPLORER** (`backend/.env`).

---

## 1. Google Cloud Console Setup

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Navigate to **APIs & Services -> OAuth consent screen**:
   - Choose **External** (or **Internal** for Google Workspace).
   - Set App name: `NETPROTOCOL EXPLORER`.
   - Set User support email and Developer contact email.
   - Add scopes: `openid`, `email`, `profile`.
3. Navigate to **APIs & Services -> Credentials -> Create Credentials -> OAuth client ID**:
   - Application type: **Web application**
   - Name: `Netprotocol Explorer Local Web`
   - **Authorized JavaScript origins**:
     - `http://localhost:5173`
     - `http://localhost`
   - **Authorized redirect URIs**:
     - `http://localhost/Netprotocol/api/auth/google/callback`
     - *(If you expose the Vite proxy callback directly, ensure the URI matches `GOOGLE_REDIRECT_URI` in `backend/.env`.)*
4. Copy the generated **Client ID** and **Client Secret**.

---

## 2. Backend Environment Variables (`backend/.env`)

Set the following keys inside `backend/.env` (never commit `backend/.env` to version control):

```env
APP_ENV=development
FRONTEND_URL=http://localhost:5173

# Google OAuth 2.0
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost/Netprotocol/api/auth/google/callback

# SMTP Email OTP Delivery
MAIL_ENABLED=true
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_ENCRYPTION=tls
MAIL_USERNAME=your-smtp-email@gmail.com
MAIL_PASSWORD=your-smtp-app-password
MAIL_FROM_ADDRESS=noreply@netprotocol.local
MAIL_FROM_NAME="NETPROTOCOL EXPLORER"
```

---

## 3. Architecture & Security Controls

| Control | Implementation |
| --- | --- |
| Flow | OAuth 2.0 Authorization Code Flow + PKCE (`S256`) |
| CSRF & Replay Protection | Cryptographic `state` and `nonce` stored server-side in PHP Session (`$_SESSION`) |
| ID Token Verification | Server-side RS256 signature verification against Google JWKS (`https://www.googleapis.com/oauth2/v3/certs`), validating `iss`, `aud`, `exp`, `iat`, `nonce`, and `email_verified = true` |
| Email OTP Security | 6-digit CSPRNG OTP (`random_int`) stored as HMAC-SHA256 hash in `email_otps`, 5-minute TTL, max 5 wrong attempts, 60-second resend cooldown, max 5 resends/hour |
| Account Linking | Existing local verified users with matching verified email safely link `google_sub` (`auth_provider = 'hybrid'`). Conflicting `google_sub` claims are rejected to prevent account takeover. |

---

## 4. Verification Endpoints

- `GET /api/auth/google/status` — returns whether Google OAuth is configured (`{ configured: boolean }`) without leaking secrets.
- `GET /api/auth/google` — redirects the browser to Google's OAuth consent screen.
- `GET /api/auth/google/callback` — validates `state`, exchanges code with PKCE `code_verifier`, verifies the signed `id_token`, creates/links user in MySQL, regenerates the PHP session ID, and redirects to `${FRONTEND_URL}/auth/callback?status=success`.
- `POST /api/auth/send-verification-otp` — issues a fresh 6-digit OTP email (rate-limited).
- `POST /api/auth/resend-verification-otp` — alias for resending 6-digit OTP email with cooldown.
- `POST /api/auth/verify-email-otp` — verifies the 6-digit OTP and creates an active authenticated session.
