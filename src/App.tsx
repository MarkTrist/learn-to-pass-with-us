import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  AlertCircle,
  User,
  Users,
  Settings,
  LogOut,
  Send,
  ShieldCheck,
  Car,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  MapPin,
  Eye,
  EyeOff,
  ExternalLink,
  Upload,
  X,
  Lock,
  CalendarDays,
  Fingerprint,
  KeyRound,
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from 'firebase/firestore';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
} from 'firebase/auth';

// ============================================================================
// FIREBASE INITIALIZATION
// ============================================================================
const readEnv = (key) => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      return import.meta.env[key];
    }
  } catch {
    // ignore if unavailable
  }
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      return process.env[key];
    }
  } catch {
    // ignore
  }
  return '';
};

const firebaseConfig = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY'),
  authDomain:
    readEnv('VITE_FIREBASE_AUTH_DOMAIN') || 'learn-2-pass-with-us.firebaseapp.com',
  projectId: readEnv('VITE_FIREBASE_PROJECT_ID') || 'learn-2-pass-with-us',
  storageBucket:
    readEnv('VITE_FIREBASE_STORAGE_BUCKET') || 'learn-2-pass-with-us.appspot.com',
  messagingSenderId:
    readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') || '123456789012',
  appId:
    readEnv('VITE_FIREBASE_APP_ID') || '1:123456789012:web:abcdef1234567890',
};

const hasFirebaseKey = Boolean(firebaseConfig.apiKey);

const app = hasFirebaseKey
  ? getApps().length === 0
    ? initializeApp(firebaseConfig)
    : getApps()[0]
  : null;
const db = app ? getFirestore(app) : null;
const auth = app ? getAuth(app) : null;

// ============================================================================
// CONSTANTS, SYLLABUS & DEFAULT TERMS
// ============================================================================
const DEFAULT_ROTA_CALENDAR_ID =
  'b000018a5ca457877c10e7df7e3aa29c641736b1ef685c303efbe74fd9b46c46@group.calendar.google.com';

const COVERED_POSTCODES = [
  'PO18',
  'PO19',
  'PO20',
  'PO21',
  'PO22',
  'BN16',
  'BN17',
  'BN18',
  'GU28',
  'GU29',
];

const DEFAULT_TERMS_TEXT = `LEARN TO PASS WITH US — PUPIL TERMS & CONDITIONS

1. DRIVING LICENCE & EYESIGHT REQUIREMENTS
- You must hold a valid UK Provisional (or Full) Driving Licence and present your photocard at the start of your first lesson, alongside a valid DVLA Licence Check Code (generated at gov.uk/view-driving-licence).
- You must be able to read a standard UK number plate from 20 metres (wearing glasses or contact lenses if required). If you fail the eyesight check on the day, the lesson cannot proceed and remains chargeable.

2. LESSON BOOKINGS, PUNCTUALITY & TRAVEL BUFFERS
- Standard lessons are available in 1-hour, 1.5-hour, or 2-hour sessions.
- Your instructor will wait up to 15 minutes from the scheduled start time at your agreed pick-up address. After 15 minutes without contact, the lesson will be treated as a late cancellation and charged in full.

3. PAYMENTS, BLOCK BOOKINGS & 48-HOUR LATE CANCELLATION POLICY
- Lessons may be paid online at the time of booking (Card, Apple Pay, or Google Pay via Stripe) or by cash at the start of the lesson.
- If a lesson is NOT paid online at the time of booking, it is automatically assumed the lesson will be paid by cash at the start of that lesson.
- A minimum of 48 hours' notice is required to cancel or reschedule any driving lesson.
- If you cancel a lesson within 48 hours of its scheduled start time:
  • Online-paid lessons are non-refundable and the fee is retained in full.
  • Cash lessons cancelled within 48 hours remain chargeable in full: payment for the late-cancelled lesson will be expected at the start of your next lesson alongside that lesson's fee (so you will effectively pay for 2 lessons at the start of your next session).
- 10-hour block bookings are valid for 6 months from the date of purchase and are non-refundable once lessons have commenced.

4. USE OF INSTRUCTOR VEHICLE FOR PRACTICAL DRIVING TESTS
- Use of the driving school car for your DVSA Practical Driving Test is subject to your instructor confirming you have reached a safe, test-ready standard. Your instructor reserves the right to withhold the vehicle if driving is deemed unsafe.

5. CONDUCT & ZERO-TOLERANCE POLICY
- You must not be under the influence of alcohol, illegal drugs, or drowsiness-inducing medication. If your instructor suspects impairment, the lesson will be terminated immediately and charged in full.`;

const DVSA_SYLLABUS_TOPICS = [
  {
    category: 'Basic Skills',
    items: [
      { id: 'cockpit', title: 'Cockpit Drill & Safety Checks' },
      { id: 'move_off', title: 'Move Off Safely' },
      { id: 'stop_safely', title: 'Stop Safely' },
      { id: 'changing_gear', title: 'Changing Gear' },
      { id: 'mspsl', title: 'MSPSL Routine' },
      { id: 'steering', title: 'Steering' },
      { id: 'clutch_control', title: 'Clutch Control' },
    ],
  },
  {
    category: 'Junctions',
    items: [
      { id: 'turn_left', title: 'Turn Left / Emerge Left' },
      { id: 'turn_right', title: 'Turn Right / Emerge Right' },
      { id: 'crossroads', title: 'Crossroads' },
      { id: 'approaching', title: 'Approaching' },
      { id: 'roundabouts', title: 'Roundabouts' },
      { id: 'traffic_lights', title: 'Traffic Lights' },
    ],
  },
  {
    category: 'Manoeuvres',
    items: [
      { id: 'turn_in_road', title: 'Turn In The Road' },
      { id: 'pull_up_right', title: 'Pull Up On The Right' },
      { id: 'left_reverse', title: 'Left Reverse' },
      { id: 'parallel_park', title: 'Reverse Parallel Park' },
      { id: 'bay_park_forward', title: 'Bay Park Forward' },
      { id: 'emergency_stop', title: 'Emergency Stop' },
      { id: 'bay_park_reverse', title: 'Bay Park Reverse' },
    ],
  },
  {
    category: 'Road Use',
    items: [
      { id: 'anticipation_hazards', title: 'Anticipation Of Hazards' },
      { id: 'following_distance', title: 'Following Distance' },
      { id: 'overtaking_lada', title: 'Overtaking / LADA' },
      { id: 'join_leave_dual', title: 'Join / Leave Dual Carriageway' },
      { id: 'rural_roads', title: 'Rural Roads' },
      { id: 'pedestrian_crossings', title: 'Pedestrian Crossings' },
      { id: 'clearance_obstructions', title: 'Clearance of Obstructions' },
      { id: 'traffic_lane_position', title: 'Traffic Lane Position' },
      { id: 'meeting_traffic', title: 'Meeting Traffic' },
      { id: 'use_of_speed', title: 'Use of Speed' },
    ],
  },
  {
    category: 'Other',
    items: [
      { id: 'show_me_tell_me', title: 'Show Me Tell Me Questions' },
      { id: 'show_me_on_move', title: 'Show Me On The Move' },
      { id: 'sat_nav_drive', title: 'Sat Nav Drive' },
      { id: 'dual_carriageway', title: 'Dual Carriageway' },
    ],
  },
];

// ============================================================================
// UTILITY, PRICING & BIOMETRIC WEBAUTHN HELPERS
// ============================================================================
function getLessonPriceForDuration({
  durationMinutes = 60,
  pupil = null,
  schoolSettings = {},
}) {
  const default1h = Number(schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38);
  const rate1h =
    pupil?.customRate1h !== undefined && pupil?.customRate1h !== ''
      ? Number(pupil.customRate1h)
      : pupil?.hourlyRate !== undefined &&
        pupil?.hourlyRate !== '' &&
        Number(pupil.hourlyRate) !== Number(schoolSettings.hourlyRate ?? 38)
      ? Number(pupil.hourlyRate)
      : default1h;

  const rate15h =
    pupil?.customRate15h !== undefined && pupil?.customRate15h !== ''
      ? Number(pupil.customRate15h)
      : schoolSettings.rate15h !== undefined && schoolSettings.rate15h !== ''
      ? Number(schoolSettings.rate15h)
      : Math.round(rate1h * 1.5 * 100) / 100;

  const rate2h =
    pupil?.customRate2h !== undefined && pupil?.customRate2h !== ''
      ? Number(pupil.customRate2h)
      : schoolSettings.rate2h !== undefined && schoolSettings.rate2h !== ''
      ? Number(schoolSettings.rate2h)
      : Math.round(rate1h * 2 * 100) / 100;

  if (durationMinutes === 60) return Math.round(rate1h * 100) / 100;
  if (durationMinutes === 90) return Math.round(rate15h * 100) / 100;
  if (durationMinutes === 120) return Math.round(rate2h * 100) / 100;
  return Math.round(rate1h * (durationMinutes / 60) * 100) / 100;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toLocalDateStr(dateObj) {
  return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(
    dateObj.getDate()
  )}`;
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return toLocalDateStr(dt);
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function timeToMinutes(tStr) {
  if (!tStr || typeof tStr !== 'string') return 0;
  const [h, m] = tStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(mins) {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function formatDurationLabel(mins) {
  const hrs = mins / 60;
  return `${hrs % 1 === 0 ? hrs.toFixed(0) : hrs.toFixed(1)} hr${
    hrs === 1 ? '' : 's'
  }`;
}

function isPostcodeCovered(addressOrPostcode = '') {
  const upper = String(addressOrPostcode).toUpperCase().trim();
  if (!upper) return false;
  return COVERED_POSTCODES.some(
    (prefix) =>
      upper === prefix ||
      upper.startsWith(prefix + ' ') ||
      upper.includes(prefix)
  );
}

function hoursUntilLesson(dateStr, startTime) {
  if (!dateStr || !startTime) return 999;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  const lessonStart = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0);
  return (lessonStart.getTime() - Date.now()) / (1000 * 60 * 60);
}

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Array(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    '='
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function enrollDeviceBiometric(user) {
  if (
    typeof window === 'undefined' ||
    !window.PublicKeyCredential ||
    !navigator.credentials
  ) {
    throw new Error('Biometrics / Passkeys are not supported on this browser.');
  }
  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);
  const userIdBytes = new TextEncoder().encode(
    `${user.role}:${user.email || user.id}`
  );

  const credential = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'Learn To Pass With Us' },
      user: {
        id: userIdBytes,
        name: user.email || user.name || 'user@learntopasswithus',
        displayName: user.name || 'Portal User',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60000,
    },
  });

  if (!credential) {
    throw new Error('Biometric setup was cancelled.');
  }

  const credentialId = bufferToBase64Url(credential.rawId);
  localStorage.setItem(
    'ltpwu_biometric_profile',
    JSON.stringify({
      credentialId,
      userId: user.id,
      role: user.role,
      email: (user.email || '').toLowerCase(),
      name: user.name,
    })
  );
  return credentialId;
}

// Parse .ics text into normalized shift/event objects
function parseIcsEvents(icsText) {
  if (!icsText || typeof icsText !== 'string') return [];
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const events = [];
  let current = null;

  const parseIcsDateTime = (rawVal) => {
    const val = rawVal.split(':').pop().trim();
    const dtMatch = val.match(
      /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/
    );
    if (dtMatch) {
      const [, y, mo, d, h, mi, s, zFlag] = dtMatch;
      const dateObj = zFlag
        ? new Date(
            Date.UTC(
              Number(y),
              Number(mo) - 1,
              Number(d),
              Number(h),
              Number(mi),
              Number(s)
            )
          )
        : new Date(
            Number(y),
            Number(mo) - 1,
            Number(d),
            Number(h),
            Number(mi),
            Number(s)
          );
      return {
        dateStr: toLocalDateStr(dateObj),
        minutes: dateObj.getHours() * 60 + dateObj.getMinutes(),
        allDay: false,
      };
    }
    const dMatch = val.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (dMatch) {
      const [, y, mo, d] = dMatch;
      return {
        dateStr: `${y}-${mo}-${d}`,
        minutes: 0,
        allDay: true,
      };
    }
    return null;
  };

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {};
    } else if (line === 'END:VEVENT' && current) {
      if (current.start) {
        const title = current.summary || 'Work Shift';
        const isRestDay = /rest\s*day|day\s*off|holiday/i.test(title);
        if (!isRestDay) {
          events.push({
            id:
              current.uid ||
              `ics-${current.start.dateStr}-${current.start.minutes}-${Math.random()
                .toString(36)
                .slice(2, 7)}`,
            title,
            date: current.start.dateStr,
            startMinutes: current.start.allDay ? 0 : current.start.minutes,
            endMinutes: current.start.allDay
              ? 24 * 60
              : current.end
              ? Math.max(current.start.minutes + 30, current.end.minutes)
              : current.start.minutes + 480,
            allDay: Boolean(current.start.allDay),
            source: 'connecteam-ics',
          });
        }
      }
      current = null;
    } else if (current) {
      if (line.startsWith('SUMMARY')) {
        current.summary = line
          .substring(line.indexOf(':') + 1)
          .replace(/\\,/g, ',')
          .replace(/\\;/g, ';')
          .replace(/\\n/gi, ' ')
          .trim();
      } else if (line.startsWith('UID')) {
        current.uid = line.substring(line.indexOf(':') + 1).trim();
      } else if (line.startsWith('DTSTART')) {
        current.start = parseIcsDateTime(line);
      } else if (line.startsWith('DTEND')) {
        current.end = parseIcsDateTime(line);
      }
    }
  }
  return events;
}

// ============================================================================
// SLOT AVAILABILITY ENGINE (Respects Lessons, Work Shifts + 1hr Buffers, Blocks)
// ============================================================================
function computeSlotAvailability({
  dateStr,
  durationMinutes = 60,
  lessons = [],
  rotaEvents = [],
  unavailability = [],
  workingHours = { start: '08:00', end: '20:00', enabledDays: [1, 2, 3, 4, 5, 6] },
}) {
  if (!dateStr) return [];
  const [y, m, d] = dateStr.split('-').map(Number);
  const dayObj = new Date(y, (m || 1) - 1, d || 1);
  const dayOfWeek = dayObj.getDay();

  const enabledDays = Array.isArray(workingHours?.enabledDays)
    ? workingHours.enabledDays
    : [1, 2, 3, 4, 5, 6];

  if (!enabledDays.includes(dayOfWeek)) {
    return [];
  }

  const dayStartMins = timeToMinutes(workingHours?.start || '08:00');
  const dayEndMins = timeToMinutes(workingHours?.end || '20:00');
  const todayStr = toLocalDateStr(new Date());
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const blockedIntervals = [];

  // 1. Existing active driving lessons (+ 15 min travel buffer after)
  const sameDayLessons = lessons.filter(
    (l) =>
      l.date === dateStr &&
      l.status !== 'cancelled' &&
      l.status !== 'declined'
  );
  sameDayLessons.forEach((l) => {
    const lStart = timeToMinutes(l.startTime);
    const lDur = Number(l.durationMinutes || 60);
    blockedIntervals.push({
      start: lStart - 15,
      end: lStart + lDur + 15,
      reason: 'Booked lesson',
    });
  });

  // 2. Connecteam / Work Rota shifts (+ 60 min commute buffer before & after)
  const sameDayShifts = rotaEvents.filter((r) => {
    if (!r || r.date !== dateStr) return false;
    if (/rest\s*day|day\s*off/i.test(r.title || '')) return false;
    return true;
  });
  sameDayShifts.forEach((r) => {
    if (r.allDay) {
      blockedIntervals.push({
        start: 0,
        end: 24 * 60,
        reason: `Working (${r.title || 'Shift'})`,
      });
    } else {
      const sStart = Number(r.startMinutes ?? 0);
      const sEnd = Number(r.endMinutes ?? sStart + 60);
      blockedIntervals.push({
        start: Math.max(0, sStart - 60),
        end: Math.min(24 * 60, sEnd + 60),
        reason: `Working (${r.title || 'Shift'})`,
      });
    }
  });

  // 3. Personal unavailability blocks (+ 60 min buffer before & after timed blocks)
  unavailability
    .filter((u) => u.date === dateStr)
    .forEach((u) => {
      if (u.allDay) {
        blockedIntervals.push({
          start: 0,
          end: 24 * 60,
          reason: u.reason || 'Unavailable',
        });
      } else {
        const uStart = timeToMinutes(u.startTime || '09:00');
        const uEnd = timeToMinutes(u.endTime || '17:00');
        blockedIntervals.push({
          start: Math.max(0, uStart - 60),
          end: Math.min(24 * 60, uEnd + 60),
          reason: u.reason || 'Unavailable',
        });
      }
    });

  const slots = [];
  for (
    let start = dayStartMins;
    start + durationMinutes <= dayEndMins;
    start += 30
  ) {
    const end = start + durationMinutes;

    if (dateStr < todayStr || (dateStr === todayStr && start <= nowMinutes + 60)) {
      continue;
    }

    const conflict = blockedIntervals.find(
      (b) => start < b.end && end > b.start
    );

    slots.push({
      startTime: minutesToTime(start),
      endTime: minutesToTime(end),
      available: !conflict,
      conflictReason: conflict ? conflict.reason : '',
    });
  }

  return slots;
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Enforce crisp light-mode form inputs even on dark-mode OS/browsers
  useEffect(() => {
    const styleId = 'ltpwu-force-light-inputs';
    if (!document.getElementById(styleId)) {
      const styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.textContent = `
        :root, html, body {
          color-scheme: light !important;
        }
        input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),
        select,
        textarea {
          background-color: #ffffff !important;
          color: #0f172a !important;
          color-scheme: light !important;
        }
        input[type="checkbox"],
        input[type="radio"] {
          accent-color: #2563eb !important;
          color-scheme: light !important;
        }
      `;
      document.head.appendChild(styleEl);
    }
  }, []);

  // Auth & User State
  const [dbReady, setDbReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  // Top-level Auth Screen: 'signin' | 'signup'
  const [authScreen, setAuthScreen] = useState('signin');
  // Sign-In Method: 'password' | 'pin' | 'biometrics'
  const [signInMethod, setSignInMethod] = useState('password');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [signInPin, setSignInPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);

  // Sign-Up Role: 'pupil' | 'instructor'
  const [signUpRole, setSignUpRole] = useState('pupil');

  // Pupil Sign-Up Fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPostcode, setRegPostcode] = useState('PO19');
  const [regTransmission, setRegTransmission] = useState('Manual');
  const [regPassword, setRegPassword] = useState('');
  const [regPin, setRegPin] = useState('');

  // Instructor Sign-Up Fields
  const [instRegName, setInstRegName] = useState('');
  const [instRegEmail, setInstRegEmail] = useState('');
  const [instRegAdiNumber, setInstRegAdiNumber] = useState('');
  const [instRegPassword, setInstRegPassword] = useState('');
  const [instRegPin, setInstRegPin] = useState('');

  // Pupil Onboarding Wizard State (Steps 1, 2, 3)
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [obLicenceNumber, setObLicenceNumber] = useState('');
  const [obLicenceExpiry, setObLicenceExpiry] = useState('');
  const [obWearsGlasses, setObWearsGlasses] = useState(false);
  const [obCheckCode, setObCheckCode] = useState('');
  const [obAgreedTerms, setObAgreedTerms] = useState(false);

  // Firestore Collections State
  const [pupils, setPupils] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [rotaEvents, setRotaEvents] = useState([]);
  const [unavailability, setUnavailability] = useState([]);
  const [messages, setMessages] = useState([]);
  const [schoolSettings, setSchoolSettings] = useState({
    hourlyRate: 38,
    rate1h: 38,
    rate15h: 57,
    rate2h: 76,
    block10Rate: 360,
    rotaUrl: `https://calendar.google.com/calendar/ical/${encodeURIComponent(
      DEFAULT_ROTA_CALENDAR_ID
    )}/public/basic.ics`,
    termsText: DEFAULT_TERMS_TEXT,
    workingHours: {
      start: '08:00',
      end: '20:00',
      enabledDays: [1, 2, 3, 4, 5, 6],
    },
    stripeLinks: {
      h1: '',
      h15: '',
      h2: '',
      block10: '',
    },
  });

  // Navigation Tabs
  const [instructorTab, setInstructorTab] = useState('home');
  const [pupilTab, setPupilTab] = useState('book');

  // Toast Notification
  const [toast, setToast] = useState(null);
  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  // ============================================================================
  // FIREBASE ANONYMOUS AUTH & REAL-TIME LISTENERS
  // ============================================================================
  useEffect(() => {
    if (!hasFirebaseKey || !auth) {
      setDbReady(true);
      return;
    }
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        try {
          await signInAnonymously(auth);
        } catch (err) {
          console.warn('Firebase anonymous auth fallback:', err?.message || err);
        } finally {
          setDbReady(true);
        }
      } else {
        setDbReady(true);
      }
    });
    return () => unsubAuth();
  }, []);

  // Restore saved session from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ltpwu_session_user');
      if (saved) {
        setCurrentUser(JSON.parse(saved));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Handle Stripe Checkout return query params (?payment=success&lessonIds=...)
  useEffect(() => {
    if (!dbReady || !db) return;
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = params.get('payment');
    const lessonIdsParam = params.get('lessonIds');
    if (paymentStatus === 'success' && lessonIdsParam) {
      const ids = lessonIdsParam.split(',').filter(Boolean);
      Promise.all(
        ids.map((id) =>
          updateDoc(doc(db, 'lessons', id), {
            paid: true,
            paymentMethod: 'stripe_online',
            paymentStatus: 'Paid Online (Stripe)',
          }).catch(() => {})
        )
      ).then(() => {
        showToast('Online payment confirmed! Your lesson is marked Paid Online.');
        window.history.replaceState({}, document.title, window.location.pathname);
      });
    } else if (paymentStatus === 'cancelled') {
      showToast(
        'Online checkout was cancelled. Your slot is reserved as Pay Cash on Lesson.',
        'info'
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [dbReady]);

  // Subscribe to Firestore collections (runs whenever db is initialized)
  useEffect(() => {
    if (!dbReady || !db) return;

    const unsubPupils = onSnapshot(collection(db, 'pupils'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setPupils(list);
      setCurrentUser((prev) => {
        if (prev?.role === 'pupil') {
          const fresh = list.find((p) => p.id === prev.id);
          if (fresh) {
            const merged = { ...fresh, role: 'pupil' };
            localStorage.setItem('ltpwu_session_user', JSON.stringify(merged));
            return merged;
          }
        }
        return prev;
      });
    });

    const unsubInstructors = onSnapshot(collection(db, 'instructors'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setInstructors(list);
      setCurrentUser((prev) => {
        if (prev?.role === 'instructor') {
          const fresh = list.find((i) => i.id === prev.id);
          if (fresh) {
            const merged = { ...fresh, role: 'instructor' };
            localStorage.setItem('ltpwu_session_user', JSON.stringify(merged));
            return merged;
          }
        }
        return prev;
      });
    });

    const unsubLessons = onSnapshot(collection(db, 'lessons'), (snap) => {
      setLessons(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubRota = onSnapshot(collection(db, 'rotaEvents'), (snap) => {
      setRotaEvents(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ...data,
            startMinutes: Number(data.startMinutes ?? 0),
            endMinutes: Number(data.endMinutes ?? 0),
          };
        })
      );
    });

    const unsubUnavail = onSnapshot(collection(db, 'unavailability'), (snap) => {
      setUnavailability(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubMessages = onSnapshot(collection(db, 'messages'), (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'schoolConfig'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const base1h = Number(data.rate1h ?? data.hourlyRate ?? 38);
          setSchoolSettings((prev) => ({
            ...prev,
            ...data,
            hourlyRate: base1h,
            rate1h: base1h,
            rate15h:
              data.rate15h !== undefined && data.rate15h !== ''
                ? Number(data.rate15h)
                : Math.round(base1h * 1.5 * 100) / 100,
            rate2h:
              data.rate2h !== undefined && data.rate2h !== ''
                ? Number(data.rate2h)
                : Math.round(base1h * 2 * 100) / 100,
          }));
        }
      }
    );

    return () => {
      unsubPupils();
      unsubInstructors();
      unsubLessons();
      unsubRota();
      unsubUnavail();
      unsubMessages();
      unsubSettings();
    };
  }, [dbReady]);

  // ============================================================================
  // ROTA SYNC HELPER
  // ============================================================================
  const syncRotaFromUrl = async (urlOverride, silent = false) => {
    let targetUrl = (urlOverride || schoolSettings.rotaUrl || '').trim();
    if (!targetUrl) {
      if (!silent) showToast('Please enter your Connecteam / Google Calendar .ics URL first.', 'error');
      return;
    }

    if (!targetUrl.startsWith('http') && targetUrl.includes('@')) {
      targetUrl = `https://calendar.google.com/calendar/ical/${encodeURIComponent(
        targetUrl
      )}/public/basic.ics`;
    }

    try {
      let icsText = '';
      let proxyErrorMsg = '';

      // 1. Try Vercel serverless proxy (/api/sync-rota)
      try {
        const proxyRes = await fetch('/api/sync-rota', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: targetUrl }),
        });
        if (proxyRes.ok) {
          icsText = await proxyRes.text();
        } else {
          const errJson = await proxyRes.json().catch(() => ({}));
          proxyErrorMsg = errJson?.error || `HTTP ${proxyRes.status}`;
        }
      } catch {
        // Fallback below when testing outside Vercel
      }

      // 2. Fallback to AllOrigins CORS proxy if /api/sync-rota is not reachable
      if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
        try {
          const corsRes = await fetch(
            `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`
          );
          if (corsRes.ok) {
            icsText = await corsRes.text();
          }
        } catch {
          // ignore
        }
      }

      // 3. Direct fetch fallback
      if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
        try {
          const directRes = await fetch(targetUrl);
          if (directRes.ok) {
            icsText = await directRes.text();
          }
        } catch {
          // ignore
        }
      }

      if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
        if (!silent) {
          showToast(
            proxyErrorMsg ||
              'Could not read calendar feed. Make sure you pasted the Secret/Public iCal (.ics) address from Google Calendar or Connecteam.',
            'error'
          );
        }
        return;
      }

      const parsed = parseIcsEvents(icsText);
      if (db) {
        await Promise.all(
          parsed.map((ev) =>
            setDoc(
              doc(db, 'rotaEvents', ev.id.replace(/[^a-zA-Z0-9_-]/g, '_')),
              ev
            )
          )
        );
      } else {
        setRotaEvents(parsed);
      }

      if (!silent) {
        showToast(`Synced ${parsed.length} shift(s) from your work rota.`);
      }
    } catch (err) {
      if (!silent) {
        console.warn('Rota sync failed:', err?.message || err);
        showToast(`Rota sync failed: ${err?.message || 'Network error'}`, 'error');
      }
    }
  };

  // ============================================================================
  // UNIFIED SIGN IN (Password, 4-Digit PIN, or Biometrics) & SIGN UP
  // ============================================================================
  const completeUserSession = (userObj, role, welcomeMsg) => {
    const sessionUser = { ...userObj, role };
    setCurrentUser(sessionUser);
    localStorage.setItem('ltpwu_session_user', JSON.stringify(sessionUser));
    setSignInPassword('');
    setSignInPin('');
    if (welcomeMsg) showToast(welcomeMsg);
  };

  const handleUnifiedSignIn = (e) => {
    e.preventDefault();
    const cleanEmail = signInEmail.trim().toLowerCase();

    if (signInMethod === 'password') {
      if (!cleanEmail || !signInPassword) {
        showToast('Please enter your email address and password.', 'error');
        return;
      }

      const matchedInstructor = instructors.find(
        (i) => (i.email || '').trim().toLowerCase() === cleanEmail
      );
      if (matchedInstructor) {
        if (matchedInstructor.password !== signInPassword) {
          showToast('Incorrect password. Please try again.', 'error');
          return;
        }
        completeUserSession(
          matchedInstructor,
          'instructor',
          `Welcome back, ${matchedInstructor.name}!`
        );
        return;
      }

      const matchedPupil = pupils.find(
        (p) => (p.email || '').trim().toLowerCase() === cleanEmail
      );
      if (!matchedPupil) {
        showToast(
          'No account found with that email address. Please sign up first.',
          'error'
        );
        return;
      }
      if (matchedPupil.password && matchedPupil.password !== signInPassword) {
        showToast('Incorrect password. Please try again.', 'error');
        return;
      }
      completeUserSession(
        matchedPupil,
        'pupil',
        `Welcome back, ${matchedPupil.name}!`
      );
      return;
    }

    if (signInMethod === 'pin') {
      const cleanPin = signInPin.trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        showToast('Please enter your 4-digit PIN.', 'error');
        return;
      }

      const instMatches = instructors.filter((i) => {
        const emailOk =
          !cleanEmail || (i.email || '').trim().toLowerCase() === cleanEmail;
        return emailOk && String(i.pin || '') === cleanPin;
      });
      const pupilMatches = pupils.filter((p) => {
        const emailOk =
          !cleanEmail || (p.email || '').trim().toLowerCase() === cleanEmail;
        return emailOk && String(p.pin || '') === cleanPin;
      });

      const totalMatches = instMatches.length + pupilMatches.length;
      if (totalMatches === 0) {
        showToast(
          'No account matched that 4-digit PIN. Check your email or PIN.',
          'error'
        );
        return;
      }
      if (totalMatches > 1 && !cleanEmail) {
        showToast(
          'More than one user has that PIN — enter your email address above as well.',
          'info'
        );
        return;
      }

      if (instMatches.length === 1) {
        completeUserSession(
          instMatches[0],
          'instructor',
          `Signed in with PIN as ${instMatches[0].name}.`
        );
      } else {
        completeUserSession(
          pupilMatches[0],
          'pupil',
          `Welcome back, ${pupilMatches[0].name}!`
        );
      }
    }
  };

  const handleBiometricSignIn = async () => {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials
    ) {
      showToast(
        'Biometric sign-in is not supported on this browser/device.',
        'error'
      );
      return;
    }

    let savedBio = null;
    try {
      const raw = localStorage.getItem('ltpwu_biometric_profile');
      if (raw) savedBio = JSON.parse(raw);
    } catch {
      savedBio = null;
    }

    const cleanEmail = signInEmail.trim().toLowerCase();
    const targetUser = cleanEmail
      ? instructors.find(
          (i) => (i.email || '').trim().toLowerCase() === cleanEmail
        ) ||
        pupils.find((p) => (p.email || '').trim().toLowerCase() === cleanEmail)
      : savedBio
      ? instructors.find((i) => i.id === savedBio.userId) ||
        pupils.find((p) => p.id === savedBio.userId)
      : null;

    const credId = targetUser?.biometricCredentialId || savedBio?.credentialId;
    if (!credId) {
      showToast(
        'Biometrics is not set up on this device yet. Sign in with your password or PIN once, then tap "Enable Biometrics" in your profile/settings.',
        'info'
      );
      return;
    }

    setBiometricBusy(true);
    try {
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              id: base64UrlToUint8Array(credId),
              type: 'public-key',
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });

      if (!assertion) {
        throw new Error('Biometric verification cancelled.');
      }

      const matchedInst = instructors.find(
        (i) =>
          i.biometricCredentialId === credId ||
          (savedBio?.role === 'instructor' && i.id === savedBio.userId)
      );
      if (matchedInst) {
        completeUserSession(
          matchedInst,
          'instructor',
          `Signed in with Biometrics as ${matchedInst.name}.`
        );
        return;
      }

      const matchedPupil = pupils.find(
        (p) =>
          p.biometricCredentialId === credId ||
          (savedBio?.role === 'pupil' && p.id === savedBio.userId)
      );
      if (matchedPupil) {
        completeUserSession(
          matchedPupil,
          'pupil',
          `Welcome back, ${matchedPupil.name}!`
        );
        return;
      }

      showToast(
        'Biometric verified, but matching account was not found. Sign in with password once to re-link.',
        'error'
      );
    } catch (err) {
      showToast(
        err?.message || 'Biometric sign-in was cancelled or failed.',
        'error'
      );
    } finally {
      setBiometricBusy(false);
    }
  };

  const handlePupilRegister = async (e) => {
    e.preventDefault();
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!regName.trim() || !cleanEmail || !regPassword.trim()) {
      showToast('Please complete all required fields.', 'error');
      return;
    }
    if (regPin && !/^\d{4}$/.test(regPin.trim())) {
      showToast('Quick-login PIN must be 4 digits (e.g. 1234).', 'error');
      return;
    }
    if (!isPostcodeCovered(regPostcode)) {
      showToast(
        `Sorry, we currently cover ${COVERED_POSTCODES.join(', ')}.`,
        'error'
      );
      return;
    }
    const exists =
      pupils.some((p) => (p.email || '').trim().toLowerCase() === cleanEmail) ||
      instructors.some(
        (i) => (i.email || '').trim().toLowerCase() === cleanEmail
      );
    if (exists) {
      showToast(
        'An account with this email already exists. Please sign in.',
        'error'
      );
      setAuthScreen('signin');
      setSignInEmail(cleanEmail);
      return;
    }

    const default1h = Number(schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38);
    const newPupilData = {
      name: regName.trim(),
      email: cleanEmail,
      phone: regPhone.trim(),
      pickupAddress: `${regAddress.trim()}, ${regPostcode}`.replace(/^,\s*/, ''),
      postcode: regPostcode,
      transmission: regTransmission,
      password: regPassword,
      pin: regPin.trim() || '',
      hourlyRate: default1h,
      blockHoursRemaining: 0,
      licenceNumber: '',
      licenceExpiry: '',
      wearsGlasses: false,
      dvlaCheckCode: '',
      licenceVerified: false,
      termsAccepted: false,
      onboardingCompleted: false,
      syllabusProgress: {},
      savedLocations: [],
      createdAt: new Date().toISOString(),
    };

    try {
      let createdId = `pupil-${Date.now()}`;
      if (db) {
        const docRef = await addDoc(collection(db, 'pupils'), newPupilData);
        createdId = docRef.id;
      } else {
        setPupils((prev) => [...prev, { id: createdId, ...newPupilData }]);
      }
      setOnboardingStep(1);
      completeUserSession(
        { id: createdId, ...newPupilData },
        'pupil',
        'Account created! Complete the 3 quick steps to start booking.'
      );
    } catch (err) {
      console.error('Pupil registration failed:', err);
      showToast('Could not create pupil account. Please try again.', 'error');
    }
  };

  const handleInstructorSignUp = async (e) => {
    e.preventDefault();
    const cleanEmail = instRegEmail.trim().toLowerCase();
    if (!instRegName.trim() || !cleanEmail || !instRegPassword.trim()) {
      showToast('Please enter your name, email, and password.', 'error');
      return;
    }
    if (instRegPin && !/^\d{4}$/.test(instRegPin.trim())) {
      showToast('Quick-login PIN must be 4 digits.', 'error');
      return;
    }
    const alreadyExists =
      instructors.some(
        (i) => (i.email || '').trim().toLowerCase() === cleanEmail
      ) ||
      pupils.some((p) => (p.email || '').trim().toLowerCase() === cleanEmail);
    if (alreadyExists) {
      showToast(
        'An account with this email already exists. Please sign in.',
        'error'
      );
      setAuthScreen('signin');
      setSignInEmail(cleanEmail);
      return;
    }

    const newInstPayload = {
      name: instRegName.trim(),
      email: cleanEmail,
      adiNumber: instRegAdiNumber.trim().toUpperCase(),
      password: instRegPassword,
      pin: instRegPin.trim() || '',
      createdAt: new Date().toISOString(),
    };

    try {
      let createdId = `inst-${Date.now()}`;
      if (db) {
        const ref = await addDoc(collection(db, 'instructors'), newInstPayload);
        createdId = ref.id;
      } else {
        setInstructors((prev) => [...prev, { id: createdId, ...newInstPayload }]);
      }
      completeUserSession(
        { id: createdId, ...newInstPayload },
        'instructor',
        `Instructor account created! Welcome, ${newInstPayload.name}.`
      );
    } catch (err) {
      console.error('Instructor sign-up failed:', err);
      showToast('Could not create instructor account.', 'error');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('ltpwu_session_user');
    setSignInPassword('');
    setSignInPin('');
  };

  // Complete 3-Step Pupil Onboarding Wizard
  const handleCompleteOnboarding = async () => {
    if (!currentUser || currentUser.role !== 'pupil') return;
    if (!obAgreedTerms) {
      showToast('Please tick the box to agree to the Terms & Conditions.', 'error');
      return;
    }

    const cleanLicence = obLicenceNumber.trim().toUpperCase();
    const cleanCode = obCheckCode.trim().toUpperCase();
    const updates = {
      licenceNumber: cleanLicence || currentUser.licenceNumber || '',
      licenceExpiry: obLicenceExpiry || currentUser.licenceExpiry || '',
      wearsGlasses: Boolean(obWearsGlasses),
      dvlaCheckCode: cleanCode || currentUser.dvlaCheckCode || '',
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
      onboardingCompleted: true,
    };

    try {
      if (db) {
        await updateDoc(doc(db, 'pupils', currentUser.id), updates);
        if (cleanCode) {
          await addDoc(collection(db, 'messages'), {
            pupilId: currentUser.id,
            pupilName: currentUser.name,
            senderRole: 'pupil',
            text: `Onboarding completed! My DVSA Licence Check Code is: ${cleanCode}${
              cleanLicence ? ` (Driver No: ${cleanLicence})` : ''
            }`,
            createdAt: new Date().toISOString(),
            readByInstructor: false,
            readByPupil: true,
          });
        }
      } else {
        setPupils((prev) =>
          prev.map((p) => (p.id === currentUser.id ? { ...p, ...updates } : p))
        );
        const updatedUser = { ...currentUser, ...updates };
        setCurrentUser(updatedUser);
        localStorage.setItem('ltpwu_session_user', JSON.stringify(updatedUser));
      }

      setPupilTab('book');
      showToast('Setup complete! You can now book your driving lessons.');
    } catch (err) {
      console.error('Onboarding save failed:', err);
      showToast('Failed to save onboarding details.', 'error');
    }
  };

  // ============================================================================
  // BOOKING, STRIPE CHECKOUT & CANCELLATION HANDLERS
  // ============================================================================
  const handleBookLessons = async ({
    datesList,
    startTime,
    durationMinutes,
    pickupAddress,
    notes,
    paymentChoice,
  }) => {
    if (!currentUser || currentUser.role !== 'pupil') return;

    const hoursPerLesson = durationMinutes / 60;
    const pricePerLesson = getLessonPriceForDuration({
      durationMinutes,
      pupil: currentUser,
      schoolSettings,
    });

    for (const dStr of datesList) {
      const slots = computeSlotAvailability({
        dateStr: dStr,
        durationMinutes,
        lessons,
        rotaEvents,
        unavailability,
        workingHours: schoolSettings.workingHours,
      });
      const match = slots.find((s) => s.startTime === startTime);
      if (!match || !match.available) {
        showToast(
          `Slot ${startTime} on ${formatReadableDate(dStr)} is no longer available.`,
          'error'
        );
        return;
      }
    }

    const createdIds = [];
    let remainingCredits = Number(currentUser.blockHoursRemaining || 0);

    for (const dStr of datesList) {
      const useBlockCredit =
        paymentChoice === 'block_credit' && remainingCredits >= hoursPerLesson;
      if (useBlockCredit) {
        remainingCredits =
          Math.round((remainingCredits - hoursPerLesson) * 100) / 100;
      }

      const lessonPayload = {
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        pupilEmail: currentUser.email,
        pupilPhone: currentUser.phone || '',
        date: dStr,
        startTime,
        endTime: minutesToTime(timeToMinutes(startTime) + durationMinutes),
        durationMinutes,
        pickupAddress: pickupAddress || currentUser.pickupAddress || '',
        notes: notes || '',
        status: 'confirmed',
        price: useBlockCredit ? 0 : pricePerLesson,
        paid: useBlockCredit,
        paymentMethod: useBlockCredit
          ? 'block_credit'
          : paymentChoice === 'stripe_online'
          ? 'stripe_pending'
          : 'cash',
        paymentStatus: useBlockCredit
          ? 'Paid (10-Hr Block Credit)'
          : paymentChoice === 'stripe_online'
          ? 'Awaiting Online Payment'
          : 'Cash Due on Lesson',
        lateCancellationFeeOwed: false,
        createdAt: new Date().toISOString(),
      };

      if (db) {
        const ref = await addDoc(collection(db, 'lessons'), lessonPayload);
        createdIds.push(ref.id);
      } else {
        const localId = `lesson-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 6)}`;
        setLessons((prev) => [...prev, { id: localId, ...lessonPayload }]);
        createdIds.push(localId);
      }
    }

    if (paymentChoice === 'block_credit') {
      if (db) {
        await updateDoc(doc(db, 'pupils', currentUser.id), {
          blockHoursRemaining: remainingCredits,
        });
      }
      showToast(
        `Booked ${datesList.length} lesson(s) using your 10-hour block credit!`
      );
      return;
    }

    if (paymentChoice === 'stripe_online') {
      const totalAmountPence = Math.round(
        pricePerLesson * datesList.length * 100
      );
      try {
        const res = await fetch('/api/create-checkout-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lessonIds: createdIds.join(','),
            pupilName: currentUser.name,
            pupilEmail: currentUser.email,
            description: `${datesList.length}x Driving Lesson (${formatDurationLabel(
              durationMinutes
            )}) — Learn To Pass With Us`,
            amountPence: totalAmountPence,
            originUrl: window.location.origin,
          }),
        });
        const data = await res.json();
        if (res.ok && data?.url) {
          window.location.href = data.url;
          return;
        }
        const linkMap = schoolSettings.stripeLinks || {};
        const fallbackLink =
          durationMinutes === 60
            ? linkMap.h1
            : durationMinutes === 90
            ? linkMap.h15
            : durationMinutes === 120
            ? linkMap.h2
            : '';
        if (fallbackLink) {
          window.location.href = fallbackLink;
          return;
        }
        showToast(
          `Lesson reserved! Stripe error: ${
            data?.error ||
            'Could not start online checkout. You can pay cash on the lesson.'
          }`,
          'error'
        );
      } catch (err) {
        console.error('Stripe checkout redirect failed:', err);
        showToast(
          'Lesson reserved! Online checkout unavailable in this preview—you can pay cash at your lesson.',
          'info'
        );
      }
      return;
    }

    showToast(
      `Booked ${datesList.length} lesson(s)! Cash (£${(
        pricePerLesson * datesList.length
      ).toFixed(2)}) due at the start of the lesson.`
    );
  };

  // Cancel Lesson with 48-Hour Late Cancellation Enforcement
  const handleCancelLesson = async (lesson, cancelledByRole = 'pupil') => {
    if (!lesson) return;
    const hrsLeft = hoursUntilLesson(lesson.date, lesson.startTime);
    const isWithin48Hrs = cancelledByRole === 'pupil' && hrsLeft < 48;

    try {
      if (
        lesson.paymentMethod === 'block_credit' &&
        !isWithin48Hrs &&
        lesson.pupilId &&
        db
      ) {
        const pupilObj = pupils.find((p) => p.id === lesson.pupilId);
        if (pupilObj) {
          const hrsToRestore = Number(lesson.durationMinutes || 60) / 60;
          await updateDoc(doc(db, 'pupils', pupilObj.id), {
            blockHoursRemaining:
              Number(pupilObj.blockHoursRemaining || 0) + hrsToRestore,
          });
        }
      }

      const lateCashOwed = isWithin48Hrs && !lesson.paid;
      const updates = {
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        cancelledBy: cancelledByRole,
        lateCancellation: isWithin48Hrs,
        lateCancellationFeeOwed: lateCashOwed,
        paymentStatus: isWithin48Hrs
          ? lesson.paid
            ? 'Late Cancellation (Fee Retained)'
            : 'Late Cancellation — Cash Fee Owed Next Lesson'
          : 'Cancelled (>48h Notice)',
      };

      if (db) {
        await updateDoc(doc(db, 'lessons', lesson.id), updates);
      } else {
        setLessons((prev) =>
          prev.map((l) => (l.id === lesson.id ? { ...l, ...updates } : l))
        );
      }

      if (isWithin48Hrs) {
        const fallbackFee = getLessonPriceForDuration({
          durationMinutes: Number(lesson.durationMinutes || 60),
          schoolSettings,
        });
        showToast(
          lesson.paid
            ? 'Lesson cancelled within 48 hours. As per T&Cs, the online payment is non-refundable.'
            : `Lesson cancelled within 48 hours. £${Number(
                lesson.price || fallbackFee
              ).toFixed(
                2
              )} is owed and will be collected at the start of your next lesson (effectively paying for 2 lessons).`,
          'error'
        );
      } else {
        showToast('Lesson cancelled with over 48 hours notice.');
      }
    } catch (err) {
      console.error('Cancel failed:', err);
      showToast('Could not cancel lesson.', 'error');
    }
  };

  // Unread messages badge
  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    if (currentUser.role === 'instructor') {
      return messages.filter((m) => m.senderRole === 'pupil' && !m.readByInstructor)
        .length;
    }
    return messages.filter(
      (m) =>
        m.pupilId === currentUser.id &&
        m.senderRole === 'instructor' &&
        !m.readByPupil
    ).length;
  }, [messages, currentUser]);

  // ============================================================================
  // RENDER: LOADING / SIGN IN & SIGN UP / 3-STEP PUPIL ONBOARDING
  // ============================================================================
  if (!dbReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
          <p className="font-medium">Loading Learn To Pass With Us Portal...</p>
        </div>
      </div>
    );
  }

  // UNIFIED SIGN IN / SIGN UP SCREEN
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col items-center justify-center p-4">
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}

        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white text-center">
            <div className="w-14 h-14 bg-white/15 backdrop-blur rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Car className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Learn To Pass With Us
            </h1>
            <p className="text-blue-100 text-sm mt-1">
              Chichester & West Sussex Driving School Portal
            </p>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl mb-5 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setAuthScreen('signin')}
                className={`py-2.5 rounded-lg transition ${
                  authScreen === 'signin'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthScreen('signup')}
                className={`py-2.5 rounded-lg transition ${
                  authScreen === 'signup'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign Up
              </button>
            </div>

            {authScreen === 'signin' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                    Choose Sign-In Method (Pupils & Instructors)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setSignInMethod('password')}
                      className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                        signInMethod === 'password'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Password
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignInMethod('pin')}
                      className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                        signInMethod === 'pin'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => setSignInMethod('biometrics')}
                      className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                        signInMethod === 'biometrics'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Fingerprint className="w-3.5 h-3.5" />
                      Biometrics
                    </button>
                  </div>
                </div>

                {signInMethod === 'biometrics' ? (
                  <div className="space-y-4 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={biometricBusy}
                      onClick={handleBiometricSignIn}
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition flex items-center justify-center gap-2"
                    >
                      <Fingerprint className="w-5 h-5" />
                      {biometricBusy
                        ? 'Verifying Biometrics...'
                        : 'Sign In with Face ID / Touch ID'}
                    </button>
                    <p className="text-[11px] text-slate-500 text-center">
                      First time using biometrics? Sign in with your Password or
                      PIN once, then enable Biometrics in your settings.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleUnifiedSignIn} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Email Address{' '}
                        {signInMethod === 'pin' ? '(Optional if PIN is unique)' : '*'}
                      </label>
                      <input
                        type="email"
                        required={signInMethod === 'password'}
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>

                    {signInMethod === 'password' ? (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Password *
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={signInPassword}
                            onChange={(e) => setSignInPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                          >
                            {showPassword ? (
                              <EyeOff className="w-5 h-5" />
                            ) : (
                              <Eye className="w-5 h-5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          4-Digit PIN *
                        </label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          required
                          value={signInPin}
                          onChange={(e) =>
                            setSignInPin(
                              e.target.value.replace(/\D/g, '').slice(0, 4)
                            )
                          }
                          placeholder="••••"
                          className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-center font-mono text-xl tracking-[0.5em]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition"
                    >
                      {signInMethod === 'password'
                        ? 'Sign In with Password'
                        : 'Sign In with PIN'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              /* SIGN UP TAB (Pupil or Instructor) */
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setSignUpRole('pupil')}
                    className={`py-2 rounded-lg transition ${
                      signUpRole === 'pupil'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    I&apos;m a Pupil
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignUpRole('instructor')}
                    className={`py-2 rounded-lg transition ${
                      signUpRole === 'instructor'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    I&apos;m an Instructor
                  </button>
                </div>

                {signUpRole === 'pupil' ? (
                  <form onSubmit={handlePupilRegister} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="e.g. Alex Taylor"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="alex@email.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Mobile Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="07700 900000"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Pick-Up Street Address
                        </label>
                        <input
                          type="text"
                          value={regAddress}
                          onChange={(e) => setRegAddress(e.target.value)}
                          placeholder="12 South Street"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Postcode *
                        </label>
                        <select
                          value={regPostcode}
                          onChange={(e) => setRegPostcode(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
                        >
                          {COVERED_POSTCODES.map((pc) => (
                            <option key={pc} value={pc}>
                              {pc}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Gearbox
                        </label>
                        <select
                          value={regTransmission}
                          onChange={(e) => setRegTransmission(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        >
                          <option value="Manual">Manual</option>
                          <option value="Automatic">Automatic</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Password *
                        </label>
                        <input
                          type="password"
                          required
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Password"
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          4-Digit PIN
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={regPin}
                          onChange={(e) =>
                            setRegPin(
                              e.target.value.replace(/\D/g, '').slice(0, 4)
                            )
                          }
                          placeholder="e.g. 1234"
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition mt-1"
                    >
                      Create Pupil Account →
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleInstructorSignUp} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Instructor Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={instRegName}
                        onChange={(e) => setInstRegName(e.target.value)}
                        placeholder="e.g. John Smith"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          required
                          value={instRegEmail}
                          onChange={(e) => setInstRegEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          ADI / PDI Badge No.
                        </label>
                        <input
                          type="text"
                          value={instRegAdiNumber}
                          onChange={(e) => setInstRegAdiNumber(e.target.value)}
                          placeholder="e.g. 123456"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          Create Password *
                        </label>
                        <input
                          type="password"
                          required
                          value={instRegPassword}
                          onChange={(e) => setInstRegPassword(e.target.value)}
                          placeholder="Password"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                          4-Digit PIN
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={instRegPin}
                          onChange={(e) =>
                            setInstRegPin(
                              e.target.value.replace(/\D/g, '').slice(0, 4)
                            )
                          }
                          placeholder="e.g. 2026"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-md transition mt-1"
                    >
                      Create Instructor Account →
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3-STEP PUPIL ONBOARDING WIZARD (Runs on initial pupil sign up)
  if (
    currentUser.role === 'pupil' &&
    (!currentUser.onboardingCompleted || !currentUser.termsAccepted)
  ) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}

        <div className="w-full max-w-xl bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full">
                Step {onboardingStep} of 3
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs text-blue-100 hover:text-white underline"
              >
                Sign Out
              </button>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold mt-3">
              Welcome, {currentUser.name}!
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-1">
              Let&apos;s finish setting up your pupil profile before booking your
              first driving lesson.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {onboardingStep === 1 && (
              <div className="space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">
                  1. UK Driving Licence & Eyesight Check
                </h2>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    16-Character Driver Number
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={obLicenceNumber}
                    onChange={(e) =>
                      setObLicenceNumber(e.target.value.toUpperCase())
                    }
                    placeholder="E.G. SMITH901015S99AB"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Photocard Expiry Date
                  </label>
                  <input
                    type="date"
                    value={obLicenceExpiry}
                    onChange={(e) => setObLicenceExpiry(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>
                <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={obWearsGlasses}
                    onChange={(e) => setObWearsGlasses(e.target.checked)}
                    className="w-5 h-5 rounded"
                  />
                  <span className="text-xs sm:text-sm font-bold text-slate-800">
                    I wear glasses or contact lenses to read a number plate at 20m
                  </span>
                </label>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="text-xs font-bold text-slate-500 hover:underline"
                  >
                    I&apos;ll add my licence later →
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
                  >
                    Next: DVSA Check Code →
                  </button>
                </div>
              </div>
            )}

            {onboardingStep === 2 && (
              <div className="space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">
                  2. Generate Your DVSA Licence Check Code
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Before your first lesson, your instructor needs an 8-character
                  DVSA check code to verify your provisional entitlement. Tap
                  below to generate it on GOV.UK, then paste it here.
                </p>

                <a
                  href="https://www.gov.uk/view-driving-licence"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open GOV.UK View Driving Licence
                </a>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    8-Character DVSA Check Code (Optional now)
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={obCheckCode}
                    onChange={(e) =>
                      setObCheckCode(e.target.value.toUpperCase())
                    }
                    placeholder="e.g. A1B2C3D4"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm uppercase"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(1)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(3)}
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
                  >
                    Next: Terms & Conditions →
                  </button>
                </div>
              </div>
            )}

            {onboardingStep === 3 && (
              <div className="space-y-4">
                <h2 className="text-base font-extrabold text-slate-900">
                  3. Terms & Conditions Agreement
                </h2>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto">
                  {schoolSettings.termsText || DEFAULT_TERMS_TEXT}
                </div>

                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-blue-50 border border-blue-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={obAgreedTerms}
                    onChange={(e) => setObAgreedTerms(e.target.checked)}
                    className="w-5 h-5 rounded mt-0.5"
                  />
                  <span className="text-xs sm:text-sm font-bold text-slate-900">
                    I have read and agree to the Learn To Pass With Us Terms &
                    Conditions (including the 48-hour cancellation policy).
                  </span>
                </label>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteOnboarding}
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow"
                  >
                    Complete Setup & Book Lessons →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED PORTAL SHELL (INSTRUCTOR OR PUPIL)
  // ============================================================================
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-20">
      {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow">
              <Car className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-extrabold text-base sm:text-lg text-slate-900 leading-tight">
                Learn To Pass With Us
              </h1>
              <p className="text-xs text-slate-500">
                {currentUser.role === 'instructor'
                  ? `Instructor Portal • ${currentUser.name}`
                  : `Pupil Portal • ${currentUser.name}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto border-t border-slate-100 py-1.5">
          {currentUser.role === 'instructor' ? (
            <>
              <NavTabButton
                active={instructorTab === 'home'}
                onClick={() => setInstructorTab('home')}
                icon={<ShieldCheck className="w-4 h-4" />}
                label="Home"
              />
              <NavTabButton
                active={instructorTab === 'diary'}
                onClick={() => setInstructorTab('diary')}
                icon={<CalendarDays className="w-4 h-4" />}
                label="Diary"
              />
              <NavTabButton
                active={instructorTab === 'pupils'}
                onClick={() => setInstructorTab('pupils')}
                icon={<Users className="w-4 h-4" />}
                label="Pupils"
              />
              <NavTabButton
                active={instructorTab === 'messages'}
                onClick={() => setInstructorTab('messages')}
                icon={<ChevronRight className="w-4 h-4" />}
                label="Messages"
                badge={unreadMessagesCount}
              />
              <NavTabButton
                active={instructorTab === 'settings'}
                onClick={() => setInstructorTab('settings')}
                icon={<Settings className="w-4 h-4" />}
                label="Settings"
              />
            </>
          ) : (
            <>
              <NavTabButton
                active={pupilTab === 'book'}
                onClick={() => setPupilTab('book')}
                icon={<Calendar className="w-4 h-4" />}
                label="Lessons"
              />
              <NavTabButton
                active={pupilTab === 'diary'}
                onClick={() => setPupilTab('diary')}
                icon={<CalendarDays className="w-4 h-4" />}
                label="Diary & Costs"
              />
              <NavTabButton
                active={pupilTab === 'syllabus'}
                onClick={() => setPupilTab('syllabus')}
                icon={<BookOpen className="w-4 h-4" />}
                label="Progress"
              />
              <NavTabButton
                active={pupilTab === 'messages'}
                onClick={() => setPupilTab('messages')}
                icon={<ChevronRight className="w-4 h-4" />}
                label="Messages"
                badge={unreadMessagesCount}
              />
              <NavTabButton
                active={pupilTab === 'profile'}
                onClick={() => setPupilTab('profile')}
                icon={<User className="w-4 h-4" />}
                label="My Details"
              />
            </>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {currentUser.role === 'instructor' ? (
          <>
            {instructorTab === 'home' && (
              <InstructorHomeView
                pupils={pupils}
                lessons={lessons}
                rotaEvents={rotaEvents}
                unavailability={unavailability}
                schoolSettings={schoolSettings}
                showToast={showToast}
                onCancelLesson={(l) => handleCancelLesson(l, 'instructor')}
              />
            )}
            {instructorTab === 'diary' && (
              <GoogleStyleDiaryView
                lessons={lessons}
                rotaEvents={rotaEvents}
                unavailability={unavailability}
                pupils={pupils}
                schoolSettings={schoolSettings}
                showToast={showToast}
                onCancelLesson={(l) => handleCancelLesson(l, 'instructor')}
              />
            )}
            {instructorTab === 'pupils' && (
              <InstructorPupilsDirectoryView
                pupils={pupils}
                lessons={lessons}
                schoolSettings={schoolSettings}
                showToast={showToast}
              />
            )}
            {instructorTab === 'messages' && (
              <MessagingHubView
                currentUser={currentUser}
                pupils={pupils}
                messages={messages}
                showToast={showToast}
              />
            )}
            {instructorTab === 'settings' && (
              <InstructorSettingsView
                currentUser={currentUser}
                schoolSettings={schoolSettings}
                rotaEvents={rotaEvents}
                unavailability={unavailability}
                syncRotaFromUrl={syncRotaFromUrl}
                showToast={showToast}
              />
            )}
          </>
        ) : (
          <>
            {pupilTab === 'book' && (
              <PupilBookingView
                currentUser={currentUser}
                lessons={lessons}
                rotaEvents={rotaEvents}
                unavailability={unavailability}
                schoolSettings={schoolSettings}
                onBookLessons={handleBookLessons}
                onGoToProfile={() => setPupilTab('profile')}
                showToast={showToast}
              />
            )}
            {pupilTab === 'diary' && (
              <PupilLessonDiaryAndCostsView
                currentUser={currentUser}
                lessons={lessons}
                schoolSettings={schoolSettings}
                onCancelLesson={(l) => handleCancelLesson(l, 'pupil')}
                showToast={showToast}
              />
            )}
            {pupilTab === 'syllabus' && (
              <SyllabusFlowchartView currentUser={currentUser} />
            )}
            {pupilTab === 'messages' && (
              <MessagingHubView
                currentUser={currentUser}
                pupils={pupils}
                messages={messages}
                showToast={showToast}
              />
            )}
            {pupilTab === 'profile' && (
              <PupilProfileAndLicenceView
                currentUser={currentUser}
                schoolSettings={schoolSettings}
                showToast={showToast}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ============================================================================
// SYLLABUS / PROGRESS TRACKER (Matches Screenshot Layout & Headings)
// ============================================================================
function SyllabusFlowchartView({
  currentUser,
  editable = false,
  onUpdateProgress,
}) {
  const progress = currentUser?.syllabusProgress || {};
  const levelLabels = [
    'Not started',
    'Introduced',
    'Under Full Instruction',
    'Prompted',
    'Seldom Prompted',
    'Independent',
  ];

  const legacyKeyMap = {
    move_off: ['moving_off'],
    changing_gear: ['gears'],
    turn_left: ['junctions_left'],
    turn_right: ['junctions_right'],
    pedestrian_crossings: ['pedestrians'],
    sat_nav_drive: ['sat_nav'],
    dual_carriageway: ['dual_carriageways'],
  };

  const getTopicLevel = (itemId) => {
    if (progress[itemId] !== undefined) return Number(progress[itemId] || 0);
    const alts = legacyKeyMap[itemId] || [];
    for (const alt of alts) {
      if (progress[alt] !== undefined) return Number(progress[alt] || 0);
    }
    return 0;
  };

  const handleSetLevel = (topicId, level) => {
    if (!editable || !onUpdateProgress) return;
    onUpdateProgress({
      ...progress,
      [topicId]: level,
    });
  };

  const allItems = DVSA_SYLLABUS_TOPICS.flatMap((g) => g.items);
  const totalPoints = allItems.reduce(
    (sum, item) => sum + getTopicLevel(item.id),
    0
  );
  const overallPct =
    allItems.length > 0
      ? Math.round((totalPoints / (allItems.length * 5)) * 100)
      : 0;

  return (
    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            {editable ? 'Syllabus Progress' : 'Progress'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {editable
              ? 'Tap any node along the 5-step bar to update pupil progress'
              : 'Your DVSA driving syllabus progress across all 5 modules'}
          </p>
        </div>
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-slate-100 border border-slate-200">
          <span className="text-xs font-bold text-slate-600">Overall</span>
          <span className="text-xs font-extrabold text-slate-900">
            {overallPct}%
          </span>
          <CategoryProgressRing percentage={overallPct} />
        </div>
      </div>

      <div className="space-y-7">
        {DVSA_SYLLABUS_TOPICS.map((group) => {
          const groupPoints = group.items.reduce(
            (sum, item) => sum + getTopicLevel(item.id),
            0
          );
          const groupPct =
            group.items.length > 0
              ? Math.round((groupPoints / (group.items.length * 5)) * 100)
              : 0;

          return (
            <div key={group.category} className="space-y-4">
              <div className="flex items-center justify-between px-4 py-2.5 rounded-full bg-slate-100 border border-slate-200/80">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 pl-1">
                  {group.category}
                </h3>
                <div className="flex items-center gap-2.5">
                  <span className="text-xs sm:text-sm font-bold text-slate-800">
                    {groupPct}%
                  </span>
                  <CategoryProgressRing percentage={groupPct} />
                </div>
              </div>

              <div className="space-y-4 px-1 sm:px-2">
                {group.items.map((item) => {
                  const lvl = getTopicLevel(item.id);
                  const isComplete = lvl === 5;
                  const fillPercent = lvl <= 1 ? 0 : ((lvl - 1) / 4) * 100;

                  const trackFillClass = isComplete
                    ? 'bg-emerald-500'
                    : 'bg-gradient-to-r from-orange-500 to-amber-400';

                  return (
                    <div key={item.id} className="space-y-1.5">
                      <div>
                        <p className="text-sm sm:text-[15px] font-semibold text-slate-900 leading-snug">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {levelLabels[lvl]}
                        </p>
                      </div>

                      <div className="relative flex items-center justify-between py-1.5 select-none">
                        <div className="absolute left-2 right-2 h-1.5 bg-slate-200 rounded-full" />

                        {lvl >= 1 && (
                          <div
                            className={`absolute left-2 h-1.5 rounded-full transition-all duration-200 ${trackFillClass}`}
                            style={{
                              width: `calc((100% - 16px) * ${fillPercent / 100})`,
                            }}
                          />
                        )}

                        {[1, 2, 3, 4, 5].map((dot) => {
                          const isActive = lvl >= dot;
                          const isCurrentTip = lvl === dot && !isComplete;
                          const dotColorClass = !isActive
                            ? 'bg-slate-300'
                            : isComplete
                            ? 'bg-emerald-500'
                            : isCurrentTip
                            ? 'bg-amber-400'
                            : 'bg-orange-500';

                          return (
                            <button
                              key={dot}
                              type="button"
                              disabled={!editable}
                              onClick={() =>
                                handleSetLevel(
                                  item.id,
                                  lvl === dot ? dot - 1 : dot
                                )
                              }
                              title={`${item.title}: ${levelLabels[dot]}`}
                              aria-label={`${item.title} — ${levelLabels[dot]}`}
                              className={`relative z-10 w-4 h-4 rounded-full transition-transform ${dotColorClass} ${
                                editable
                                  ? 'hover:scale-125 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500'
                                  : 'cursor-default'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CategoryProgressRing({ percentage = 0 }) {
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  const size = 26;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke="#cbd5e1"
        strokeWidth={strokeWidth}
      />
      {clamped > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="#0f172a"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

// ============================================================================
// MESSAGING HUB VIEW (Instructor <-> Pupil Two-Way Chat)
// ============================================================================
function MessagingHubView({ currentUser, pupils, messages, showToast }) {
  const [selectedPupilId, setSelectedPupilId] = useState(
    currentUser.role === 'pupil' ? currentUser.id : pupils[0]?.id || ''
  );
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (
      currentUser.role === 'instructor' &&
      !selectedPupilId &&
      pupils.length > 0
    ) {
      setSelectedPupilId(pupils[0].id);
    }
  }, [currentUser.role, pupils, selectedPupilId]);

  const activePupilId =
    currentUser.role === 'pupil' ? currentUser.id : selectedPupilId;

  const threadMessages = useMemo(
    () =>
      messages
        .filter((m) => m.pupilId === activePupilId)
        .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')),
    [messages, activePupilId]
  );

  useEffect(() => {
    if (!db) return;
    threadMessages.forEach((m) => {
      if (
        currentUser.role === 'instructor' &&
        m.senderRole === 'pupil' &&
        !m.readByInstructor
      ) {
        updateDoc(doc(db, 'messages', m.id), { readByInstructor: true }).catch(
          () => {}
        );
      } else if (
        currentUser.role === 'pupil' &&
        m.senderRole === 'instructor' &&
        !m.readByPupil
      ) {
        updateDoc(doc(db, 'messages', m.id), { readByPupil: true }).catch(
          () => {}
        );
      }
    });
  }, [threadMessages, currentUser.role]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !activePupilId || !db) return;
    const targetPupil = pupils.find((p) => p.id === activePupilId);
    await addDoc(collection(db, 'messages'), {
      pupilId: activePupilId,
      pupilName: targetPupil?.name || currentUser.name,
      senderRole: currentUser.role,
      text: draft.trim(),
      createdAt: new Date().toISOString(),
      readByInstructor: currentUser.role === 'instructor',
      readByPupil: currentUser.role === 'pupil',
    });
    setDraft('');
    showToast('Message sent.');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {currentUser.role === 'instructor' && (
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
          <label className="text-xs font-bold uppercase text-slate-600">
            Conversation with:
          </label>
          <select
            value={selectedPupilId}
            onChange={(e) => setSelectedPupilId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
          >
            {pupils.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="p-5 h-80 overflow-y-auto space-y-3 bg-slate-50/50">
        {threadMessages.length === 0 ? (
          <p className="text-center text-sm text-slate-400 mt-20">
            No messages yet. Start the conversation below!
          </p>
        ) : (
          threadMessages.map((m) => {
            const isMine = m.senderRole === currentUser.role;
            return (
              <div
                key={m.id}
                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-md px-4 py-2.5 rounded-2xl text-sm ${
                    isMine
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-900'
                  }`}
                >
                  <p>{m.text}</p>
                  <p
                    className={`text-[10px] mt-1 ${
                      isMine ? 'text-blue-200' : 'text-slate-400'
                    }`}
                  >
                    {m.createdAt
                      ? new Date(m.createdAt).toLocaleString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="p-4 bg-white border-t border-slate-200 flex gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm inline-flex items-center gap-1.5"
        >
          <Send className="w-4 h-4" />
          Send
        </button>
      </form>
    </div>
  );
}

// ============================================================================
// PUPIL VIEW 4: MY UK DRIVING LICENCE, QUICK LOGIN (PIN/BIOMETRICS), LOCATIONS
// ============================================================================
function PupilProfileAndLicenceView({ currentUser, schoolSettings, showToast }) {
  const [licenceNumber, setLicenceNumber] = useState(
    currentUser.licenceNumber || ''
  );
  const [licenceExpiry, setLicenceExpiry] = useState(
    currentUser.licenceExpiry || ''
  );
  const [dvlaCheckCode, setDvlaCheckCode] = useState(
    currentUser.dvlaCheckCode || ''
  );
  const [wearsGlasses, setWearsGlasses] = useState(
    Boolean(currentUser.wearsGlasses)
  );
  const [quickPin, setQuickPin] = useState(currentUser.pin || '');

  const [locLabel, setLocLabel] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locPostcode, setLocPostcode] = useState('PO19');

  const handleSaveLicence = async (sendToInstructor = false) => {
    const cleanNum = licenceNumber.trim().toUpperCase();
    const cleanCode = dvlaCheckCode.trim().toUpperCase();
    if (db) {
      await updateDoc(doc(db, 'pupils', currentUser.id), {
        licenceNumber: cleanNum,
        licenceExpiry,
        dvlaCheckCode: cleanCode,
        wearsGlasses,
      });
    }

    if (sendToInstructor && cleanCode && db) {
      await addDoc(collection(db, 'messages'), {
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        senderRole: 'pupil',
        text: `Updated DVLA Licence Check Code: ${cleanCode}${
          cleanNum ? ` (Driver No: ${cleanNum})` : ''
        }`,
        createdAt: new Date().toISOString(),
        readByInstructor: false,
        readByPupil: true,
      });
      showToast('Licence details saved & DVLA Check Code sent to your instructor!');
    } else {
      showToast('Driving licence details saved.');
    }
  };

  const handleSaveSecurity = async () => {
    if (quickPin && !/^\d{4}$/.test(quickPin.trim())) {
      showToast('PIN must be 4 digits.', 'error');
      return;
    }
    if (db) {
      await updateDoc(doc(db, 'pupils', currentUser.id), {
        pin: quickPin.trim(),
      });
    }
    showToast('4-digit quick-login PIN updated.');
  };

  const handleEnableBiometrics = async () => {
    try {
      const credId = await enrollDeviceBiometric(currentUser);
      if (db) {
        await updateDoc(doc(db, 'pupils', currentUser.id), {
          biometricCredentialId: credId,
        });
      }
      showToast('Biometrics (Face ID / Touch ID) enabled for quick sign-in!');
    } catch (err) {
      showToast(err?.message || 'Could not enable biometrics.', 'error');
    }
  };

  const handleAddLocation = async (e) => {
    e.preventDefault();
    if (!locLabel.trim() || !locAddress.trim() || !db) return;
    const updated = [
      ...(currentUser.savedLocations || []),
      {
        label: locLabel.trim(),
        address: locAddress.trim(),
        postcode: locPostcode,
      },
    ];
    await updateDoc(doc(db, 'pupils', currentUser.id), {
      savedLocations: updated,
    });
    setLocLabel('');
    setLocAddress('');
    showToast('Added saved pick-up location.');
  };

  const handleRemoveLocation = async (idx) => {
    if (!db) return;
    const updated = (currentUser.savedLocations || []).filter(
      (_, i) => i !== idx
    );
    await updateDoc(doc(db, 'pupils', currentUser.id), {
      savedLocations: updated,
    });
    showToast('Removed location.');
  };

  return (
    <div className="space-y-6">
      {/* Quick Sign-In Security (PIN & Biometrics) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Quick Sign-In Security (4-Digit PIN & Biometrics)
          </h2>
          <p className="text-xs text-slate-500">
            Set a 4-digit PIN or register Face ID / Touch ID on this device for one-tap sign-in.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              4-Digit Quick PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={quickPin}
              onChange={(e) =>
                setQuickPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="e.g. 1234"
              className="w-32 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveSecurity}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
          >
            Save PIN
          </button>
          <button
            type="button"
            onClick={handleEnableBiometrics}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
          >
            <Fingerprint className="w-4 h-4" />
            {currentUser.biometricCredentialId
              ? 'Re-register Biometrics'
              : 'Enable Biometrics / Face ID'}
          </button>
        </div>
      </div>

      {/* UK Driving Licence & DVLA Check Code Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              My UK Driving Licence & DVLA Check Code
            </h2>
            <p className="text-xs text-slate-500">
              Enter your details below so your instructor can verify your card at the start of your first lesson.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              currentUser.licenceVerified
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {currentUser.licenceVerified
              ? '✓ Verified by Instructor'
              : 'Pending 1st Lesson Physical Check'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              16-Character Driver Number
            </label>
            <input
              type="text"
              maxLength={16}
              value={licenceNumber}
              onChange={(e) => setLicenceNumber(e.target.value.toUpperCase())}
              placeholder="E.G. SMITH901015S99AB"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Photocard Expiry Date
            </label>
            <input
              type="date"
              value={licenceExpiry}
              onChange={(e) => setLicenceExpiry(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              DVLA Check Code{' '}
              <a
                href="https://www.gov.uk/view-driving-licence"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 underline ml-1"
              >
                (Get code on GOV.UK)
              </a>
            </label>
            <input
              type="text"
              maxLength={10}
              value={dvlaCheckCode}
              onChange={(e) => setDvlaCheckCode(e.target.value.toUpperCase())}
              placeholder="8-character share code"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm"
            />
          </div>

          <div className="flex items-center">
            <label className="inline-flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={wearsGlasses}
                onChange={(e) => setWearsGlasses(e.target.checked)}
                className="w-5 h-5 rounded"
              />
              <span className="text-sm font-bold text-slate-800">
                I wear glasses / contact lenses for driving
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => handleSaveLicence(false)}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs"
          >
            Save Details Only
          </button>
          <button
            type="button"
            onClick={() => handleSaveLicence(true)}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow"
          >
            <Send className="w-3.5 h-3.5" />
            Save & Send Check Code to Instructor
          </button>
        </div>
      </div>

      {/* Saved Alternative Pick-Up & Drop-Off Locations */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Saved Alternative Pick-Up & Drop-Off Locations
          </h2>
          <p className="text-xs text-slate-500">
            Add college, work, or station addresses so you can choose them when booking lessons.
          </p>
        </div>

        <form
          onSubmit={handleAddLocation}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <input
            type="text"
            value={locLabel}
            onChange={(e) => setLocLabel(e.target.value)}
            placeholder="Label (e.g. College / Work)"
            className="sm:col-span-4 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
          />
          <input
            type="text"
            value={locAddress}
            onChange={(e) => setLocAddress(e.target.value)}
            placeholder="Street & Postcode"
            className="sm:col-span-5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
          />
          <select
            value={locPostcode}
            onChange={(e) => setLocPostcode(e.target.value)}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
          >
            {COVERED_POSTCODES.map((pc) => (
              <option key={pc} value={pc}>
                {pc}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="sm:col-span-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
          >
            Add
          </button>
        </form>

        {(currentUser.savedLocations || []).length > 0 && (
          <div className="divide-y divide-slate-100">
            {currentUser.savedLocations.map((loc, idx) => (
              <div
                key={idx}
                className="py-2.5 flex items-center justify-between text-sm"
              >
                <span>
                  <strong className="text-slate-900">{loc.label}:</strong>{' '}
                  <span className="text-slate-600">
                    {loc.address} ({loc.postcode})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveLocation(idx)}
                  className="text-xs font-bold text-red-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Terms & Conditions Reference */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
        <h3 className="text-base font-extrabold text-slate-900">
          Agreed Terms & Conditions
        </h3>
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto">
          {schoolSettings.termsText || DEFAULT_TERMS_TEXT}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SHARED UI HELPERS (NAV TAB & TOAST BANNER)
// ============================================================================
function NavTabButton({ active, onClick, icon, label, badge = 0 }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
        active
          ? 'bg-blue-600 text-white shadow-sm'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      {icon}
      <span>{label}</span>
      {badge > 0 && (
        <span
          className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
            active ? 'bg-white text-blue-700' : 'bg-red-600 text-white'
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function ToastBanner({ toast, onClose }) {
  if (!toast) return null;
  const isError = toast.type === 'error';
  const isInfo = toast.type === 'info';
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg">
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl shadow-xl text-white text-xs sm:text-sm font-bold ${
          isError
            ? 'bg-red-600'
            : isInfo
            ? 'bg-slate-800'
            : 'bg-emerald-600'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {isError ? (
            <AlertCircle className="w-5 h-5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-white/20 shrink-0"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// INSTRUCTOR VIEW 1: HOME DASHBOARD
// ============================================================================
function InstructorHomeView({
  pupils,
  lessons,
  rotaEvents,
  schoolSettings,
  showToast,
  onCancelLesson,
}) {
  const todayStr = toLocalDateStr(new Date());

  const upcomingLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.status !== 'cancelled' && l.date >= todayStr)
        .sort((a, b) =>
          `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
        ),
    [lessons, todayStr]
  );

  const unpaidLessons = useMemo(
    () =>
      lessons.filter(
        (l) =>
          !l.paid &&
          (l.status !== 'cancelled' || l.lateCancellationFeeOwed) &&
          Number(l.price || 0) > 0
      ),
    [lessons]
  );

  const handleMarkLessonPaid = async (lesson) => {
    if (!db) return;
    await updateDoc(doc(db, 'lessons', lesson.id), {
      paid: true,
      lateCancellationFeeOwed: false,
      paymentMethod: lesson.paymentMethod || 'cash',
      paymentStatus: lesson.lateCancellation
        ? 'Paid (Late Cancellation Settled)'
        : 'Paid (Cash)',
    });
    showToast(`Marked ${lesson.pupilName}'s lesson as Paid.`);
  };

  const handleWaiveLateFee = async (lesson) => {
    if (!db) return;
    await updateDoc(doc(db, 'lessons', lesson.id), {
      paid: true,
      lateCancellationFeeOwed: false,
      price: 0,
      paymentStatus: 'Late Cancellation Fee Waived',
    });
    showToast(`Waived late cancellation fee for ${lesson.pupilName}.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">
            Active Pupils
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            {pupils.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">
            Upcoming Lessons
          </p>
          <p className="text-2xl font-extrabold text-blue-600 mt-1">
            {upcomingLessons.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">
            Synced Rota Shifts
          </p>
          <p className="text-2xl font-extrabold text-indigo-600 mt-1">
            {rotaEvents.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase text-slate-500">
            Unpaid / Late Fees
          </p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">
            £
            {unpaidLessons
              .reduce((sum, l) => sum + Number(l.price || 0), 0)
              .toFixed(2)}
          </p>
        </div>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">
            Upcoming Driving Lessons
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            1h: £{Number(schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38)} •
            1.5h: £
            {Number(
              schoolSettings.rate15h ??
                (schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38) * 1.5
            )}{' '}
            • 2h: £
            {Number(
              schoolSettings.rate2h ??
                (schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38) * 2
            )}
          </span>
        </div>

        {upcomingLessons.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No upcoming lessons booked yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {upcomingLessons.slice(0, 12).map((l) => (
              <div
                key={l.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900">
                      {l.pupilName}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {formatReadableDate(l.date)} • {l.startTime}–{l.endTime}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        l.paid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {l.paid
                        ? l.paymentStatus || 'Paid'
                        : `Cash Due: £${Number(l.price || 0).toFixed(2)}`}
                    </span>
                  </div>
                  {l.pickupAddress && (
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {l.pickupAddress}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!l.paid && (
                    <button
                      type="button"
                      onClick={() => handleMarkLessonPaid(l)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Mark Paid
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onCancelLesson(l)}
                    className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {unpaidLessons.length > 0 && (
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-amber-200 shadow-sm space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Unpaid Cash Lessons & 48hr Late Cancellation Balances
          </h2>
          <div className="divide-y divide-slate-100">
            {unpaidLessons.map((l) => (
              <div
                key={l.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {l.pupilName} — £{Number(l.price || 0).toFixed(2)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatReadableDate(l.date)} at {l.startTime} •{' '}
                    {l.paymentStatus || 'Cash Due'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleMarkLessonPaid(l)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Mark Paid
                  </button>
                  {l.lateCancellationFeeOwed && (
                    <button
                      type="button"
                      onClick={() => handleWaiveLateFee(l)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold"
                    >
                      Waive Fee
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// INSTRUCTOR VIEW 2: DIARY & UNAVAILABILITY MANAGER
// ============================================================================
function GoogleStyleDiaryView({
  lessons,
  rotaEvents,
  unavailability,
  pupils,
  schoolSettings,
  showToast,
  onCancelLesson,
}) {
  const [selectedDate, setSelectedDate] = useState(toLocalDateStr(new Date()));
  const [blockReason, setBlockReason] = useState('');
  const [blockAllDay, setBlockAllDay] = useState(false);
  const [blockStart, setBlockStart] = useState('10:00');
  const [blockEnd, setBlockEnd] = useState('12:00');

  const [manualPupilId, setManualPupilId] = useState(pupils[0]?.id || '');
  const [manualTime, setManualTime] = useState('09:00');
  const [manualDuration, setManualDuration] = useState(60);

  useEffect(() => {
    if (!manualPupilId && pupils.length > 0) {
      setManualPupilId(pupils[0].id);
    }
  }, [pupils, manualPupilId]);

  const dayLessons = lessons
    .filter((l) => l.date === selectedDate && l.status !== 'cancelled')
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const dayShifts = rotaEvents.filter((r) => r.date === selectedDate);
  const dayBlocks = unavailability.filter((u) => u.date === selectedDate);

  const handleAddBlock = async (e) => {
    e.preventDefault();
    if (!db) return;
    await addDoc(collection(db, 'unavailability'), {
      date: selectedDate,
      reason: blockReason.trim() || 'Personal Appointment',
      allDay: blockAllDay,
      startTime: blockAllDay ? '00:00' : blockStart,
      endTime: blockAllDay ? '23:59' : blockEnd,
      createdAt: new Date().toISOString(),
    });
    setBlockReason('');
    showToast(
      blockAllDay
        ? `Blocked full day (${formatReadableDate(selectedDate)}).`
        : `Blocked ${blockStart}–${blockEnd} (plus 1hr buffer before & after).`
    );
  };

  const handleDeleteBlock = async (id) => {
    if (!db) return;
    await deleteDoc(doc(db, 'unavailability', id));
    showToast('Removed unavailability block.');
  };

  const handleAddManualLesson = async (e) => {
    e.preventDefault();
    if (!db) return;
    const pupilObj = pupils.find((p) => p.id === manualPupilId);
    if (!pupilObj) {
      showToast('Please select a pupil first.', 'error');
      return;
    }
    const price = getLessonPriceForDuration({
      durationMinutes: manualDuration,
      pupil: pupilObj,
      schoolSettings,
    });
    await addDoc(collection(db, 'lessons'), {
      pupilId: pupilObj.id,
      pupilName: pupilObj.name,
      pupilEmail: pupilObj.email,
      pupilPhone: pupilObj.phone || '',
      date: selectedDate,
      startTime: manualTime,
      endTime: minutesToTime(timeToMinutes(manualTime) + manualDuration),
      durationMinutes: manualDuration,
      pickupAddress: pupilObj.pickupAddress || '',
      status: 'confirmed',
      price,
      paid: false,
      paymentMethod: 'cash',
      paymentStatus: 'Cash Due on Lesson',
      createdAt: new Date().toISOString(),
    });
    showToast(
      `Added lesson for ${pupilObj.name} (£${price.toFixed(
        2
      )}) on ${formatReadableDate(selectedDate)}.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, -1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-bold text-sm"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, 1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <span className="text-sm font-extrabold text-slate-900">
          {formatReadableDate(selectedDate)}
        </span>
      </div>

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Schedule for {formatReadableDate(selectedDate)}
        </h2>

        {dayShifts.map((s) => {
          const bufStart = minutesToTime(
            Math.max(0, Number(s.startMinutes || 0) - 60)
          );
          const bufEnd = minutesToTime(
            Math.min(1440, Number(s.endMinutes || 0) + 60)
          );
          return (
            <div
              key={s.id}
              className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900"
            >
              <p className="font-extrabold">
                Work Shift: {s.title || 'Connecteam Shift'}
              </p>
              <p className="mt-0.5">
                {s.allDay
                  ? 'All Day Shift'
                  : `${minutesToTime(s.startMinutes)}–${minutesToTime(
                      s.endMinutes
                    )} (Pupil bookings blocked ${bufStart}–${bufEnd} incl. 1hr buffer)`}
              </p>
            </div>
          );
        })}

        {dayBlocks.map((b) => {
          const bufStart = minutesToTime(
            Math.max(0, timeToMinutes(b.startTime) - 60)
          );
          const bufEnd = minutesToTime(
            Math.min(1440, timeToMinutes(b.endTime) + 60)
          );
          return (
            <div
              key={b.id}
              className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3"
            >
              <div>
                <p className="font-extrabold">Blocked: {b.reason}</p>
                <p className="mt-0.5">
                  {b.allDay
                    ? 'All Day Unavailable'
                    : `${b.startTime}–${b.endTime} (Pupils blocked ${bufStart}–${bufEnd} with 1hr buffer before & after)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteBlock(b.id)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100"
              >
                Remove
              </button>
            </div>
          );
        })}

        {dayLessons.length === 0 &&
        dayShifts.length === 0 &&
        dayBlocks.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            No lessons, shifts, or blocks scheduled on this day.
          </p>
        ) : (
          <div className="space-y-2.5">
            {dayLessons.map((l) => (
              <div
                key={l.id}
                className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    {l.startTime}–{l.endTime} • {l.pupilName}
                  </p>
                  <p className="text-xs text-slate-600">
                    {l.pickupAddress || 'Standard pick-up'} •{' '}
                    {l.paid ? 'Paid' : `Cash £${Number(l.price || 0).toFixed(2)}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCancelLesson(l)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
                >
                  Cancel Lesson
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleAddBlock}
          className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Block Out Unavailable Time
            </h3>
            <p className="text-xs text-slate-500">
              Timed appointments automatically block 1 hour before and 1 hour after so pupils cannot book too close to your appointment.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Reason / Appointment
            </label>
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="e.g. Dentist / MOT / Personal"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={blockAllDay}
              onChange={(e) => setBlockAllDay(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <span className="text-xs font-bold text-slate-800">
              Block Entire Day
            </span>
          </label>

          {!blockAllDay && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow"
          >
            Save Unavailable Block
          </button>
        </form>

        <form
          onSubmit={handleAddManualLesson}
          className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4"
        >
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Add Lesson to Diary
            </h3>
            <p className="text-xs text-slate-500">
              Manually schedule a lesson on {formatReadableDate(selectedDate)}.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Pupil
            </label>
            <select
              value={manualPupilId}
              onChange={(e) => setManualPupilId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
            >
              {pupils.length === 0 && (
                <option value="">No pupils registered</option>
              )}
              {pupils.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={manualTime}
                onChange={(e) => setManualTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Duration
              </label>
              <select
                value={manualDuration}
                onChange={(e) => setManualDuration(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
              >
                <option value={60}>
                  1 Hour (£
                  {getLessonPriceForDuration({
                    durationMinutes: 60,
                    pupil: pupils.find((p) => p.id === manualPupilId),
                    schoolSettings,
                  }).toFixed(2)}
                  )
                </option>
                <option value={90}>
                  1.5 Hours (£
                  {getLessonPriceForDuration({
                    durationMinutes: 90,
                    pupil: pupils.find((p) => p.id === manualPupilId),
                    schoolSettings,
                  }).toFixed(2)}
                  )
                </option>
                <option value={120}>
                  2 Hours (£
                  {getLessonPriceForDuration({
                    durationMinutes: 120,
                    pupil: pupils.find((p) => p.id === manualPupilId),
                    schoolSettings,
                  }).toFixed(2)}
                  )
                </option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow"
          >
            Add Lesson to Schedule
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// INSTRUCTOR VIEW 3: PUPILS DIRECTORY, PAYMENTS & SYLLABUS TRACKER
// ============================================================================
function InstructorPupilsDirectoryView({
  pupils,
  lessons,
  schoolSettings,
  showToast,
}) {
  const [selectedPupilId, setSelectedPupilId] = useState(pupils[0]?.id || '');
  const [custom1hInput, setCustom1hInput] = useState('');
  const [custom15hInput, setCustom15hInput] = useState('');
  const [custom2hInput, setCustom2hInput] = useState('');

  useEffect(() => {
    if (!selectedPupilId && pupils.length > 0) {
      setSelectedPupilId(pupils[0].id);
    }
  }, [pupils, selectedPupilId]);

  const activePupil = pupils.find((p) => p.id === selectedPupilId) || null;

  useEffect(() => {
    if (activePupil) {
      setCustom1hInput(
        String(
          getLessonPriceForDuration({
            durationMinutes: 60,
            pupil: activePupil,
            schoolSettings,
          })
        )
      );
      setCustom15hInput(
        String(
          getLessonPriceForDuration({
            durationMinutes: 90,
            pupil: activePupil,
            schoolSettings,
          })
        )
      );
      setCustom2hInput(
        String(
          getLessonPriceForDuration({
            durationMinutes: 120,
            pupil: activePupil,
            schoolSettings,
          })
        )
      );
    }
  }, [activePupil, schoolSettings]);

  const pupilLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.pupilId === activePupil?.id)
        .sort((a, b) =>
          `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)
        ),
    [lessons, activePupil?.id]
  );

  const handleUpdateSyllabus = async (updatedProgress) => {
    if (!db || !activePupil) return;
    await updateDoc(doc(db, 'pupils', activePupil.id), {
      syllabusProgress: updatedProgress,
    });
  };

  const handleSavePupilRates = async () => {
    if (!db || !activePupil) return;
    const r1 = Math.max(1, Number(custom1hInput) || 38);
    const r15 = Math.max(1, Number(custom15hInput) || 57);
    const r2 = Math.max(1, Number(custom2hInput) || 76);
    await updateDoc(doc(db, 'pupils', activePupil.id), {
      hourlyRate: r1,
      customRate1h: r1,
      customRate15h: r15,
      customRate2h: r2,
    });
    showToast(
      `Updated ${activePupil.name}'s rates (1h: £${r1}, 1.5h: £${r15}, 2h: £${r2}).`
    );
  };

  const handleToggleLicenceVerified = async () => {
    if (!db || !activePupil) return;
    const nextVal = !activePupil.licenceVerified;
    await updateDoc(doc(db, 'pupils', activePupil.id), {
      licenceVerified: nextVal,
    });
    showToast(
      nextVal
        ? `Marked ${activePupil.name}'s driving licence as verified.`
        : `Reset licence verification for ${activePupil.name}.`
    );
  };

  if (pupils.length === 0) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500">
        No pupils have registered yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold uppercase text-slate-500">
            Select Pupil:
          </label>
          <select
            value={selectedPupilId}
            onChange={(e) => setSelectedPupilId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-extrabold text-sm"
          >
            {pupils.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {activePupil && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-slate-100 font-bold text-slate-700">
              {activePupil.transmission || 'Manual'} • {activePupil.postcode}
            </span>
            <button
              type="button"
              onClick={handleToggleLicenceVerified}
              className={`px-3 py-1.5 rounded-full font-bold ${
                activePupil.licenceVerified
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {activePupil.licenceVerified
                ? '✓ Licence Verified'
                : 'Verify Licence'}
            </button>
          </div>
        )}
      </div>

      {activePupil && (
        <>
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1">
              <p className="font-bold uppercase text-slate-400">Contact</p>
              <p className="font-bold text-slate-900 text-sm">
                {activePupil.name}
              </p>
              <p className="text-slate-600">{activePupil.email}</p>
              <p className="text-slate-600">{activePupil.phone || 'No phone'}</p>
              <p className="text-slate-600">{activePupil.pickupAddress}</p>
            </div>

            <div className="space-y-1">
              <p className="font-bold uppercase text-slate-400">
                DVSA Licence Details
              </p>
              <p className="text-slate-700">
                Driver No:{' '}
                <strong className="font-mono">
                  {activePupil.licenceNumber || 'Not entered'}
                </strong>
              </p>
              <p className="text-slate-700">
                Check Code:{' '}
                <strong className="font-mono">
                  {activePupil.dvlaCheckCode || 'Not sent'}
                </strong>
              </p>
              <p className="text-slate-700">
                Glasses/Lenses:{' '}
                <strong>{activePupil.wearsGlasses ? 'Yes' : 'No'}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <p className="font-bold uppercase text-slate-400">
                Pupil Lesson Rates (£)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <span className="block text-[10px] font-bold text-slate-500">
                    1 Hr
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    value={custom1hInput}
                    onChange={(e) => setCustom1hInput(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-bold text-xs"
                  />
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-slate-500">
                    1.5 Hrs
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    value={custom15hInput}
                    onChange={(e) => setCustom15hInput(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-bold text-xs"
                  />
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-slate-500">
                    2 Hrs
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    value={custom2hInput}
                    onChange={(e) => setCustom2hInput(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-bold text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleSavePupilRates}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Save Pupil Rates
              </button>
              <p className="text-slate-500">
                Block Hours Remaining:{' '}
                <strong>
                  {Number(activePupil.blockHoursRemaining || 0)} hrs
                </strong>
              </p>
            </div>
          </div>

          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-base font-extrabold text-slate-900">
              Lesson & Payment History ({pupilLessons.length})
            </h3>
            {pupilLessons.length === 0 ? (
              <p className="text-xs text-slate-500">No lessons recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pupilLessons.slice(0, 10).map((l) => (
                  <div
                    key={l.id}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span>
                      <strong>{formatReadableDate(l.date)}</strong> ({l.startTime}–
                      {l.endTime}) • {l.status}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold ${
                        l.paid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {l.paymentStatus || (l.paid ? 'Paid' : `£${l.price} Due`)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <SyllabusFlowchartView
            currentUser={activePupil}
            editable={true}
            onUpdateProgress={handleUpdateSyllabus}
          />
        </>
      )}
    </div>
  );
}

// ============================================================================
// INSTRUCTOR VIEW 4: SETTINGS, SECURITY (PIN/BIOMETRICS), PRICING, ROTA, TERMS
// ============================================================================
function InstructorSettingsView({
  currentUser,
  schoolSettings,
  rotaEvents,
  syncRotaFromUrl,
  showToast,
}) {
  const initial1h = Number(schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38);
  const [rate1h, setRate1h] = useState(String(initial1h));
  const [rate15h, setRate15h] = useState(
    String(schoolSettings.rate15h ?? Math.round(initial1h * 1.5 * 100) / 100)
  );
  const [rate2h, setRate2h] = useState(
    String(schoolSettings.rate2h ?? Math.round(initial1h * 2 * 100) / 100)
  );
  const [block10Rate, setBlock10Rate] = useState(
    String(schoolSettings.block10Rate ?? 360)
  );
  const [rotaUrl, setRotaUrl] = useState(schoolSettings.rotaUrl || '');
  const [termsText, setTermsText] = useState(
    schoolSettings.termsText || DEFAULT_TERMS_TEXT
  );
  const [stripeLinks, setStripeLinks] = useState({
    h1: schoolSettings.stripeLinks?.h1 || '',
    h15: schoolSettings.stripeLinks?.h15 || '',
    h2: schoolSettings.stripeLinks?.h2 || '',
    block10: schoolSettings.stripeLinks?.block10 || '',
  });
  const [instPin, setInstPin] = useState(currentUser?.pin || '');
  const [syncing, setSyncing] = useState(false);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!db) return;
    const clean1h = Number(rate1h) || 38;
    const clean15h = Number(rate15h) || Math.round(clean1h * 1.5 * 100) / 100;
    const clean2h = Number(rate2h) || Math.round(clean1h * 2 * 100) / 100;
    const cleanBlock10 = Number(block10Rate) || 360;

    await setDoc(
      doc(db, 'settings', 'schoolConfig'),
      {
        ...schoolSettings,
        hourlyRate: clean1h,
        rate1h: clean1h,
        rate15h: clean15h,
        rate2h: clean2h,
        block10Rate: cleanBlock10,
        rotaUrl: rotaUrl.trim(),
        termsText,
        stripeLinks,
      },
      { merge: true }
    );
    showToast(
      `Lesson pricing saved (1h: £${clean1h}, 1.5h: £${clean15h}, 2h: £${clean2h}, 10-Block: £${cleanBlock10}).`
    );
  };

  const handleSaveInstructorSecurity = async () => {
    if (instPin && !/^\d{4}$/.test(instPin.trim())) {
      showToast('PIN must be 4 digits.', 'error');
      return;
    }
    if (db && currentUser?.id) {
      await updateDoc(doc(db, 'instructors', currentUser.id), {
        pin: instPin.trim(),
      });
    }
    showToast('Instructor 4-digit PIN saved.');
  };

  const handleEnableInstructorBiometrics = async () => {
    try {
      const credId = await enrollDeviceBiometric(currentUser);
      if (db && currentUser?.id) {
        await updateDoc(doc(db, 'instructors', currentUser.id), {
          biometricCredentialId: credId,
        });
      }
      showToast('Biometrics (Face ID / Touch ID) enabled for your instructor account!');
    } catch (err) {
      showToast(err?.message || 'Could not enable biometrics.', 'error');
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    await syncRotaFromUrl(rotaUrl, false);
    setSyncing(false);
  };

  const handleIcsUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !db) return;
    const text = await file.text();
    const parsed = parseIcsEvents(text);
    await Promise.all(
      parsed.map((ev) =>
        setDoc(doc(db, 'rotaEvents', ev.id.replace(/[^a-zA-Z0-9_-]/g, '_')), ev)
      )
    );
    showToast(`Imported ${parsed.length} shift(s) from ${file.name}.`);
  };

  return (
    <div className="space-y-6">
      {/* Instructor Quick Sign-In Security (PIN & Biometrics) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            My Quick Sign-In Security (4-Digit PIN & Biometrics)
          </h2>
          <p className="text-xs text-slate-500">
            Configure your 4-digit PIN or Face ID / Touch ID on this device for fast sign-in.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              4-Digit Quick PIN
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={instPin}
              onChange={(e) =>
                setInstPin(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              placeholder="e.g. 2026"
              className="w-32 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-sm"
            />
          </div>
          <button
            type="button"
            onClick={handleSaveInstructorSecurity}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs"
          >
            Save PIN
          </button>
          <button
            type="button"
            onClick={handleEnableInstructorBiometrics}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
          >
            <Fingerprint className="w-4 h-4" />
            {currentUser?.biometricCredentialId
              ? 'Re-register Biometrics'
              : 'Enable Biometrics / Face ID'}
          </button>
        </div>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Separate Pricing for 1hr, 1.5hr, 2hr & 10-Hour Block */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Lesson & Block Booking Rates
            </h2>
            <p className="text-xs text-slate-500">
              Set individual prices for 1-hour, 1.5-hour, and 2-hour lessons, plus your 10-hour block rate.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                1-Hour Lesson (£)
              </label>
              <input
                type="number"
                step="0.5"
                value={rate1h}
                onChange={(e) => setRate1h(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                1.5-Hour Lesson (£)
              </label>
              <input
                type="number"
                step="0.5"
                value={rate15h}
                onChange={(e) => setRate15h(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                2-Hour Lesson (£)
              </label>
              <input
                type="number"
                step="0.5"
                value={rate2h}
                onChange={(e) => setRate2h(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                10-Hour Block Rate (£)
              </label>
              <input
                type="number"
                step="0.5"
                value={block10Rate}
                onChange={(e) => setBlock10Rate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        {/* Connecteam / Work Rota Sync */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Work Rota & External Calendar Sync (.ics)
              </h2>
              <p className="text-xs text-slate-500">
                Automatically blocks pupil bookings during your Connecteam shifts (plus 1 hour before & after).
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
              Synced Rota Shifts in App: {rotaEvents.length}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Google Calendar / Connecteam .ics URL
            </label>
            <input
              type="text"
              value={rotaUrl}
              onChange={(e) => setRotaUrl(e.target.value)}
              placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              {syncing ? 'Syncing...' : 'Sync Rota URL Now'}
            </button>

            <label className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              Upload .ics File
              <input
                type="file"
                accept=".ics,text/calendar"
                onChange={handleIcsUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Optional Fallback Stripe Payment Links */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Stripe Online Payments (Optional Payment Link Fallbacks)
            </h2>
            <p className="text-xs text-slate-500">
              Dynamic Stripe Checkout is active via Vercel. You can optionally add backup Payment Links below.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={stripeLinks.h1}
              onChange={(e) =>
                setStripeLinks({ ...stripeLinks, h1: e.target.value })
              }
              placeholder="1 Hour Payment Link (https://buy.stripe.com/...)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
            />
            <input
              type="url"
              value={stripeLinks.h15}
              onChange={(e) =>
                setStripeLinks({ ...stripeLinks, h15: e.target.value })
              }
              placeholder="1.5 Hours Payment Link (https://buy.stripe.com/...)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
            />
            <input
              type="url"
              value={stripeLinks.h2}
              onChange={(e) =>
                setStripeLinks({ ...stripeLinks, h2: e.target.value })
              }
              placeholder="2 Hours Payment Link (https://buy.stripe.com/...)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
            />
            <input
              type="url"
              value={stripeLinks.block10}
              onChange={(e) =>
                setStripeLinks({ ...stripeLinks, block10: e.target.value })
              }
              placeholder="10-Hour Block Payment Link (https://buy.stripe.com/...)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
            />
          </div>
        </div>

        {/* Pupil Terms & Conditions */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              Pupil Terms & Conditions
            </h2>
            <button
              type="button"
              onClick={() => setTermsText(DEFAULT_TERMS_TEXT)}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              Reset to Default Template
            </button>
          </div>
          <textarea
            rows={10}
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            className="w-full p-4 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs leading-relaxed"
          />
        </div>

        <button
          type="submit"
          className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow"
        >
          Save All Settings
        </button>
      </form>
    </div>
  );
}

// ============================================================================
// PUPIL VIEW 1: LESSON BOOKING HOMEPAGE
// ============================================================================
function PupilBookingView({
  currentUser,
  lessons,
  rotaEvents,
  unavailability,
  schoolSettings,
  onBookLessons,
  onGoToProfile,
}) {
  const tomorrowStr = addDaysToDateStr(toLocalDateStr(new Date()), 1);
  const [selectedDate, setSelectedDate] = useState(tomorrowStr);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [selectedTime, setSelectedTime] = useState('');
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [pickupChoice, setPickupChoice] = useState(
    currentUser.pickupAddress || ''
  );
  const [notes, setNotes] = useState('');
  const [paymentChoice, setPaymentChoice] = useState('stripe_online');
  const [submitting, setSubmitting] = useState(false);

  const slots = useMemo(
    () =>
      computeSlotAvailability({
        dateStr: selectedDate,
        durationMinutes,
        lessons,
        rotaEvents,
        unavailability,
        workingHours: schoolSettings.workingHours,
      }),
    [
      selectedDate,
      durationMinutes,
      lessons,
      rotaEvents,
      unavailability,
      schoolSettings.workingHours,
    ]
  );

  const availableSlots = slots.filter((s) => s.available);

  useEffect(() => {
    if (
      availableSlots.length > 0 &&
      !availableSlots.some((s) => s.startTime === selectedTime)
    ) {
      setSelectedTime(availableSlots[0].startTime);
    } else if (availableSlots.length === 0) {
      setSelectedTime('');
    }
  }, [availableSlots, selectedTime]);

  const rate1h = getLessonPriceForDuration({
    durationMinutes: 60,
    pupil: currentUser,
    schoolSettings,
  });
  const rate15h = getLessonPriceForDuration({
    durationMinutes: 90,
    pupil: currentUser,
    schoolSettings,
  });
  const rate2h = getLessonPriceForDuration({
    durationMinutes: 120,
    pupil: currentUser,
    schoolSettings,
  });
  const block10Price = Number(schoolSettings.block10Rate ?? 360);

  const hoursPerLesson = durationMinutes / 60;
  const pricePerLesson = getLessonPriceForDuration({
    durationMinutes,
    pupil: currentUser,
    schoolSettings,
  });
  const totalAmount = Math.round(pricePerLesson * repeatWeeks * 100) / 100;
  const hasEnoughBlockCredit =
    Number(currentUser.blockHoursRemaining || 0) >=
    hoursPerLesson * repeatWeeks;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTime) return;
    setSubmitting(true);
    const datesList = Array.from({ length: repeatWeeks }, (_, i) =>
      addDaysToDateStr(selectedDate, i * 7)
    );
    await onBookLessons({
      datesList,
      startTime: selectedTime,
      durationMinutes,
      pickupAddress: pickupChoice || currentUser.pickupAddress,
      notes,
      paymentChoice,
    });
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      {!currentUser.licenceNumber && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-blue-900">
            <strong>Action Required Before 1st Lesson:</strong> Please add your
            16-character UK Driving Licence number & DVSA Check Code.
          </div>
          <button
            type="button"
            onClick={onGoToProfile}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
          >
            Add Licence Details →
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5"
      >
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Book a Driving Lesson
          </h2>
          <p className="text-xs text-slate-500">
            Rates: 1hr £{rate1h.toFixed(2)} • 1.5hrs £{rate15h.toFixed(2)} •
            2hrs £{rate2h.toFixed(2)} • 10-Hour Block £{block10Price.toFixed(2)}{' '}
            (Credits remaining:{' '}
            <strong>{Number(currentUser.blockHoursRemaining || 0)} hrs</strong>)
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Lesson Date
            </label>
            <input
              type="date"
              min={toLocalDateStr(new Date())}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Duration
            </label>
            <select
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
            >
              <option value={60}>1 Hour (£{rate1h.toFixed(2)})</option>
              <option value={90}>1.5 Hours (£{rate15h.toFixed(2)})</option>
              <option value={120}>2 Hours (£{rate2h.toFixed(2)})</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Repeat Weekly
            </label>
            <select
              value={repeatWeeks}
              onChange={(e) => setRepeatWeeks(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold"
            >
              <option value={1}>Single Lesson (1 week)</option>
              <option value={2}>2 Weekly Lessons</option>
              <option value={4}>4 Weekly Lessons</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
            Available Start Times on {formatReadableDate(selectedDate)}
          </label>
          {availableSlots.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No open slots available on this date (instructor working or fully
              booked). Please choose another day.
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {availableSlots.map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  onClick={() => setSelectedTime(slot.startTime)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border transition ${
                    selectedTime === slot.startTime
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-blue-400'
                  }`}
                >
                  {slot.startTime}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Pick-Up Address
            </label>
            <select
              value={pickupChoice}
              onChange={(e) => setPickupChoice(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            >
              {currentUser.pickupAddress && (
                <option value={currentUser.pickupAddress}>
                  Home: {currentUser.pickupAddress}
                </option>
              )}
              {(currentUser.savedLocations || []).map((loc, idx) => (
                <option key={idx} value={`${loc.address}, ${loc.postcode}`}>
                  {loc.label}: {loc.address} ({loc.postcode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Notes for Instructor (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Practise roundabouts or bay parking"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 uppercase">
            Payment Method
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPaymentChoice('stripe_online')}
              className={`p-3.5 rounded-xl border-2 text-left transition ${
                paymentChoice === 'stripe_online'
                  ? 'border-blue-600 bg-blue-50/60'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="text-sm font-extrabold text-slate-900">
                Pay Online Now (£{totalAmount.toFixed(2)})
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Card, Apple Pay, or Google Pay via Stripe
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPaymentChoice('cash')}
              className={`p-3.5 rounded-xl border-2 text-left transition ${
                paymentChoice === 'cash'
                  ? 'border-blue-600 bg-blue-50/60'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="text-sm font-extrabold text-slate-900">
                Pay Cash on Lesson (£{totalAmount.toFixed(2)})
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                If cancelled &lt;48hrs before start, fee is due at start of next lesson
              </p>
            </button>
          </div>

          {hasEnoughBlockCredit && (
            <button
              type="button"
              onClick={() => setPaymentChoice('block_credit')}
              className={`w-full p-3 rounded-xl border-2 text-left text-xs font-bold transition ${
                paymentChoice === 'block_credit'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              Use Prepaid 10-Hour Block Credit ({currentUser.blockHoursRemaining}{' '}
              hrs available)
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={!selectedTime || submitting}
          className={`w-full py-3.5 rounded-xl font-extrabold text-white text-sm shadow transition ${
            !selectedTime || submitting
              ? 'bg-slate-300 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {submitting
            ? 'Booking Lesson...'
            : paymentChoice === 'stripe_online'
            ? `Continue to Online Payment (£${totalAmount.toFixed(2)}) →`
            : `Confirm Lesson Booking (£${totalAmount.toFixed(2)} Cash)`}
        </button>
      </form>
    </div>
  );
}

// ============================================================================
// PUPIL VIEW 2: LESSON DIARY, 48-HR CANCELLATION & COSTS
// ============================================================================
function PupilLessonDiaryAndCostsView({
  currentUser,
  lessons,
  onCancelLesson,
}) {
  const myLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.pupilId === currentUser.id)
        .sort((a, b) =>
          `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)
        ),
    [lessons, currentUser.id]
  );

  const lateFeesOwed = myLessons.filter(
    (l) => l.lateCancellationFeeOwed && !l.paid
  );
  const lateFeeTotal = lateFeesOwed.reduce(
    (sum, l) => sum + Number(l.price || 0),
    0
  );

  return (
    <div className="space-y-6">
      {lateFeesOwed.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-950">
          <strong>Outstanding 48-Hour Late Cancellation Balance:</strong> £
          {lateFeeTotal.toFixed(2)} owed from {lateFeesOwed.length} late-cancelled
          cash lesson(s). As per Terms & Conditions, this will be collected at
          the start of your next lesson alongside that lesson&apos;s fee.
        </div>
      )}

      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          My Booked & Past Lessons
        </h2>

        {myLessons.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            You haven&apos;t booked any lessons yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myLessons.map((l) => {
              const isUpcoming = l.status !== 'cancelled';
              const hrsLeft = hoursUntilLesson(l.date, l.startTime);
              return (
                <div
                  key={l.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">
                        {formatReadableDate(l.date)} • {l.startTime}–{l.endTime}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          l.status === 'cancelled'
                            ? 'bg-red-100 text-red-700'
                            : l.paid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {l.paymentStatus ||
                          (l.paid ? 'Paid' : `£${l.price} Cash Due`)}
                      </span>
                    </div>
                    {l.pickupAddress && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pick-up: {l.pickupAddress}
                      </p>
                    )}
                  </div>

                  {isUpcoming && hrsLeft > 0 && (
                    <button
                      type="button"
                      onClick={() => onCancelLesson(l)}
                      className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold self-start sm:self-center"
                    >
                      {hrsLeft < 48
                        ? 'Cancel (<48h — Fee Applies)'
                        : 'Cancel Lesson'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}