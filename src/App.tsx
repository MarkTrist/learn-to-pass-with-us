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
  Car,
  BookOpen,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Eye,
  EyeOff,
  ExternalLink,
  Upload,
  X,
  Lock,
  CalendarDays,
  Fingerprint,
  Trash2,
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
  GoogleAuthProvider,
  signInWithPopup,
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

const SYLLABUS_LEVEL_LABELS = [
  'Not started',
  'Introduced',
  'Under Full Instruction',
  'Prompted',
  'Seldom Prompted',
  'Independent',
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

  const [dbReady, setDbReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  const [authScreen, setAuthScreen] = useState('signin');
  const [signInMethod, setSignInMethod] = useState('password');
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false);

  const [signUpRole, setSignUpRole] = useState('pupil');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPostcode, setRegPostcode] = useState('PO19');
  const [regTransmission, setRegTransmission] = useState('Manual');
  const [regPassword, setRegPassword] = useState('');

  const [instRegName, setInstRegName] = useState('');
  const [instRegEmail, setInstRegEmail] = useState('');
  const [instRegAdiNumber, setInstRegAdiNumber] = useState('');
  const [instRegPassword, setInstRegPassword] = useState('');

  const [onboardingStep, setOnboardingStep] = useState(1);
  const [obLicenceNumber, setObLicenceNumber] = useState('');
  const [obLicenceExpiry, setObLicenceExpiry] = useState('');
  const [obWearsGlasses, setObWearsGlasses] = useState(false);
  const [obCheckCode, setObCheckCode] = useState('');
  const [obAgreedTerms, setObAgreedTerms] = useState(false);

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

  const [instructorTab, setInstructorTab] = useState('home');
  const [pupilTab, setPupilTab] = useState('book');

  const [toast, setToast] = useState(null);
  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  // ============================================================================
  // FIREBASE AUTH & FIRESTORE REAL-TIME SUBSCRIPTIONS
  // ============================================================================
  useEffect(() => {
    try {
      const savedSession = localStorage.getItem('ltpwu_session_user');
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed && parsed.id && parsed.role) {
          setCurrentUser(parsed);
        }
      }
    } catch {
      // ignore invalid session storage
    }

    if (!hasFirebaseKey || !auth || !db) {
      setDbReady(true);
      return;
    }

    let unsubPupils = () => {};
    let unsubInstructors = () => {};
    let unsubLessons = () => {};
    let unsubRota = () => {};
    let unsubUnavail = () => {};
    let unsubMessages = () => {};
    let unsubSettings = () => {};

    const attachSnapshots = () => {
      unsubPupils = onSnapshot(collection(db, 'pupils'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setPupils(list);
      });
      unsubInstructors = onSnapshot(collection(db, 'instructors'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setInstructors(list);
      });
      unsubLessons = onSnapshot(collection(db, 'lessons'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setLessons(list);
      });
      unsubRota = onSnapshot(collection(db, 'rotaEvents'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setRotaEvents(list);
      });
      unsubUnavail = onSnapshot(collection(db, 'unavailability'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setUnavailability(list);
      });
      unsubMessages = onSnapshot(collection(db, 'messages'), (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setMessages(list);
      });
      unsubSettings = onSnapshot(doc(db, 'settings', 'schoolConfig'), (docSnap) => {
        if (docSnap.exists()) {
          setSchoolSettings((prev) => ({ ...prev, ...docSnap.data() }));
        }
      });
      setDbReady(true);
    };

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        attachSnapshots();
      } else {
        signInAnonymously(auth).catch((err) => {
          console.warn('Anonymous auth skipped, attaching snapshots:', err);
          attachSnapshots();
        });
      }
    });

    return () => {
      unsubAuth();
      unsubPupils();
      unsubInstructors();
      unsubLessons();
      unsubRota();
      unsubUnavail();
      unsubMessages();
      unsubSettings();
    };
  }, []);

  // Keep active user synced with live Firestore profile changes
  useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'pupil' && pupils.length > 0) {
      const livePupil = pupils.find((p) => p.id === currentUser.id);
      if (livePupil) {
        setCurrentUser((prev) => ({ ...prev, ...livePupil, role: 'pupil' }));
      }
    } else if (currentUser.role === 'instructor' && instructors.length > 0) {
      const liveInst = instructors.find((i) => i.id === currentUser.id);
      if (liveInst) {
        setCurrentUser((prev) => ({ ...prev, ...liveInst, role: 'instructor' }));
      }
    }
  }, [pupils, instructors, currentUser?.id, currentUser?.role]);

  // Handle Stripe Checkout return URL params (?payment=success&lessonIds=...)
  useEffect(() => {
    if (typeof window === 'undefined' || !dbReady) return;
    const params = new URLSearchParams(window.location.search);
    const paymentState = params.get('payment');
    const rawIds = params.get('lessonIds') || '';
    if (!paymentState) return;

    const ids = rawIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (paymentState === 'success' && ids.length > 0 && db) {
      Promise.all(
        ids.map((id) =>
          updateDoc(doc(db, 'lessons', id), {
            paid: true,
            paymentMethod: 'stripe_online',
            paymentStatus: 'Paid Online (Stripe)',
          })
        )
      ).then(() => {
        showToast('Online payment confirmed! Your lesson is marked as Paid.');
      });
    } else if (paymentState === 'cancelled') {
      showToast(
        'Online payment was not completed. You can pay cash at your lesson.',
        'info'
      );
    }

    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, document.title, cleanUrl);
  }, [dbReady]);

  // ============================================================================
  // CONNECTEAM / WORK ROTA SYNC HELPER
  // ============================================================================
  const syncRotaFromUrl = async (rawUrl, silent = false) => {
    const cleanInput = String(rawUrl || schoolSettings.rotaUrl || '').trim();
    if (!cleanInput) {
      if (!silent) showToast('Please enter a calendar .ics URL first.', 'error');
      return;
    }

    let resolvedUrl = cleanInput.replace(/^webcal:\/\//i, 'https://');
    if (!resolvedUrl.startsWith('http') && resolvedUrl.includes('@')) {
      resolvedUrl = `https://calendar.google.com/calendar/ical/${encodeURIComponent(
        resolvedUrl
      )}/public/basic.ics`;
    }

    try {
      let icsText = '';
      try {
        const proxyRes = await fetch('/api/sync-rota', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: resolvedUrl }),
        });
        if (proxyRes.ok) {
          icsText = await proxyRes.text();
        } else {
          const errData = await proxyRes.json().catch(() => ({}));
          if (!silent && errData?.error) {
            throw new Error(errData.error);
          }
        }
      } catch (serverErr) {
        if (!silent && serverErr?.message?.includes('HTTP')) {
          throw serverErr;
        }
        const corsFallback = await fetch(
          `https://api.allorigins.win/raw?url=${encodeURIComponent(resolvedUrl)}`
        );
        if (corsFallback.ok) {
          icsText = await corsFallback.text();
        }
      }

      if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
        throw new Error(
          'Could not read calendar feed. If using Google Calendar, paste your "Secret address in iCal format" (.ics) or a direct Connecteam https:// .ics link.'
        );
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
        await setDoc(
          doc(db, 'settings', 'schoolConfig'),
          { rotaUrl: resolvedUrl },
          { merge: true }
        );
      } else {
        setRotaEvents(parsed);
        setSchoolSettings((prev) => ({ ...prev, rotaUrl: resolvedUrl }));
      }

      if (!silent) {
        showToast(
          `Synced ${parsed.length} shift(s) from Connecteam / Calendar and saved link!`
        );
      }
    } catch (err) {
      console.warn('Rota sync error:', err);
      if (!silent) {
        showToast(
          err?.message ||
            'Could not sync rota URL. Try uploading your .ics file directly.',
          'error'
        );
      }
    }
  };

  // ============================================================================
  // UNIFIED SIGN IN (Password, Biometrics, or Google) & SIGN UP
  // ============================================================================
  const completeUserSession = (userObj, role, welcomeMsg) => {
    const sessionUser = { ...userObj, role };
    setCurrentUser(sessionUser);
    localStorage.setItem('ltpwu_session_user', JSON.stringify(sessionUser));
    setSignInPassword('');
    if (welcomeMsg) showToast(welcomeMsg);
  };

  const handleGoogleAuth = async (targetRole = 'pupil') => {
    if (!auth) {
      showToast('Firebase Authentication is not configured.', 'error');
      return;
    }
    setGoogleAuthBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const gUser = result.user;
      const cleanEmail = (gUser?.email || '').trim().toLowerCase();
      const displayName =
        (gUser?.displayName || '').trim() ||
        cleanEmail.split('@')[0] ||
        'Portal User';

      if (!cleanEmail) {
        showToast('Google account did not provide an email address.', 'error');
        return;
      }

      const matchedInstructor = instructors.find(
        (i) => (i.email || '').trim().toLowerCase() === cleanEmail
      );
      if (matchedInstructor) {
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
      if (matchedPupil) {
        completeUserSession(
          matchedPupil,
          'pupil',
          `Welcome back, ${matchedPupil.name}!`
        );
        return;
      }

      if (targetRole === 'instructor') {
        const newInstPayload = {
          name: displayName,
          email: cleanEmail,
          adiNumber: '',
          authProvider: 'google',
          createdAt: new Date().toISOString(),
        };
        let createdId = `inst-${Date.now()}`;
        if (db) {
          const ref = await addDoc(collection(db, 'instructors'), newInstPayload);
          createdId = ref.id;
        } else {
          setInstructors((prev) => [
            ...prev,
            { id: createdId, ...newInstPayload },
          ]);
        }
        completeUserSession(
          { id: createdId, ...newInstPayload },
          'instructor',
          `Instructor account created with Google! Welcome, ${displayName}.`
        );
      } else {
        const default1h = Number(
          schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38
        );
        const newPupilData = {
          name: displayName,
          email: cleanEmail,
          phone: gUser?.phoneNumber || '',
          pickupAddress: '',
          postcode: 'PO19',
          transmission: 'Manual',
          authProvider: 'google',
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
          'Signed up with Google! Complete the 3 quick steps to start booking.'
        );
      }
    } catch (err) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        console.error('Google sign-in error:', err);
        showToast(
          err?.message ||
            'Could not complete Google Sign-In. Ensure Google provider is enabled in Firebase Auth.',
          'error'
        );
      }
    } finally {
      setGoogleAuthBusy(false);
    }
  };

  const handleUnifiedSignIn = (e) => {
    e.preventDefault();
    const cleanEmail = signInEmail.trim().toLowerCase();

    if (!cleanEmail || !signInPassword) {
      showToast('Please enter your email address and password.', 'error');
      return;
    }

    const matchedInstructor = instructors.find(
      (i) => (i.email || '').trim().toLowerCase() === cleanEmail
    );
    if (matchedInstructor) {
      if (
        matchedInstructor.authProvider === 'google' &&
        !matchedInstructor.password
      ) {
        showToast(
          'This account uses Google Sign-In. Please tap "Continue with Google" below.',
          'info'
        );
        return;
      }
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
    if (matchedPupil.authProvider === 'google' && !matchedPupil.password) {
      showToast(
        'This account uses Google Sign-In. Please tap "Continue with Google" below.',
        'info'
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
        'Biometrics is not set up on this device yet. Sign in with your password or Google once, then tap "Enable Biometrics" in your settings.',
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
  };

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

  const handleDeletePupilAccount = async (pupilToDelete) => {
    if (!pupilToDelete?.id) return;
    try {
      if (db) {
        await deleteDoc(doc(db, 'pupils', pupilToDelete.id));
        const pupilLessons = lessons.filter((l) => l.pupilId === pupilToDelete.id);
        await Promise.all(
          pupilLessons.map((l) => deleteDoc(doc(db, 'lessons', l.id)))
        );
        const pupilMsgs = messages.filter((m) => m.pupilId === pupilToDelete.id);
        await Promise.all(
          pupilMsgs.map((m) => deleteDoc(doc(db, 'messages', m.id)))
        );
      } else {
        setPupils((prev) => prev.filter((p) => p.id !== pupilToDelete.id));
        setLessons((prev) => prev.filter((l) => l.pupilId !== pupilToDelete.id));
        setMessages((prev) => prev.filter((m) => m.pupilId !== pupilToDelete.id));
      }

      if (currentUser?.role === 'pupil' && currentUser.id === pupilToDelete.id) {
        localStorage.removeItem('ltpwu_biometric_profile');
        handleLogout();
        showToast('Your pupil account has been permanently deleted.', 'info');
      } else {
        showToast(`Deleted pupil profile: ${pupilToDelete.name}.`);
      }
    } catch (err) {
      console.error('Delete pupil account failed:', err);
      showToast('Could not delete pupil profile. Please try again.', 'error');
    }
  };

  const handleDeleteInstructorAccount = async (instructorToDelete) => {
    if (!instructorToDelete?.id) return;
    try {
      if (db) {
        await deleteDoc(doc(db, 'instructors', instructorToDelete.id));
      } else {
        setInstructors((prev) =>
          prev.filter((i) => i.id !== instructorToDelete.id)
        );
      }
      localStorage.removeItem('ltpwu_biometric_profile');
      handleLogout();
      showToast('Your instructor account has been permanently deleted.', 'info');
    } catch (err) {
      console.error('Delete instructor account failed:', err);
      showToast('Could not delete instructor account.', 'error');
    }
  };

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
              Driving School Portal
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
                <button
                  type="button"
                  disabled={googleAuthBusy}
                  onClick={() => handleGoogleAuth('pupil')}
                  className="w-full py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm shadow-sm transition flex items-center justify-center gap-2.5"
                >
                  <GoogleLogoIcon />
                  {googleAuthBusy
                    ? 'Connecting to Google...'
                    : 'Continue with Google'}
                </button>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-[11px] font-bold uppercase text-slate-400">
                    or
                  </span>
                  <div className="border-t border-slate-200 w-full" />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                    Sign-In Method (Pupils & Instructors)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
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
                      Google once, then enable Biometrics in your settings.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleUnifiedSignIn} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>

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

                    <button
                      type="submit"
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition"
                    >
                      Sign In with Password
                    </button>
                  </form>
                )}
              </div>
            ) : (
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

                <button
                  type="button"
                  disabled={googleAuthBusy}
                  onClick={() => handleGoogleAuth(signUpRole)}
                  className="w-full py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm shadow-sm transition flex items-center justify-center gap-2.5"
                >
                  <GoogleLogoIcon />
                  {googleAuthBusy
                    ? 'Connecting to Google...'
                    : `Sign Up with Google (${
                        signUpRole === 'instructor' ? 'Instructor' : 'Pupil'
                      })`}
                </button>

                <div className="relative flex items-center justify-center">
                  <div className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-[11px] font-bold uppercase text-slate-400">
                    or register with email
                  </span>
                  <div className="border-t border-slate-200 w-full" />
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
                    <div className="grid grid-cols-2 gap-3">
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
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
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

  // 3-STEP PUPIL ONBOARDING WIZARD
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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 block leading-none">
                Learn To Pass With Us
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                {currentUser.role === 'instructor'
                  ? `Instructor Portal • ${currentUser.name}`
                  : `Pupil Portal • ${currentUser.name}`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
          {currentUser.role === 'instructor' ? (
            <>
              <NavTabButton
                active={instructorTab === 'home'}
                onClick={() => setInstructorTab('home')}
                icon={<Calendar className="w-4 h-4" />}
                label="Home & Today"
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
                label={`Pupils (${pupils.length})`}
              />
              <NavTabButton
                active={instructorTab === 'messages'}
                onClick={() => setInstructorTab('messages')}
                icon={<MessageSquare className="w-4 h-4" />}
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
                label="Book Lessons"
              />
              <NavTabButton
                active={pupilTab === 'lessons'}
                onClick={() => setPupilTab('lessons')}
                icon={<CalendarDays className="w-4 h-4" />}
                label="My Lessons"
              />
              <NavTabButton
                active={pupilTab === 'progress'}
                onClick={() => setPupilTab('progress')}
                icon={<BookOpen className="w-4 h-4" />}
                label="Progress"
              />
              <NavTabButton
                active={pupilTab === 'messages'}
                onClick={() => setPupilTab('messages')}
                icon={<MessageSquare className="w-4 h-4" />}
                label="Messages"
                badge={unreadMessagesCount}
              />
              <NavTabButton
                active={pupilTab === 'profile'}
                onClick={() => setPupilTab('profile')}
                icon={<User className="w-4 h-4" />}
                label="Licence & Profile"
              />
            </>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {currentUser.role === 'instructor' ? (
          <>
            {instructorTab === 'home' && (
              <InstructorHomeView
                pupils={pupils}
                lessons={lessons}
                rotaEvents={rotaEvents}
                schoolSettings={schoolSettings}
                onCancelLesson={(l) => handleCancelLesson(l, 'instructor')}
                showToast={showToast}
              />
            )}
            {instructorTab === 'diary' && (
              <GoogleStyleDiaryView
                pupils={pupils}
                lessons={lessons}
                rotaEvents={rotaEvents}
                unavailability={unavailability}
                schoolSettings={schoolSettings}
                onCancelLesson={(l) => handleCancelLesson(l, 'instructor')}
                showToast={showToast}
              />
            )}
            {instructorTab === 'pupils' && (
              <InstructorPupilsDirectoryView
                pupils={pupils}
                schoolSettings={schoolSettings}
                onDeletePupil={handleDeletePupilAccount}
                showToast={showToast}
              />
            )}
            {instructorTab === 'messages' && (
              <MessagesView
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
                syncRotaFromUrl={syncRotaFromUrl}
                onDeleteOwnAccount={() =>
                  handleDeleteInstructorAccount(currentUser)
                }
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
              />
            )}
            {pupilTab === 'lessons' && (
              <PupilLessonDiaryAndCostsView
                currentUser={currentUser}
                lessons={lessons}
                onCancelLesson={(l) => handleCancelLesson(l, 'pupil')}
              />
            )}
            {pupilTab === 'progress' && (
              <SyllabusProgressView
                pupil={currentUser}
                editable={false}
                showToast={showToast}
              />
            )}
            {pupilTab === 'messages' && (
              <MessagesView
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
                onDeleteOwnAccount={() => handleDeletePupilAccount(currentUser)}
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
// SYLLABUS / PROGRESS VIEW (Matches 5-Module & 5-Node Progress Bar Layout)
// ============================================================================
function SyllabusProgressView({ pupil, editable = false, showToast }) {
  const progressMap = pupil?.syllabusProgress || {};

  const handleSetTopicLevel = async (topicId, clickedLevel) => {
    if (!editable || !pupil?.id) return;
    const currentLevel = Number(progressMap[topicId] || 0);
    const nextLevel = currentLevel === clickedLevel ? clickedLevel - 1 : clickedLevel;
    const updatedProgress = {
      ...progressMap,
      [topicId]: Math.max(0, Math.min(5, nextLevel)),
    };

    if (db) {
      await updateDoc(doc(db, 'pupils', pupil.id), {
        syllabusProgress: updatedProgress,
      });
    }
    if (showToast) {
      showToast(`Updated to: ${SYLLABUS_LEVEL_LABELS[updatedProgress[topicId]]}`);
    }
  };

  return (
    <div className="space-y-6">
      {DVSA_SYLLABUS_TOPICS.map((group) => {
        const totalMax = group.items.length * 5;
        const currentSum = group.items.reduce(
          (sum, item) => sum + Number(progressMap[item.id] || 0),
          0
        );
        const pct = totalMax > 0 ? Math.round((currentSum / totalMax) * 100) : 0;
        const radius = 12;
        const circumference = 2 * Math.PI * radius;
        const strokeDashoffset = circumference - (pct / 100) * circumference;

        return (
          <div
            key={group.category}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
          >
            <div className="bg-slate-100/90 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {group.category}
              </h3>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-extrabold text-slate-800">
                  {pct}%
                </span>
                <svg className="w-7 h-7 -rotate-90" viewBox="0 0 32 32">
                  <circle
                    cx="16"
                    cy="16"
                    r={radius}
                    fill="none"
                    stroke="#cbd5e1"
                    strokeWidth="3.5"
                  />
                  {pct > 0 && (
                    <circle
                      cx="16"
                      cy="16"
                      r={radius}
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth="3.5"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              </div>
            </div>

            <div className="p-5 space-y-5 divide-y divide-slate-100">
              {group.items.map((item, idx) => {
                const level = Number(progressMap[item.id] || 0);
                const isComplete = level === 5;
                const fillColor = isComplete
                  ? 'bg-emerald-500'
                  : level > 0
                  ? 'bg-amber-500'
                  : 'bg-slate-200';
                const fillWidthPct =
                  level <= 1 ? 0 : ((level - 1) / 4) * 100;

                return (
                  <div
                    key={item.id}
                    className={idx === 0 ? '' : 'pt-4'}
                  >
                    <p className="text-sm font-bold text-slate-900">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 mb-3">
                      {SYLLABUS_LEVEL_LABELS[level] || 'Not started'}
                    </p>

                    <div className="relative flex items-center justify-between py-1">
                      <div className="absolute left-2 right-2 h-1.5 bg-slate-200 rounded-full" />
                      {level > 1 && (
                        <div
                          className={`absolute left-2 h-1.5 rounded-full transition-all ${fillColor}`}
                          style={{ width: `calc(${fillWidthPct}% - 4px)` }}
                        />
                      )}

                      {[1, 2, 3, 4, 5].map((nodeStep) => {
                        const active = level >= nodeStep;
                        const nodeColor = active
                          ? isComplete
                            ? 'bg-emerald-500 border-emerald-500'
                            : 'bg-amber-500 border-amber-500'
                          : 'bg-slate-200 border-slate-200';

                        return (
                          <button
                            key={nodeStep}
                            type="button"
                            disabled={!editable}
                            onClick={() => handleSetTopicLevel(item.id, nodeStep)}
                            title={`${item.title}: ${SYLLABUS_LEVEL_LABELS[nodeStep]}`}
                            className={`relative z-10 w-4 h-4 rounded-full border-2 transition ${nodeColor} ${
                              editable
                                ? 'cursor-pointer hover:scale-125'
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
  );
}

// ============================================================================
// INSTRUCTOR VIEW 1: HOME & TODAY'S SCHEDULE
// ============================================================================
function InstructorHomeView({
  pupils,
  lessons,
  rotaEvents,
  schoolSettings,
  onCancelLesson,
  showToast,
}) {
  const todayStr = toLocalDateStr(new Date());
  const todaysLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.date === todayStr && l.status !== 'cancelled')
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [lessons, todayStr]
  );

  const todaysShifts = useMemo(
    () => rotaEvents.filter((r) => r.date === todayStr),
    [rotaEvents, todayStr]
  );

  const upcomingLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.date > todayStr && l.status !== 'cancelled')
        .sort((a, b) =>
          `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
        )
        .slice(0, 8),
    [lessons, todayStr]
  );

  const handleMarkPaidCash = async (lesson) => {
    if (!db) return;
    await updateDoc(doc(db, 'lessons', lesson.id), {
      paid: true,
      paymentStatus: 'Paid Cash on Lesson',
    });
    showToast(`Marked ${lesson.pupilName}'s lesson as Paid.`);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-500 uppercase">
            Today&apos;s Lessons
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            {todaysLessons.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-500 uppercase">
            Active Pupils
          </p>
          <p className="text-2xl font-extrabold text-blue-600 mt-1">
            {pupils.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-500 uppercase">
            Today&apos;s Work Shifts
          </p>
          <p className="text-2xl font-extrabold text-indigo-600 mt-1">
            {todaysShifts.length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold text-slate-500 uppercase">
            1-Hr / 10-Block Rate
          </p>
          <p className="text-lg font-extrabold text-emerald-600 mt-1">
            £{schoolSettings.rate1h ?? schoolSettings.hourlyRate ?? 38} / £
            {schoolSettings.block10Rate ?? 360}
          </p>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Today ({formatReadableDate(todayStr)})
        </h2>

        {todaysShifts.map((s) => (
          <div
            key={s.id}
            className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-900"
          >
            Work Shift: {s.title} (
            {s.allDay
              ? 'All Day'
              : `${minutesToTime(s.startMinutes)} – ${minutesToTime(s.endMinutes)}`}
            )
          </div>
        ))}

        {todaysLessons.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            No driving lessons scheduled for today.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {todaysLessons.map((l) => (
              <div
                key={l.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-extrabold text-sm text-slate-900">
                    {l.startTime}–{l.endTime} • {l.pupilName} (
                    {formatDurationLabel(Number(l.durationMinutes || 60))})
                  </p>
                  {l.pickupAddress && (
                    <p className="text-xs text-slate-500">
                      Pick-up: {l.pickupAddress}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!l.paid ? (
                    <button
                      type="button"
                      onClick={() => handleMarkPaidCash(l)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      Mark £{l.price} Paid
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      ✓ Paid
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onCancelLesson(l)}
                    className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-lg font-extrabold text-slate-900">
          Upcoming Lessons
        </h2>
        {upcomingLessons.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming lessons booked.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {upcomingLessons.map((l) => (
              <div
                key={l.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-bold text-slate-900">
                    {formatReadableDate(l.date)} • {l.startTime}–{l.endTime}
                  </span>{' '}
                  — <span className="font-semibold text-blue-700">{l.pupilName}</span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    l.paid
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {l.paid ? 'Paid' : `£${l.price} Cash Due`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// INSTRUCTOR VIEW 2: DIARY & MANUAL BOOKING / TIME BLOCKS
// ============================================================================
function GoogleStyleDiaryView({
  pupils,
  lessons,
  rotaEvents,
  unavailability,
  schoolSettings,
  onCancelLesson,
  showToast,
}) {
  const [selectedDate, setSelectedDate] = useState(toLocalDateStr(new Date()));
  const [pupilId, setPupilId] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [blockReason, setBlockReason] = useState('');

  const dayLessons = lessons
    .filter((l) => l.date === selectedDate && l.status !== 'cancelled')
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const dayShifts = rotaEvents.filter((r) => r.date === selectedDate);
  const dayBlocks = unavailability.filter((u) => u.date === selectedDate);

  const handleAddManualLesson = async (e) => {
    e.preventDefault();
    const pupil = pupils.find((p) => p.id === pupilId);
    if (!pupil || !db) {
      showToast('Please select a pupil first.', 'error');
      return;
    }
    const price = getLessonPriceForDuration({
      durationMinutes,
      pupil,
      schoolSettings,
    });
    await addDoc(collection(db, 'lessons'), {
      pupilId: pupil.id,
      pupilName: pupil.name,
      pupilEmail: pupil.email || '',
      date: selectedDate,
      startTime,
      endTime: minutesToTime(timeToMinutes(startTime) + durationMinutes),
      durationMinutes,
      pickupAddress: pupil.pickupAddress || '',
      status: 'confirmed',
      price,
      paid: false,
      paymentMethod: 'cash',
      paymentStatus: 'Cash Due on Lesson',
      createdAt: new Date().toISOString(),
    });
    showToast(`Added lesson for ${pupil.name} on ${formatReadableDate(selectedDate)}.`);
  };

  const handleAddUnavailability = async (e) => {
    e.preventDefault();
    if (!db) return;
    await addDoc(collection(db, 'unavailability'), {
      date: selectedDate,
      allDay: true,
      reason: blockReason.trim() || 'Blocked Off',
      createdAt: new Date().toISOString(),
    });
    setBlockReason('');
    showToast(`Blocked off ${formatReadableDate(selectedDate)}.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, -1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, 1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <span className="text-sm font-extrabold text-slate-800">
          {formatReadableDate(selectedDate)}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            Schedule & Shifts on {formatReadableDate(selectedDate)}
          </h2>

          {dayShifts.map((s) => (
            <div
              key={s.id}
              className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-900"
            >
              Connecteam Shift: {s.title} (
              {s.allDay
                ? 'All Day'
                : `${minutesToTime(s.startMinutes)} – ${minutesToTime(s.endMinutes)}`}
              )
            </div>
          ))}

          {dayBlocks.map((b) => (
            <div
              key={b.id}
              className="p-3 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-between text-xs font-bold text-slate-800"
            >
              <span>Unavailable: {b.reason}</span>
              {db && (
                <button
                  type="button"
                  onClick={() => deleteDoc(doc(db, 'unavailability', b.id))}
                  className="text-red-600 hover:underline"
                >
                  Remove
                </button>
              )}
            </div>
          ))}

          {dayLessons.length === 0 ? (
            <p className="text-xs text-slate-500">
              No lessons booked on this date.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {dayLessons.map((l) => (
                <div
                  key={l.id}
                  className="py-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {l.startTime}–{l.endTime} • {l.pupilName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {l.pickupAddress || 'No pick-up set'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCancelLesson(l)}
                    className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <form
            onSubmit={handleAddManualLesson}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3.5"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Add Lesson Manually
            </h3>
            <select
              value={pupilId}
              onChange={(e) => setPupilId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            >
              <option value="">Select pupil...</option>
              {pupils.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              >
                <option value={60}>1 Hour</option>
                <option value={90}>1.5 Hours</option>
                <option value={120}>2 Hours</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
            >
              Save Lesson to Diary
            </button>
          </form>

          <form
            onSubmit={handleAddUnavailability}
            className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3"
          >
            <h3 className="text-base font-extrabold text-slate-900">
              Block Off Day
            </h3>
            <input
              type="text"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Reason (e.g. Holiday / Car Service)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs"
            >
              Block Entire Day
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// INSTRUCTOR VIEW 3: PUPILS DIRECTORY, LICENCE VERIFICATION & SYLLABUS
// ============================================================================
function InstructorPupilsDirectoryView({
  pupils,
  schoolSettings,
  onDeletePupil,
  showToast,
}) {
  const [selectedPupilId, setSelectedPupilId] = useState(pupils[0]?.id || '');
  const selectedPupil =
    pupils.find((p) => p.id === selectedPupilId) || pupils[0] || null;

  const [custom1h, setCustom1h] = useState('');
  const [custom15h, setCustom15h] = useState('');
  const [custom2h, setCustom2h] = useState('');
  const [blockHoursAdd, setBlockHoursAdd] = useState('10');
  const [confirmDeletePupilId, setConfirmDeletePupilId] = useState('');

  useEffect(() => {
    if (selectedPupil) {
      setConfirmDeletePupilId('');
      setCustom1h(
        selectedPupil.customRate1h !== undefined
          ? String(selectedPupil.customRate1h)
          : ''
      );
      setCustom15h(
        selectedPupil.customRate15h !== undefined
          ? String(selectedPupil.customRate15h)
          : ''
      );
      setCustom2h(
        selectedPupil.customRate2h !== undefined
          ? String(selectedPupil.customRate2h)
          : ''
      );
    }
  }, [selectedPupil?.id]);

  const handleVerifyLicence = async () => {
    if (!selectedPupil || !db) return;
    await updateDoc(doc(db, 'pupils', selectedPupil.id), {
      licenceVerified: !selectedPupil.licenceVerified,
    });
    showToast(
      !selectedPupil.licenceVerified
        ? `Verified ${selectedPupil.name}'s driving licence.`
        : 'Marked licence as unverified.'
    );
  };

  const handleSavePupilRates = async () => {
    if (!selectedPupil || !db) return;
    await updateDoc(doc(db, 'pupils', selectedPupil.id), {
      customRate1h: custom1h.trim() === '' ? '' : Number(custom1h),
      customRate15h: custom15h.trim() === '' ? '' : Number(custom15h),
      customRate2h: custom2h.trim() === '' ? '' : Number(custom2h),
    });
    showToast(`Saved custom rates for ${selectedPupil.name}.`);
  };

  const handleAddBlockHours = async () => {
    if (!selectedPupil || !db) return;
    const addVal = Number(blockHoursAdd) || 0;
    const nextTotal = Number(selectedPupil.blockHoursRemaining || 0) + addVal;
    await updateDoc(doc(db, 'pupils', selectedPupil.id), {
      blockHoursRemaining: nextTotal,
    });
    showToast(
      `Added ${addVal} block hours to ${selectedPupil.name} (Total: ${nextTotal} hrs).`
    );
  };

  if (pupils.length === 0) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
        No pupils registered yet. Once pupils sign up, they will appear here.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2 h-fit">
        <h2 className="text-sm font-extrabold text-slate-900 px-2 py-1">
          Registered Pupils ({pupils.length})
        </h2>
        {pupils.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedPupilId(p.id)}
            className={`w-full text-left px-3.5 py-3 rounded-xl transition ${
              selectedPupil?.id === p.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'hover:bg-slate-100 text-slate-800'
            }`}
          >
            <p className="font-extrabold text-sm">{p.name}</p>
            <p
              className={`text-xs ${
                selectedPupil?.id === p.id ? 'text-blue-100' : 'text-slate-500'
              }`}
            >
              {p.transmission || 'Manual'} • {p.postcode || 'PO19'}
            </p>
          </button>
        ))}
      </div>

      {selectedPupil && (
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {selectedPupil.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedPupil.email} • {selectedPupil.phone || 'No phone'} •{' '}
                  {selectedPupil.pickupAddress || 'No address'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleVerifyLicence}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                  selectedPupil.licenceVerified
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {selectedPupil.licenceVerified
                  ? '✓ Licence Verified'
                  : 'Verify Physical Licence'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">Driver Number</span>
                <strong className="font-mono text-slate-900">
                  {selectedPupil.licenceNumber || 'Not entered'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">DVSA Check Code</span>
                <strong className="font-mono text-slate-900">
                  {selectedPupil.dvlaCheckCode || 'Not entered'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">Glasses / Expiry</span>
                <strong className="text-slate-900">
                  {selectedPupil.wearsGlasses ? 'Wears Glasses' : 'No Glasses'} •{' '}
                  {selectedPupil.licenceExpiry || 'N/A'}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end pt-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Custom 1h (£)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={custom1h}
                  onChange={(e) => setCustom1h(e.target.value)}
                  placeholder={`Default £${schoolSettings.rate1h ?? 38}`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Custom 1.5h (£)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={custom15h}
                  onChange={(e) => setCustom15h(e.target.value)}
                  placeholder={`Default £${schoolSettings.rate15h ?? 57}`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Custom 2h (£)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={custom2h}
                  onChange={(e) => setCustom2h(e.target.value)}
                  placeholder={`Default £${schoolSettings.rate2h ?? 76}`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleSavePupilRates}
                className="py-2 px-4 rounded-xl bg-blue-600 text-white font-bold text-xs"
              >
                Save Rates
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-700">
                10-Hour Block Balance:{' '}
                <strong>{Number(selectedPupil.blockHoursRemaining || 0)} hrs</strong>
              </span>
              <input
                type="number"
                step="1"
                value={blockHoursAdd}
                onChange={(e) => setBlockHoursAdd(e.target.value)}
                className="w-20 px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold"
              />
              <button
                type="button"
                onClick={handleAddBlockHours}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                + Credit Block Hours
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              {confirmDeletePupilId === selectedPupil.id ? (
                <div className="w-full p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-red-900">
                    Permanently delete {selectedPupil.name}&apos;s profile,
                    lessons, and messages?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePupilId('')}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
                    >
                      Keep Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeletePupilId('');
                        onDeletePupil(selectedPupil);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Yes, Delete Pupil
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeletePupilId(selectedPupil.id)}
                  className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Pupil Profile
                </button>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-base font-extrabold text-slate-900 mb-3">
              Syllabus Progress (Tap dots 1–5 to update)
            </h3>
            <SyllabusProgressView
              pupil={selectedPupil}
              editable={true}
              showToast={showToast}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// INSTRUCTOR & PUPIL MESSAGING VIEW
// ============================================================================
function MessagesView({ currentUser, pupils, messages, showToast }) {
  const [selectedPupilId, setSelectedPupilId] = useState(
    currentUser.role === 'pupil' ? currentUser.id : pupils[0]?.id || ''
  );
  const [draft, setDraft] = useState('');

  const activePupilId =
    currentUser.role === 'pupil'
      ? currentUser.id
      : selectedPupilId || pupils[0]?.id || '';

  const threadMessages = useMemo(
    () =>
      messages
        .filter((m) => m.pupilId === activePupilId)
        .sort((a, b) =>
          String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
        ),
    [messages, activePupilId]
  );

  useEffect(() => {
    if (!db || !activePupilId) return;
    threadMessages.forEach((m) => {
      if (
        currentUser.role === 'instructor' &&
        m.senderRole === 'pupil' &&
        !m.readByInstructor
      ) {
        updateDoc(doc(db, 'messages', m.id), { readByInstructor: true });
      } else if (
        currentUser.role === 'pupil' &&
        m.senderRole === 'instructor' &&
        !m.readByPupil
      ) {
        updateDoc(doc(db, 'messages', m.id), { readByPupil: true });
      }
    });
  }, [threadMessages, currentUser.role, activePupilId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !activePupilId || !db) return;
    const pupilObj = pupils.find((p) => p.id === activePupilId);
    await addDoc(collection(db, 'messages'), {
      pupilId: activePupilId,
      pupilName: pupilObj?.name || currentUser.name,
      senderRole: currentUser.role,
      text: draft.trim(),
      createdAt: new Date().toISOString(),
      readByInstructor: currentUser.role === 'instructor',
      readByPupil: currentUser.role === 'pupil',
    });
    setDraft('');
    if (showToast) showToast('Message sent.');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {currentUser.role === 'instructor' && pupils.length > 0 && (
        <div className="p-4 border-b border-slate-200 flex items-center gap-3">
          <span className="text-xs font-bold text-slate-600 uppercase">
            Conversation with:
          </span>
          <select
            value={activePupilId}
            onChange={(e) => setSelectedPupilId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
          >
            {pupils.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="p-5 space-y-3 max-h-96 overflow-y-auto bg-slate-50">
        {threadMessages.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            No messages yet. Send a message below.
          </p>
        ) : (
          threadMessages.map((m) => {
            const isMine = m.senderRole === currentUser.role;
            return (
              <div
                key={m.id}
                className={`flex flex-col max-w-md rounded-2xl px-4 py-2.5 text-xs sm:text-sm ${
                  isMine
                    ? 'ml-auto bg-blue-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-900'
                }`}
              >
                <span>{m.text}</span>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleSend}
        className="p-4 border-t border-slate-200 flex items-center gap-2"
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
          className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs inline-flex items-center gap-1.5"
        >
          <Send className="w-4 h-4" />
          Send
        </button>
      </form>
    </div>
  );
}

// ============================================================================
// PUPIL VIEW 4: MY UK DRIVING LICENCE, BIOMETRICS, LOCATIONS
// ============================================================================
function PupilProfileAndLicenceView({
  currentUser,
  schoolSettings,
  onDeleteOwnAccount,
  showToast,
}) {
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

  const [locLabel, setLocLabel] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locPostcode, setLocPostcode] = useState('PO19');
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);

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
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Quick Sign-In Security (Biometrics)
          </h2>
          <p className="text-xs text-slate-500">
            Register Face ID / Touch ID on this device for one-tap sign-in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
        <h3 className="text-base font-extrabold text-slate-900">
          Agreed Terms & Conditions
        </h3>
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-line leading-relaxed max-h-60 overflow-y-auto">
          {schoolSettings.termsText || DEFAULT_TERMS_TEXT}
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-red-200 shadow-sm space-y-3">
        <div>
          <h3 className="text-base font-extrabold text-red-700">
            Delete My Pupil Account
          </h3>
          <p className="text-xs text-slate-600">
            Permanently remove your pupil profile, progress tracker, and lesson
            history from Learn To Pass With Us.
          </p>
        </div>

        {confirmDeleteAccount ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-red-900">
              Are you sure? This action cannot be undone.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(false)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDeleteOwnAccount}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Permanently Delete My Account
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteAccount(true)}
            className="px-4 py-2.5 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            Delete My Account
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SHARED UI HELPERS (GOOGLE LOGO, NAV TAB & TOAST BANNER)
// ============================================================================
function GoogleLogoIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.275c0-.85-.075-1.675-.215-2.475H12v4.685h6.445c-.28 1.495-1.125 2.765-2.395 3.615v3.005h3.875c2.265-2.085 3.565-5.16 3.565-8.83z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.955-1.075 7.94-2.91l-3.875-3.005c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.1C3.255 21.31 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.285 14.29c-.24-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29v-3.1H1.28C.465 8.235 0 10.065 0 12s.465 3.765 1.28 5.39l4.005-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.19 15.235 0 12 0 7.31 0 3.255 2.69 1.28 6.61l4.005 3.1c.945-2.835 3.59-4.96 6.715-4.96z"
      />
    </svg>
  );
}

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
// INSTRUCTOR VIEW 4: SETTINGS, SECURITY (BIOMETRICS), PRICING, ROTA, TERMS
// ============================================================================
function InstructorSettingsView({
  currentUser,
  schoolSettings,
  rotaEvents,
  syncRotaFromUrl,
  onDeleteOwnAccount,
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
  const [syncing, setSyncing] = useState(false);
  const [confirmDeleteInstructor, setConfirmDeleteInstructor] = useState(false);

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
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            My Quick Sign-In Security (Biometrics)
          </h2>
          <p className="text-xs text-slate-500">
            Configure Face ID / Touch ID on this device for fast sign-in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Connecteam / Google Calendar .ics URL (or Calendar ID)
              </label>
              <button
                type="button"
                onClick={() =>
                  setRotaUrl(
                    `https://calendar.google.com/calendar/ical/${encodeURIComponent(
                      DEFAULT_ROTA_CALENDAR_ID
                    )}/public/basic.ics`
                  )
                }
                className="text-[11px] font-bold text-indigo-600 hover:underline"
              >
                Use Default Connecteam Calendar
              </button>
            </div>
            <input
              type="text"
              value={rotaUrl}
              onChange={(e) => setRotaUrl(e.target.value)}
              placeholder="Paste Connecteam webcal:// / https:// .ics link or Google Secret iCal URL"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1.5">
              Tip: In Connecteam, copy your Schedule Calendar Sync link (
              <code>webcal://...</code> or <code>https://...</code>), or in
              Google Calendar go to{' '}
              <strong>Settings & sharing → Secret address in iCal format</strong>{' '}
              and click <strong>Sync Rota URL Now</strong>.
            </p>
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

      <div className="bg-white p-6 rounded-2xl border border-red-200 shadow-sm space-y-3">
        <div>
          <h3 className="text-base font-extrabold text-red-700">
            Delete My Instructor Account
          </h3>
          <p className="text-xs text-slate-600">
            Permanently remove your instructor login profile ({currentUser?.email})
            from Learn To Pass With Us.
          </p>
        </div>

        {confirmDeleteInstructor ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-red-900">
              Are you sure you want to delete your instructor profile?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteInstructor(false)}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onDeleteOwnAccount}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Permanently Delete My Account
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDeleteInstructor(true)}
            className="px-4 py-2.5 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            Delete My Instructor Account
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// PUPIL VIEW 1: BOOK LESSONS (SINGLE, REPEAT, OR 10-HOUR BLOCK)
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
  const [selectedDate, setSelectedDate] = useState(() =>
    addDaysToDateStr(toLocalDateStr(new Date()), 1)
  );
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [bookingMode, setBookingMode] = useState('single'); // 'single' | 'repeat4' | 'block10'
  const [pickupChoice, setPickupChoice] = useState(
    currentUser.pickupAddress || ''
  );
  const [notes, setNotes] = useState('');
  const [paymentChoice, setPaymentChoice] = useState('cash');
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

  useEffect(() => {
    setSelectedSlot('');
  }, [selectedDate, durationMinutes]);

  const datesList = useMemo(() => {
    if (bookingMode === 'repeat4') {
      return [0, 7, 14, 21].map((offset) =>
        addDaysToDateStr(selectedDate, offset)
      );
    }
    if (bookingMode === 'block10') {
      const sessionsCount = Math.max(1, Math.floor(600 / durationMinutes));
      return Array.from({ length: sessionsCount }, (_, idx) =>
        addDaysToDateStr(selectedDate, idx * 7)
      );
    }
    return [selectedDate];
  }, [bookingMode, selectedDate, durationMinutes]);

  const singleLessonPrice = getLessonPriceForDuration({
    durationMinutes,
    pupil: currentUser,
    schoolSettings,
  });

  const totalCost =
    bookingMode === 'block10'
      ? Number(schoolSettings.block10Rate ?? 360)
      : Math.round(singleLessonPrice * datesList.length * 100) / 100;

  const blockCredits = Number(currentUser.blockHoursRemaining || 0);
  const hoursNeeded = (durationMinutes / 60) * datesList.length;
  const hasEnoughBlockCredit = blockCredits >= hoursNeeded;

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setSubmitting(true);
    try {
      await onBookLessons({
        datesList,
        startTime: selectedSlot,
        durationMinutes,
        pickupAddress: pickupChoice || currentUser.pickupAddress || '',
        notes,
        paymentChoice,
      });
      setSelectedSlot('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!currentUser.licenceVerified && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-900">
            <strong>Reminder:</strong> Please make sure your UK Driving Licence
            number & DVSA Check Code are entered before your first lesson.
          </div>
          <button
            type="button"
            onClick={onGoToProfile}
            className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold"
          >
            Update Licence Details
          </button>
        </div>
      )}

      <form
        onSubmit={handleConfirmBooking}
        className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Book a Driving Lesson
            </h2>
            <p className="text-xs text-slate-500">
              Choose your lesson length, date, and an available time slot.
            </p>
          </div>
          {blockCredits > 0 && (
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
              Block Balance: {blockCredits} hrs
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { mins: 60, label: '1 Hour' },
            { mins: 90, label: '1.5 Hours' },
            { mins: 120, label: '2 Hours' },
          ].map((opt) => {
            const optPrice = getLessonPriceForDuration({
              durationMinutes: opt.mins,
              pupil: currentUser,
              schoolSettings,
            });
            return (
              <button
                key={opt.mins}
                type="button"
                onClick={() => setDurationMinutes(opt.mins)}
                className={`p-3.5 rounded-xl border text-left transition ${
                  durationMinutes === opt.mins
                    ? 'border-blue-600 bg-blue-50 text-blue-900 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="block font-extrabold text-sm">{opt.label}</span>
                <span className="text-xs font-bold text-slate-500">
                  £{optPrice.toFixed(2)} per lesson
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Lesson Date
            </label>
            <input
              type="date"
              min={toLocalDateStr(new Date())}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Booking Frequency
            </label>
            <select
              value={bookingMode}
              onChange={(e) => setBookingMode(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
            >
              <option value="single">Single Lesson</option>
              <option value="repeat4">Weekly Repeat (4 Weeks)</option>
              <option value="block10">
                10-Hour Block (£{schoolSettings.block10Rate ?? 360})
              </option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
            Available Start Times on {formatReadableDate(selectedDate)}
          </label>
          {slots.filter((s) => s.available).length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              No free slots available on this date for a{' '}
              {formatDurationLabel(durationMinutes)} lesson. Try another day!
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {slots
                .filter((s) => s.available)
                .map((slot) => (
                  <button
                    key={slot.startTime}
                    type="button"
                    onClick={() => setSelectedSlot(slot.startTime)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition ${
                      selectedSlot === slot.startTime
                        ? 'bg-blue-600 border-blue-600 text-white shadow'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-blue-400'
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
              {!currentUser.pickupAddress &&
                (currentUser.savedLocations || []).length === 0 && (
                  <option value="">Default saved pick-up address</option>
                )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
              Payment Option
            </label>
            <select
              value={paymentChoice}
              onChange={(e) => setPaymentChoice(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
            >
              <option value="cash">Pay Cash on Lesson (£{totalCost.toFixed(2)})</option>
              <option value="stripe_online">
                Pay Online Now via Stripe (£{totalCost.toFixed(2)})
              </option>
              {hasEnoughBlockCredit && (
                <option value="block_credit">
                  Use 10-Hour Block Credit ({hoursNeeded} hrs)
                </option>
              )}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
            Lesson Focus / Notes (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Roundabouts, parallel parking, or test prep"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <div className="text-xs text-slate-600">
            {datesList.length > 1 ? (
              <span>
                Booking <strong>{datesList.length} weekly lessons</strong> •
                Total: <strong>£{totalCost.toFixed(2)}</strong>
              </span>
            ) : (
              <span>
                Total: <strong>£{totalCost.toFixed(2)}</strong>
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={!selectedSlot || submitting}
            className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-extrabold text-sm shadow"
          >
            {submitting
              ? 'Booking...'
              : paymentChoice === 'stripe_online'
              ? `Continue to Online Payment (£${totalCost.toFixed(2)}) →`
              : 'Confirm Lesson Booking'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================================
// PUPIL VIEW 2: MY LESSONS & CANCELLATION POLICY
// ============================================================================
function PupilLessonDiaryAndCostsView({ currentUser, lessons, onCancelLesson }) {
  const [confirmCancelId, setConfirmCancelId] = useState('');

  const myLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.pupilId === currentUser.id)
        .sort((a, b) =>
          `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)
        ),
    [lessons, currentUser.id]
  );

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            My Driving Lessons
          </h2>
          <p className="text-xs text-slate-500">
            A minimum of 48 hours&apos; notice is required to cancel or
            reschedule without charge.
          </p>
        </div>

        {myLessons.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            You haven&apos;t booked any lessons yet. Head to Book Lessons to
            schedule your first session!
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myLessons.map((l) => {
              const isCancelled = l.status === 'cancelled';
              const hrsLeft = hoursUntilLesson(l.date, l.startTime);
              const within48 = hrsLeft < 48;

              return (
                <div
                  key={l.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-extrabold text-sm text-slate-900">
                      {formatReadableDate(l.date)} • {l.startTime}–{l.endTime} (
                      {formatDurationLabel(Number(l.durationMinutes || 60))})
                    </p>
                    {l.pickupAddress && (
                      <p className="text-xs text-slate-500">
                        Pick-up: {l.pickupAddress}
                      </p>
                    )}
                    <span
                      className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        isCancelled
                          ? 'bg-red-100 text-red-800'
                          : l.paid
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isCancelled
                        ? l.paymentStatus || 'Cancelled'
                        : l.paid
                        ? l.paymentStatus || 'Paid'
                        : `Cash Due: £${Number(l.price || 0).toFixed(2)}`}
                    </span>
                  </div>

                  {!isCancelled && (
                    <div>
                      {confirmCancelId === l.id ? (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2 max-w-xs">
                          <p className="text-[11px] font-bold text-red-900">
                            {within48
                              ? 'This lesson is within 48 hours and will still be charged in full under our T&Cs.'
                              : 'Cancel this lesson with over 48 hours notice?'}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId('')}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmCancelId('');
                                onCancelLesson(l);
                              }}
                              className="px-3 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold"
                            >
                              Confirm Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(l.id)}
                          className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                        >
                          Cancel Lesson
                        </button>
                      )}
                    </div>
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