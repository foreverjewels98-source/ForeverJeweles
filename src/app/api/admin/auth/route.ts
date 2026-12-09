import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

import {
  verifyMasterPassword,
  createTwoFactorChallenge,
  verifyTwoFactorCode,
  isValidAdminToken,
  revokeAdminToken,
  isIpLockedOut,
  recordFailedAttempt,
  resetFailedAttempts,
  getAdminTeam,
  addAdminMember,
  removeAdminMember,
  getAllowedAdminEmails,
  isAllowedAdminEmail,
} from '@/lib/adminAuth';

function getClientIp(req: Request): string {
  return (
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1'
  );
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);

    // Check for IP brute force lockout
    const lockout = isIpLockedOut(ip);
    if (lockout.locked) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many failed login attempts. This IP is locked out for ${lockout.remainingMinutes} minutes for security.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { action } = body;

    // ── ACTION 1: Step 1 Manual Email + Password Login & Send 2FA OTP ───
    if (action === 'login') {
      const { email, password } = body;

      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanPassword = String(password || '').trim();

      if (!cleanEmail || !cleanEmail.includes('@')) {
        return NextResponse.json(
          { success: false, error: 'A valid administrator email address is required.' },
          { status: 400 }
        );
      }

      if (!cleanPassword) {
        return NextResponse.json(
          { success: false, error: 'Master Admin Passcode is required.' },
          { status: 400 }
        );
      }

      const isEmailAuthorized = isAllowedAdminEmail(cleanEmail);
      const isPasswordValid = verifyMasterPassword(cleanPassword);

      // Zero-knowledge rejection: do not reveal whether email or password was wrong
      if (!isEmailAuthorized || !isPasswordValid) {
        const { attemptsLeft } = recordFailedAttempt(ip);
        return NextResponse.json(
          {
            success: false,
            error:
              attemptsLeft > 0
                ? `Invalid administrator email or master passcode. ${attemptsLeft} attempts remaining before temporary IP lockout.`
                : `Too many incorrect attempts. This IP has been locked out for 15 minutes for security.`,
          },
          { status: 401 }
        );
      }

      // Credentials verified! Reset IP attempt counters
      resetFailedAttempts(ip);

      // Create 2FA challenge and send OTP to this admin's email
      const challenge = await createTwoFactorChallenge(cleanEmail);

      return NextResponse.json({
        success: true,
        step: '2FA_REQUIRED',
        sessionId: challenge.sessionId,
        maskedEmail: challenge.maskedEmail,
        emailDelivered: challenge.emailDelivered,
        emailWarning: challenge.emailWarning,
        // In local development, also provide the code so you don't have to check email during quick tests
        devCode: challenge.devCode,
        message: challenge.emailDelivered
          ? `Security code dispatched to ${challenge.maskedEmail}`
          : `Email delivery blocked by mail provider; use local dev code or update RESEND_API_KEY.`,
      });
    }

    // ── ACTION 2: Step 2 Verify 2FA OTP Code ─────────────────────────────
    if (action === 'verify_2fa') {
      const { sessionId, code } = body;

      if (!sessionId || !code) {
        return NextResponse.json(
          { success: false, error: 'Session ID and verification code are required.' },
          { status: 400 }
        );
      }

      const result = verifyTwoFactorCode(sessionId, code);
      if (!result.success) {
        return NextResponse.json(
          { success: false, error: result.error || 'Verification code failed.' },
          { status: 401 }
        );
      }

      return NextResponse.json({
        success: true,
        token: result.token,
        role: 'SUPER_ADMIN',
        message: 'Admin identity verified successfully.',
      });
    }

    // ── ACTION 3: Logout ─────────────────────────────────────────────────
    if (action === 'logout') {
      const { token } = body;
      if (token) {
        revokeAdminToken(token);
      }
      return NextResponse.json({ success: true, message: 'Logged out successfully.' });
    }

    // ── ACTION 4: Team Management (Invite or Remove Admin) ───────────────
    if (action === 'add_admin') {
      const authHeader = req.headers.get('Authorization');
      const token = authHeader?.replace('Bearer ', '').trim();
      if (!isValidAdminToken(token)) {
        return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
      }

      const { email, role, name } = body;
      if (!email || !email.includes('@')) {
        return NextResponse.json({ success: false, error: 'Valid email is required.' }, { status: 400 });
      }

      addAdminMember(email, role || 'MANAGER', name || 'Admin Team Member');
      return NextResponse.json({
        success: true,
        team: getAdminTeam(),
        message: `Admin ${email} added successfully.`,
      });
    }

    if (action === 'remove_admin') {
      const authHeader = req.headers.get('Authorization');
      const token = authHeader?.replace('Bearer ', '').trim();
      if (!isValidAdminToken(token)) {
        return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
      }

      const { email } = body;
      const removed = removeAdminMember(email);
      if (!removed) {
        return NextResponse.json(
          { success: false, error: 'Cannot remove owner/super-admin account.' },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        team: getAdminTeam(),
        message: `Admin ${email} access revoked.`,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 });
  } catch (error: any) {
    console.error('Admin Auth API Error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Server error processing authentication.' },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const authHeader = req.headers.get('Authorization');
    const token = authHeader?.replace('Bearer ', '').trim();

    // Security: Never reveal admin team / emails to unauthenticated requests
    if (!token || !isValidAdminToken(token)) {
      return NextResponse.json(
        {
          success: false,
          authenticated: false,
          error: 'Session invalid or expired.',
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      authenticated: true,
      role: 'SUPER_ADMIN',
      team: getAdminTeam(),
      allowedEmails: getAllowedAdminEmails(),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 });
  }
}
