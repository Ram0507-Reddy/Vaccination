import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, updateDoc, increment, collection, addDoc, serverTimestamp } from 'firebase/firestore';

const getEnv = (key: string) => process.env[key] || '';

// --- Simple In-Memory Rate Limiter (IP-based) ---
const RATE_LIMIT_MS = 60 * 1000; // 1 minute window
const MAX_REQUESTS = 5; // Up to 5 requests per window
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const userData = rateLimitMap.get(ip);

  if (!userData || now > userData.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_MS });
    return false;
  }

  if (userData.count >= MAX_REQUESTS) return true;

  userData.count += 1;
  return false;
}


export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown';
    
    // ── Rate Limiting ────────────────────────────────────────────────────────
    if (isRateLimited(ip)) {
      return NextResponse.json({ success: false, error: 'Too many requests. Please try again in 1 minute.' }, { status: 429 });
    }

    const { patientId, patientName, email, mobile, vaccine, dose, nextDueDate, type } = await req.json();


    // ── SMS Quota Check ──────────────────────────────────────────────────────
    if (type === 'SMS' || type === 'BOTH') {
      const quotaRef = doc(db, 'system', 'sms_stats');
      const quotaSnap = await getDoc(quotaRef);
      if (!quotaSnap.exists()) {
        await setDoc(quotaRef, { current_count: 0, limit: 100 });
      } else if (quotaSnap.data().current_count >= 100) {
        await addDoc(collection(db, 'delivery_logs'), {
          patientId, timestamp: serverTimestamp(), type: 'SMS',
          status: 'FAILED', errorMessage: 'SMS Quota Reached (100/100)', provider: 'Twilio',
        });
        if (type === 'SMS') {
          return NextResponse.json({ success: false, error: 'SMS Quota Reached' }, { status: 403 });
        }
      }
    }

    const results: { email: string | null; sms: string | null } = { email: null, sms: null };

    // ── Gmail Email ──────────────────────────────────────────────────────────
    if (type === 'EMAIL' || type === 'BOTH') {
      const emailUser = getEnv('EMAIL_USER') || getEnv('SMTP_USER');
      const emailPass = getEnv('EMAIL_PASS') || getEnv('SMTP_PASS');
      const emailService = getEnv('EMAIL_SERVICE') || 'gmail';

      if (!emailUser || !emailPass) {
        // No credentials configured — log as mock
        console.log(`[MOCK EMAIL] To: ${email} | Vaccine: ${vaccine} Dose ${dose}`);
        await addDoc(collection(db, 'delivery_logs'), {
          patientId, timestamp: serverTimestamp(), type: 'EMAIL',
          status: 'SENT', provider: 'MOCK_SMTP',
        });
        results.email = 'SENT (MOCK)';
      } else {
        try {
          const transporter = nodemailer.createTransport({
            service: emailService, // 'gmail' auto-sets host/port
            auth: { user: emailUser, pass: emailPass },
          });

          await transporter.sendMail({
            from: `"COVAX Portal" <${emailUser}>`,
            to: email,
            subject: `✅ COVAX: ${vaccine} Dose ${dose} Confirmed`,
            html: `
              <div style="font-family:sans-serif;max-width:520px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
                <div style="background:linear-gradient(135deg,#1d4ed8,#10b981);padding:28px 32px;">
                  <h1 style="color:#fff;margin:0;font-size:22px;">COVAX Vaccination Portal</h1>
                  <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;">Official Dose Confirmation</p>
                </div>
                <div style="padding:28px 32px;">
                  <p style="color:#374151;">Hello <strong>${patientName}</strong>,</p>
                  <p style="color:#374151;">Your vaccination has been successfully recorded.</p>
                  <div style="background:#f0fdf4;border-left:4px solid #10b981;border-radius:8px;padding:16px;margin:20px 0;">
                    <p style="margin:4px 0;color:#065f46;"><strong>💉 Vaccine:</strong> ${vaccine}</p>
                    <p style="margin:4px 0;color:#065f46;"><strong>📋 Dose Number:</strong> ${dose}</p>
                    <p style="margin:4px 0;color:#065f46;"><strong>📅 Next Due:</strong> ${nextDueDate || 'N/A'}</p>
                  </div>
                  <p style="color:#6b7280;font-size:13px;margin-top:24px;">Keep this record safe. Contact us at <a href="mailto:shriramcodeorg@gmail.com">shriramcodeorg@gmail.com</a> for support.</p>
                </div>
              </div>
            `,
          });

          await addDoc(collection(db, 'delivery_logs'), {
            patientId, timestamp: serverTimestamp(), type: 'EMAIL',
            status: 'SENT', provider: 'Gmail',
          });
          results.email = 'SENT';
        } catch (err: any) {
          await addDoc(collection(db, 'delivery_logs'), {
            patientId, timestamp: serverTimestamp(), type: 'EMAIL',
            status: 'FAILED', errorMessage: err.message, provider: 'Gmail',
          });
          results.email = 'FAILED';
          console.error('[EMAIL ERROR]', err.message);
        }
      }
    }

    // ── Twilio SMS (skipped if no credentials) ───────────────────────────────
    if (type === 'SMS' || type === 'BOTH') {
      const twilioSid = getEnv('TWILIO_ACCOUNT_SID');
      const twilioToken = getEnv('TWILIO_AUTH_TOKEN');
      const twilioFrom = getEnv('TWILIO_PHONE_NUMBER');

      if (!twilioSid || !twilioToken || !twilioFrom) {
        // Twilio not configured yet — log as pending
        console.log(`[TWILIO PENDING] SMS to ${mobile} — credentials not yet configured.`);
        await addDoc(collection(db, 'delivery_logs'), {
          patientId, timestamp: serverTimestamp(), type: 'SMS',
          status: 'PENDING', provider: 'Twilio', errorMessage: 'Credentials not configured',
        });
        results.sms = 'PENDING (Twilio not configured)';
      } else {
        // Twilio credentials present — send real SMS
        const quotaSnap = await getDoc(doc(db, 'system', 'sms_stats'));
        if (quotaSnap.exists() && quotaSnap.data().current_count < 100) {
          try {
            const twilio = (await import('twilio')).default;
            const client = twilio(twilioSid, twilioToken);
            await client.messages.create({
              body: `COVAX: Hello ${patientName}, Dose ${dose} of ${vaccine} confirmed. Next due: ${nextDueDate}`,
              from: twilioFrom,
              to: mobile,
            });
            await updateDoc(doc(db, 'system', 'sms_stats'), { current_count: increment(1) });
            await addDoc(collection(db, 'delivery_logs'), {
              patientId, timestamp: serverTimestamp(), type: 'SMS',
              status: 'SENT', provider: 'Twilio',
            });
            results.sms = 'SENT';
          } catch (err: any) {
            await addDoc(collection(db, 'delivery_logs'), {
              patientId, timestamp: serverTimestamp(), type: 'SMS',
              status: 'FAILED', errorMessage: err.message, provider: 'Twilio',
            });
            results.sms = 'FAILED';
          }
        }
      }
    }

    return NextResponse.json({ success: true, results });
  } catch (error: any) {
    console.error('Notification API error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
