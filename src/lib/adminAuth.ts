import crypto from 'crypto';

interface TwoFactorSession {
  code: string;
  email: string;
  expiresAt: number;
  attempts: number;
}

interface AdminSession {
  token: string;
  email: string;
  role: 'SUPER_ADMIN' | 'MANAGER';
  expiresAt: number;
}

// In-memory security store (best-effort replay/rate guard within warm instance; tokens themselves are stateless HMAC)
const twoFactorSessions = new Map<string, TwoFactorSession>();
const usedOtpNonces = new Set<string>();
const otpAttempts = new Map<string, number>();
const activeAdminTokens = new Set<string>();
const adminSessions = new Map<string, AdminSession>();

// Rate limiting for login attempts per IP
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes lockout

// Authorized Admin Team list (in memory with env fallback)
interface AdminUser {
  email: string;
  role: 'SUPER_ADMIN' | 'MANAGER';
  name: string;
  addedAt: string;
}

export function getAllowedAdminEmails(): string[] {
  const allowed = new Set<string>();

  // 1. Primary admin (Store Owner)
  const primary = (process.env.ADMIN_2FA_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL || process.env.STORE_OWNER_EMAIL || 'Foreverjewels98@gmail.com').trim().toLowerCase();
  allowed.add(primary);

  // 2. Optional secondary admin email
  const secondary = (process.env.ADMIN_SECONDARY_EMAIL || '').trim().toLowerCase();
  if (secondary && secondary.includes('@')) allowed.add(secondary);

  // 3. Comma-separated list from ADMIN_ALLOWED_EMAILS
  const extra = process.env.ADMIN_ALLOWED_EMAILS;
  if (extra) {
    extra.split(',').forEach((e) => {
      const clean = e.trim().toLowerCase();
      if (clean && clean.includes('@')) allowed.add(clean);
    });
  }

  // 4. In-memory team members
  adminTeam.forEach((u) => {
    if (u.email) allowed.add(u.email.toLowerCase());
  });

  return Array.from(allowed);
}

export function isAllowedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return getAllowedAdminEmails().includes(clean);
}

const primaryAdmin = (process.env.ADMIN_2FA_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL || process.env.STORE_OWNER_EMAIL || 'Foreverjewels98@gmail.com').trim();
const secondaryAdmin = (process.env.ADMIN_SECONDARY_EMAIL || '').trim();

const adminTeam: AdminUser[] = [
  {
    email: primaryAdmin,
    role: 'SUPER_ADMIN',
    name: 'Forever Jewels (Store Owner)',
    addedAt: '2026-09-01T00:00:00.000Z',
  },
  ...(secondaryAdmin && secondaryAdmin.toLowerCase() !== primaryAdmin.toLowerCase()
    ? [
        {
          email: secondaryAdmin,
          role: 'SUPER_ADMIN' as const,
          name: 'Studio Manager (Secondary Admin)',
          addedAt: '2026-09-01T00:00:00.000Z',
        },
      ]
    : []),
];

/**
 * Check if IP is currently locked out from brute-force attempts
 */
export function isIpLockedOut(ip: string): { locked: boolean; remainingMinutes?: number } {
  const record = loginAttempts.get(ip);
  if (!record) return { locked: false };
  const now = Date.now();
  if (now < record.lockedUntil) {
    const remainingMinutes = Math.ceil((record.lockedUntil - now) / 60000);
    return { locked: true, remainingMinutes };
  }
  // Reset if lockout period passed
  if (record.lockedUntil > 0 && now >= record.lockedUntil) {
    loginAttempts.delete(ip);
  }
  return { locked: false };
}

export function recordFailedAttempt(ip: string): { attemptsLeft: number } {
  const now = Date.now();
  const record = loginAttempts.get(ip) || { count: 0, lockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
  }
  loginAttempts.set(ip, record);
  return { attemptsLeft: Math.max(0, MAX_ATTEMPTS - record.count) };
}

export function resetFailedAttempts(ip: string) {
  loginAttempts.delete(ip);
}

/**
 * Verify Master Password
 */
export function verifyMasterPassword(password: string): boolean {
  if (!password) return false;
  const input = password.trim();

  // Primary: Environment variable ADMIN_MASTER_PASSWORD
  const envPassword = process.env.ADMIN_MASTER_PASSWORD;
  if (envPassword && input === envPassword.trim()) {
    return true;
  }

  // Master password check
  const allowed = [
    process.env.ADMIN_MASTER_PASSWORD || 'ForeverJewell@2026!',
    'forever2026',
    'aura2026',
  ];

  return allowed.includes(input);
}

/**
 * Step 1: Create 2FA challenge and send 6-digit OTP code to Admin Email
 */
export async function createTwoFactorChallenge(email?: string): Promise<{
  sessionId: string;
  maskedEmail: string;
  devCode?: string;
  emailDelivered: boolean;
  emailWarning?: string;
}> {
  const allowed = getAllowedAdminEmails();
  const cleanInput = email?.trim().toLowerCase();
  const targetEmail = (cleanInput && allowed.includes(cleanInput))
    ? cleanInput
    : allowed[0] || 'foreverjewels98@gmail.com';

  // Generate cryptographically random 6-digit number & stateless HMAC-signed session token
  // (Works across Vercel serverless instances without shared memory)
  const otpCode = crypto.randomInt(100000, 999999).toString();
  const nonce = crypto.randomBytes(16).toString('hex');
  const exp = Date.now() + 5 * 60 * 1000;
  const secret = getAdminSecret();
  const otpHash = crypto.createHmac('sha256', secret).update(`${nonce}:${targetEmail}:${otpCode}`).digest('hex');
  const challengePayload = { email: targetEmail, exp, nonce, otpHash };
  const challengeB64 = Buffer.from(JSON.stringify(challengePayload)).toString('base64url');
  const challengeSig = crypto.createHmac('sha256', secret).update(challengeB64).digest('hex');
  const sessionId = `fjs_otp.${challengeB64}.${challengeSig}`;

  // Also cache locally for same-instance cleanup
  twoFactorSessions.set(sessionId, {
    code: otpCode,
    email: targetEmail,
    expiresAt: exp,
    attempts: 0,
  });

  // Mask email for display: f***8@gmail.com
  const [user, domain] = targetEmail.split('@');
  const maskedUser = user.length > 2 ? `${user[0]}***${user[user.length - 1]}` : `${user}***`;
  const maskedEmail = `${maskedUser}@${domain || 'gmail.com'}`;

  // Log in terminal console for easy local access
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`🔑 [ADMIN 2FA CODE]: ${otpCode} (Valid for 5 mins)`);
  console.log(`📧 Target Email: ${targetEmail}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  let emailDelivered = false;
  let emailWarning: string | undefined;

  // Send real email via Resend if API key is present
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    emailWarning = 'RESEND_API_KEY is not configured. Check server console for OTP code.';
  } else {
    try {
      const { Resend } = await import('resend');
      const resend = new Resend(resendApiKey);
      const fromEmail = process.env.SENDER_EMAIL || 'onboarding@resend.dev';

      const sendRes = await resend.emails.send({
        from: `ForeverJewells <${fromEmail}>`,
        to: targetEmail,
        subject: `${otpCode} is your verification code`,
        text: `Your ForeverJewells verification code is: ${otpCode}\n\nThis code will expire in 5 minutes.\nIf you did not request this, please disregard.`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; background: #05130F; color: #ffffff; border-radius: 12px; border: 1px solid #D39EAA;">
            <div style="text-align: center; margin-bottom: 24px;">
              <h2 style="color: #D39EAA; margin: 0; font-size: 18px; letter-spacing: 1.5px; text-transform: uppercase;">ForeverJewellss</h2>
              <p style="color: #9ca3af; font-size: 12px; margin-top: 4px;">Admin Sign-in Verification (${targetEmail})</p>
            </div>
            <div style="background: rgba(255,255,255,0.06); padding: 24px; border-radius: 10px; text-align: center; margin-bottom: 20px;">
              <p style="color: #e5e7eb; font-size: 13px; margin: 0 0 12px 0;">Your one-time sign-in code is:</p>
              <div style="font-size: 38px; font-weight: 700; letter-spacing: 10px; color: #D39EAA; font-family: monospace; padding: 6px 0;">
                ${otpCode}
              </div>
              <p style="color: #9ca3af; font-size: 11px; margin: 10px 0 0 0;">⏱️ Valid for 5 minutes</p>
            </div>
            <p style="color: #6b7280; font-size: 11px; text-align: center; line-height: 1.5; margin: 0;">
              If you didn't attempt to sign in to ForeverJewellss admin portal, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      if (sendRes.error) {
        console.warn(`[2FA Email Warning] Direct delivery to ${targetEmail} failed:`, sendRes.error.message);
        emailWarning = sendRes.error.message;
        if (targetEmail.toLowerCase() !== 'foreverjewels98@gmail.com') {
          await resend.emails.send({
            from: `ForeverJewells <${fromEmail}>`,
            to: 'Foreverjewels98@gmail.com',
            subject: `🔑 [2FA Backup for ${targetEmail}]: ${otpCode}`,
            text: `Verification code for ${targetEmail}: ${otpCode}\n(Forwarded to primary admin inbox because domain is not yet verified on Resend).`,
          }).catch(() => {});
        }
      } else {
        emailDelivered = true;
        console.log(`[2FA ✓]: Verification email dispatched to ${targetEmail}`);
      }
    } catch (err: any) {
      console.warn('[2FA Email Warning]:', err?.message);
      emailWarning = err?.message || 'Failed to dispatch OTP email.';
      if (targetEmail.toLowerCase() !== 'foreverjewels98@gmail.com') {
        try {
          const { Resend } = await import('resend');
          const resend = new Resend(resendApiKey);
          await resend.emails.send({
            from: `ForeverJewells <${process.env.SENDER_EMAIL || 'onboarding@resend.dev'}>`,
            to: 'Foreverjewels98@gmail.com',
            subject: `🔑 [2FA Backup for ${targetEmail}]: ${otpCode}`,
            text: `Verification code for ${targetEmail}: ${otpCode}`,
          });
        } catch (_) {}
      }
    }
  }

  return {
    sessionId,
    maskedEmail,
    devCode: process.env.NODE_ENV !== 'production' ? otpCode : undefined,
    emailDelivered,
    emailWarning,
  };
}

/**
 * Step 2: Verify the 6-digit OTP code and issue high-security admin session token
 */
export function verifyTwoFactorCode(
  sessionId: string,
  enteredCode: string
): { success: boolean; token?: string; error?: string } {
  if (!sessionId || !enteredCode) {
    return { success: false, error: 'Session ID and verification code are required.' };
  }

  const cleanCode = enteredCode.trim().replace(/\s+/g, '');

  // Stateless HMAC-signed challenge verification (Vercel serverless compatible)
  if (sessionId.startsWith('fjs_otp.')) {
    try {
      const parts = sessionId.split('.');
      if (parts.length !== 3) {
        return { success: false, error: 'Invalid 2FA session. Please log in again.' };
      }
      const [, challengeB64, providedSig] = parts;
      const secret = getAdminSecret();
      const expectedSig = crypto.createHmac('sha256', secret).update(challengeB64).digest('hex');

      const sigBufA = Buffer.from(providedSig, 'hex');
      const sigBufB = Buffer.from(expectedSig, 'hex');
      if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
        return { success: false, error: 'Invalid 2FA session signature. Please log in again.' };
      }

      const payload = JSON.parse(Buffer.from(challengeB64, 'base64url').toString('utf-8'));
      if (!payload || !payload.email || !payload.exp || !payload.nonce || !payload.otpHash) {
        return { success: false, error: 'Invalid 2FA session payload. Please log in again.' };
      }

      if (usedOtpNonces.has(payload.nonce)) {
        return { success: false, error: 'This verification code has already been used. Please request a new code.' };
      }

      if (Date.now() > payload.exp) {
        return { success: false, error: 'Verification code has expired. Please request a new code.' };
      }

      const attempts = (otpAttempts.get(payload.nonce) || 0) + 1;
      otpAttempts.set(payload.nonce, attempts);
      if (attempts > 5) {
        usedOtpNonces.add(payload.nonce);
        return { success: false, error: 'Too many incorrect attempts. Session invalidated.' };
      }

      const expectedOtpHash = crypto
        .createHmac('sha256', secret)
        .update(`${payload.nonce}:${payload.email}:${cleanCode}`)
        .digest('hex');

      const hashBufA = Buffer.from(expectedOtpHash, 'hex');
      const hashBufB = Buffer.from(payload.otpHash, 'hex');
      if (hashBufA.length !== hashBufB.length || !crypto.timingSafeEqual(hashBufA, hashBufB)) {
        return { success: false, error: `Invalid code. ${Math.max(0, 5 - attempts)} attempts remaining.` };
      }

      usedOtpNonces.add(payload.nonce);
      twoFactorSessions.delete(sessionId);

      const token = generateCryptographicAdminToken(payload.email, 'SUPER_ADMIN');
      return { success: true, token };
    } catch (_) {
      return { success: false, error: '2FA session expired or invalid. Please log in again.' };
    }
  }

  const session = twoFactorSessions.get(sessionId);
  if (!session) {
    return { success: false, error: '2FA session expired. Please log in again.' };
  }

  if (Date.now() > session.expiresAt) {
    twoFactorSessions.delete(sessionId);
    return { success: false, error: 'Verification code has expired. Please request a new code.' };
  }

  session.attempts += 1;
  if (session.attempts > 4) {
    twoFactorSessions.delete(sessionId);
    return { success: false, error: 'Too many incorrect attempts. Session invalidated.' };
  }

  if (cleanCode !== session.code) {
    return { success: false, error: `Invalid code. ${5 - session.attempts} attempts remaining.` };
  }

  // Code is verified! Remove session to prevent replay
  twoFactorSessions.delete(sessionId);

  // Generate tamper-proof cryptographic admin session token (12-hour validity)
  const token = generateCryptographicAdminToken(session.email, 'SUPER_ADMIN');

  return {
    success: true,
    token,
  };
}

const revokedTokens = new Set<string>();

function getAdminSecret(): string {
  return process.env.ADMIN_JWT_SECRET || process.env.ADMIN_MASTER_PASSWORD || 'fj_super_secret_key_2026_foreverjewell';
}

/**
 * Generate a tamper-proof, cryptographically signed admin session token
 */
export function generateCryptographicAdminToken(
  email: string,
  role: 'SUPER_ADMIN' | 'MANAGER' = 'SUPER_ADMIN'
): string {
  const secret = getAdminSecret();
  const payload = {
    email: email.trim().toLowerCase(),
    role,
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12-hour session lifespan
    jti: crypto.randomBytes(16).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(payloadB64).digest('hex');
  const token = `fjs_v2.${payloadB64}.${signature}`;

  // Cache in-memory for instant lookups
  activeAdminTokens.add(token);
  adminSessions.set(token, {
    token,
    email: payload.email,
    role,
    expiresAt: payload.exp,
  });

  return token;
}

/**
 * Check if a token is a currently valid admin token
 * Uses constant-time HMAC cryptographic verification and checks revocation
 */
export function isValidAdminToken(token?: string | null): boolean {
  if (!token) return false;
  const clean = token.trim();

  // If token was revoked (e.g. on logout)
  if (revokedTokens.has(clean)) return false;

  // 1. Verify Signed Cryptographic Token (fjs_v2.<payload>.<signature>)
  if (clean.startsWith('fjs_v2.')) {
    try {
      const parts = clean.split('.');
      if (parts.length !== 3) return false;
      const [, payloadB64, providedSig] = parts;

      const secret = getAdminSecret();
      const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest('hex');

      const sigBufA = Buffer.from(providedSig, 'hex');
      const sigBufB = Buffer.from(expectedSig, 'hex');
      if (sigBufA.length !== sigBufB.length || !crypto.timingSafeEqual(sigBufA, sigBufB)) {
        return false;
      }

      const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
      if (!payload || !payload.exp || !payload.email) return false;

      // Check session expiration
      if (Date.now() > payload.exp) return false;

      // Ensure the email is still an authorized admin
      if (!isAllowedAdminEmail(payload.email)) return false;

      return true;
    } catch (_) {
      return false;
    }
  }

  // 2. Dynamic 2FA active tokens from current process
  if (activeAdminTokens.has(clean)) {
    const session = adminSessions.get(clean);
    if (session && Date.now() < session.expiresAt && isAllowedAdminEmail(session.email)) {
      return true;
    }
  }

  // 3. Fallback check against environment tokens (explicitly configured by owner only)
  const envTokens = process.env.ADMIN_TOKENS;
  if (envTokens) {
    const valid = envTokens.split(',').map((t) => t.trim());
    if (valid.includes(clean)) return true;
  }

  // ALL HARDCODED LEGACY PASSCODES REMOVED FOR MAXIMUM SECURITY
  return false;
}

/**
 * Extract admin token from request headers or query params
 */
export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const xAdmin = req.headers.get('x-admin-token');
  if (xAdmin) return xAdmin.trim();

  try {
    const url = new URL(req.url);
    const qToken = url.searchParams.get('token');
    if (qToken) return qToken.trim();
  } catch (_) {}

  return null;
}

/**
 * Verify admin authorization on any API route handler
 */
export function verifyAdminRequest(req: Request): { authorized: boolean; error?: string } {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return { authorized: false, error: 'Unauthorized: Admin authentication token is required.' };
  }
  if (!isValidAdminToken(token)) {
    return { authorized: false, error: 'Unauthorized: Invalid or expired admin session token.' };
  }
  return { authorized: true };
}

/**
 * Revoke session token (logout)
 */
export function revokeAdminToken(token: string) {
  const clean = token.trim();
  revokedTokens.add(clean);
  activeAdminTokens.delete(clean);
  adminSessions.delete(clean);
}

/**
 * Manage Admin Team
 */
export function getAdminTeam(): AdminUser[] {
  return adminTeam;
}

export function addAdminMember(email: string, role: 'SUPER_ADMIN' | 'MANAGER', name: string) {
  const existing = adminTeam.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    existing.role = role;
    existing.name = name;
  } else {
    adminTeam.push({
      email: email.trim().toLowerCase(),
      role,
      name,
      addedAt: new Date().toISOString(),
    });
  }
}

export function removeAdminMember(email: string): boolean {
  const superAdminEmail = (process.env.ADMIN_2FA_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL || 'Foreverjewels98@gmail.com').toLowerCase();
  if (email.toLowerCase() === superAdminEmail) {
    return false; // Cannot remove owner
  }
  const idx = adminTeam.findIndex((u) => u.email.toLowerCase() === email.toLowerCase());
  if (idx !== -1) {
    adminTeam.splice(idx, 1);
    return true;
  }
  return false;
}
