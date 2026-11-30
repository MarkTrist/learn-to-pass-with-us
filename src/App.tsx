import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  User,
  Users,
  Settings,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  MessageSquare,
  Send,
  ShieldCheck,
  Car,
  CreditCard,
  PoundSterling,
  BookOpen,
  FileText,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  MapPin,
  Phone,
  Mail,
  Eye,
  EyeOff,
  Award,
  Sparkles,
  ExternalLink,
  Upload,
  Check,
  X,
  Info,
  Lock,
  Bell,
  CalendarDays,
  ListChecks,
  Repeat,
  Ban,
  ArrowRight,
  HelpCircle,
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
  getDoc,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
} from 'firebase/auth';

// ============================================================================
// FIREBASE INITIALIZATION
// ============================================================================
const DEFAULT_DUMMY_API_KEY = 'AIzaSyDummyKeyForPreviewEnvironment12345';

const getEnvVar = (key, fallback) => {
  try {
    // Access Vite env safely without triggering ES2015 import.meta warnings
    const env = new Function(
      'try { return import.meta.env || {}; } catch (e) { return {}; }'
    )();
    if (env && env[key]) return env[key];
  } catch {
    // ignore in non-ESM targets
  }
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }
  return fallback;
};

const firebaseConfig = {
  apiKey: getEnvVar('VITE_FIREBASE_API_KEY', DEFAULT_DUMMY_API_KEY),
  authDomain: getEnvVar(
    'VITE_FIREBASE_AUTH_DOMAIN',
    'learn-2-pass-with-us.firebaseapp.com'
  ),
  projectId: getEnvVar('VITE_FIREBASE_PROJECT_ID', 'learn-2-pass-with-us'),
  storageBucket: getEnvVar(
    'VITE_FIREBASE_STORAGE_BUCKET',
    'learn-2-pass-with-us.appspot.com'
  ),
  messagingSenderId: getEnvVar(
    'VITE_FIREBASE_MESSAGING_SENDER_ID',
    '123456789012'
  ),
  appId: getEnvVar(
    'VITE_FIREBASE_APP_ID',
    '1:123456789012:web:abcdef1234567890'
  ),
};

const isPreviewDemoMode =
  !firebaseConfig.apiKey || firebaseConfig.apiKey === DEFAULT_DUMMY_API_KEY;

const app =
  !isPreviewDemoMode
    ? getApps().length === 0
      ? initializeApp(firebaseConfig)
      : getApps()[0]
    : null;
const db = app ? getFirestore(app) : null;
const auth = app ? getAuth(app) : null;

// ============================================================================
// CONSTANTS, SYLLABUS & DEFAULT TERMS
// ============================================================================
const INSTRUCTOR_EMAIL = 'learntopasswithus@gmail.com';
const INSTRUCTOR_PASSCODE = 'PASS2026';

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
// UTILITY FUNCTIONS
// ============================================================================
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

function extractPostcodeOutward(address = '') {
  const match = String(address)
    .toUpperCase()
    .match(/\b([A-Z]{1,2}\d{1,2}[A-Z]?)\b/);
  return match ? match[1] : '';
}

function isPostcodeCovered(addressOrPostcode = '') {
  const upper = String(addressOrPostcode).toUpperCase().trim();
  if (!upper) return false;
  return COVERED_POSTCODES.some(
    (prefix) => upper === prefix || upper.startsWith(prefix + ' ') || upper.includes(prefix)
  );
}

function hoursUntilLesson(dateStr, startTime) {
  if (!dateStr || !startTime) return 999;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  const lessonStart = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0);
  return (lessonStart.getTime() - Date.now()) / (1000 * 60 * 60);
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
    // YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS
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
    // YYYYMMDD (All-day)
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
  const dayOfWeek = dayObj.getDay(); // 0=Sun..6=Sat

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

  // Build blocked intervals [start, end, reason]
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

  // Generate candidate 30-min slots
  const slots = [];
  for (let start = dayStartMins; start + durationMinutes <= dayEndMins; start += 30) {
    const end = start + durationMinutes;

    // Disallow past slots today (require at least 60 mins notice)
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
  const [currentUser, setCurrentUser] = useState(null); // { id, role: 'instructor' | 'pupil', name, email, ... }
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'instructor'
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [instructorPasscodeInput, setInstructorPasscodeInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPostcode, setRegPostcode] = useState('PO19');
  const [regTransmission, setRegTransmission] = useState('Manual');
  const [regPassword, setRegPassword] = useState('');

  // Pupil Onboarding Wizard State (Steps 1, 2, 3)
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [obLicenceNumber, setObLicenceNumber] = useState('');
  const [obLicenceExpiry, setObLicenceExpiry] = useState('');
  const [obWearsGlasses, setObWearsGlasses] = useState(false);
  const [obCheckCode, setObCheckCode] = useState('');
  const [obAgreedTerms, setObAgreedTerms] = useState(false);

  // Firestore Collections State
  const [pupils, setPupils] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [rotaEvents, setRotaEvents] = useState([]);
  const [unavailability, setUnavailability] = useState([]);
  const [messages, setMessages] = useState([]);
  const [schoolSettings, setSchoolSettings] = useState({
    hourlyRate: 38,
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
  const [instructorTab, setInstructorTab] = useState('home'); // 'home' | 'diary' | 'pupils' | 'messages' | 'settings'
  const [pupilTab, setPupilTab] = useState('book'); // 'book' | 'diary' | 'syllabus' | 'messages' | 'profile'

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
    if (isPreviewDemoMode || !auth) {
      setDbReady(true);
      return;
    }
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        try {
          await signInAnonymously(auth);
        } catch (err) {
          console.warn('Firebase auth skipped:', err?.message || err);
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
    if (!dbReady || isPreviewDemoMode || !db) return;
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

  // Subscribe to Firestore collections
  useEffect(() => {
    if (!dbReady || isPreviewDemoMode || !db) return;

    const unsubPupils = onSnapshot(collection(db, 'pupils'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setPupils(list);
      // Sync currentUser if logged in as pupil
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
          setSchoolSettings((prev) => ({ ...prev, ...snap.data() }));
        }
      }
    );

    return () => {
      unsubPupils();
      unsubLessons();
      unsubRota();
      unsubUnavail();
      unsubMessages();
      unsubSettings();
    };
  }, [dbReady]);

  // ============================================================================
  // ROTA SYNC HELPER (Server-side /api/sync-rota with CORS fallback)
  // ============================================================================
  const syncRotaFromUrl = async (customUrl, silent = false) => {
    if (isPreviewDemoMode) {
      if (!silent) {
        showToast(
          'Rota URL sync is disabled in preview mode. Upload a .ics file manually or test on your live Vercel URL.',
          'info'
        );
      }
      return 0;
    }

    const target = (customUrl || schoolSettings.rotaUrl || '').trim();
    if (!target) {
      if (!silent) showToast('Please enter a valid .ics calendar URL first.', 'error');
      return 0;
    }

    try {
      let icsText = '';
      // 1. Try Vercel serverless proxy first
      try {
        const proxyRes = await fetch(
          `/api/sync-rota?url=${encodeURIComponent(target)}`
        );
        if (proxyRes.ok) {
          icsText = await proxyRes.text();
        }
      } catch {
        // fallback below
      }

      // 2. Fallback to AllOrigins CORS proxy (useful in StackBlitz preview)
      if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
        try {
          const altRes = await fetch(
            `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`
          );
          if (altRes.ok) {
            icsText = await altRes.text();
          }
        } catch {
          // ignore network block in sandboxed previews
        }
      }

      if (!icsText || !icsText.includes('BEGIN:VCALENDAR')) {
        if (!silent) {
          showToast(
            'Could not read .ics feed. Ensure your Google Calendar is set to public or use the secret iCal URL.',
            'error'
          );
        }
        return 0;
      }

      const parsed = parseIcsEvents(icsText);
      // Clear previous 'connecteam-ics' docs and write fresh ones
      if (db) {
        const existingSnap = await getDocs(
          query(
            collection(db, 'rotaEvents'),
            where('source', '==', 'connecteam-ics')
          )
        );
        await Promise.all(existingSnap.docs.map((d) => deleteDoc(d.ref)));
        await Promise.all(
          parsed.map((ev) =>
            setDoc(doc(db, 'rotaEvents', ev.id.replace(/[^a-zA-Z0-9_-]/g, '_')), ev)
          )
        );
      }

      if (!silent) {
        showToast(`Synced ${parsed.length} work shift(s) from Connecteam calendar.`);
      }
      return parsed.length;
    } catch {
      if (!silent) showToast('Rota sync could not reach the calendar server.', 'error');
      return 0;
    }
  };

  // Auto-sync rota once on load if rotaUrl is configured
  const hasAutoSyncedRef = useRef(false);
  useEffect(() => {
    if (dbReady && schoolSettings.rotaUrl && !hasAutoSyncedRef.current) {
      hasAutoSyncedRef.current = true;
      syncRotaFromUrl(schoolSettings.rotaUrl, true);
    }
  }, [dbReady, schoolSettings.rotaUrl]);

  // ============================================================================
  // AUTH HANDLERS
  // ============================================================================
  const handlePupilLogin = (e) => {
    e.preventDefault();
    const cleanEmail = loginEmail.trim().toLowerCase();
    if (cleanEmail === INSTRUCTOR_EMAIL) {
      setAuthMode('instructor');
      return;
    }
    const found = pupils.find(
      (p) => (p.email || '').trim().toLowerCase() === cleanEmail
    );
    if (!found) {
      showToast('No pupil account found with that email address.', 'error');
      return;
    }
    if (found.password && found.password !== loginPassword) {
      showToast('Incorrect password. Please try again.', 'error');
      return;
    }
    const sessionUser = { ...found, role: 'pupil' };
    setCurrentUser(sessionUser);
    localStorage.setItem('ltpwu_session_user', JSON.stringify(sessionUser));
    showToast(`Welcome back, ${found.name}!`);
  };

  const handleInstructorLogin = (e) => {
    e.preventDefault();
    if (instructorPasscodeInput.trim() !== INSTRUCTOR_PASSCODE) {
      showToast('Invalid instructor passcode.', 'error');
      return;
    }
    const instUser = {
      id: 'instructor-admin',
      role: 'instructor',
      name: 'Instructor Admin',
      email: INSTRUCTOR_EMAIL,
    };
    setCurrentUser(instUser);
    localStorage.setItem('ltpwu_session_user', JSON.stringify(instUser));
    showToast('Signed in to Instructor Portal.');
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
    const exists = pupils.some(
      (p) => (p.email || '').trim().toLowerCase() === cleanEmail
    );
    if (exists) {
      showToast('An account with this email already exists. Please sign in.', 'error');
      setAuthMode('login');
      return;
    }

    const newPupilData = {
      name: regName.trim(),
      email: cleanEmail,
      phone: regPhone.trim(),
      pickupAddress: `${regAddress.trim()}, ${regPostcode}`.replace(/^,\s*/, ''),
      postcode: regPostcode,
      transmission: regTransmission,
      password: regPassword,
      hourlyRate: Number(schoolSettings.hourlyRate || 38),
      blockHoursRemaining: 0,
      licenceNumber: '',
      licenceExpiry: '',
      wearsGlasses: false,
      dvlaCheckCode: '',
      licenceVerified: false,
      termsAccepted: false,
      onboardingCompleted: false,
      theoryPassed: false,
      theoryDate: '',
      practicalTestDate: '',
      practicalTestTime: '',
      practicalTestCentre: 'Chichester',
      syllabusProgress: {},
      savedLocations: [],
      createdAt: new Date().toISOString(),
    };

    try {
      const docRef = await addDoc(collection(db, 'pupils'), newPupilData);
      const sessionUser = { id: docRef.id, ...newPupilData, role: 'pupil' };
      setCurrentUser(sessionUser);
      setOnboardingStep(1);
      localStorage.setItem('ltpwu_session_user', JSON.stringify(sessionUser));
      showToast('Account created! Complete the 3 quick steps to start booking.');
    } catch (err) {
      console.error('Registration failed:', err);
      showToast('Could not create account. Please try again.', 'error');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('ltpwu_session_user');
    setLoginPassword('');
    setInstructorPasscodeInput('');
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

    try {
      await updateDoc(doc(db, 'pupils', currentUser.id), {
        licenceNumber: cleanLicence || currentUser.licenceNumber || '',
        licenceExpiry: obLicenceExpiry || currentUser.licenceExpiry || '',
        wearsGlasses: Boolean(obWearsGlasses),
        dvlaCheckCode: cleanCode || currentUser.dvlaCheckCode || '',
        termsAccepted: true,
        termsAcceptedAt: new Date().toISOString(),
        onboardingCompleted: true,
      });

      // Automatically send DVSA Check Code to Instructor Inbox if provided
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
    paymentChoice, // 'stripe_online' | 'cash' | 'block_credit'
  }) => {
    if (!currentUser || currentUser.role !== 'pupil') return;

    const rate = Number(currentUser.hourlyRate || schoolSettings.hourlyRate || 38);
    const hoursPerLesson = durationMinutes / 60;
    const pricePerLesson = Math.round(rate * hoursPerLesson * 100) / 100;

    // Verify all selected dates are still available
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
        remainingCredits = Math.round((remainingCredits - hoursPerLesson) * 100) / 100;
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

      const ref = await addDoc(collection(db, 'lessons'), lessonPayload);
      createdIds.push(ref.id);
    }

    if (paymentChoice === 'block_credit') {
      await updateDoc(doc(db, 'pupils', currentUser.id), {
        blockHoursRemaining: remainingCredits,
      });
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
        // Fallback to static Stripe Payment Link if configured in Settings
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
            data?.error || 'Could not start online checkout. You can pay cash on the lesson.'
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
      // Refund block credit if cancelled > 48h in advance
      if (
        lesson.paymentMethod === 'block_credit' &&
        !isWithin48Hrs &&
        lesson.pupilId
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

      await updateDoc(doc(db, 'lessons', lesson.id), {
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
      });

      if (isWithin48Hrs) {
        showToast(
          lesson.paid
            ? 'Lesson cancelled within 48 hours. As per T&Cs, the online payment is non-refundable.'
            : `Lesson cancelled within 48 hours. £${Number(
                lesson.price || 38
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
  // RENDER: LOADING / AUTH / 3-STEP PUPIL ONBOARDING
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

  // LOGIN / REGISTER SCREEN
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
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl mb-6 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2.5 rounded-lg transition ${
                  authMode === 'login'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pupil Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`py-2.5 rounded-lg transition ${
                  authMode === 'register'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New Pupil
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('instructor')}
                className={`py-2.5 rounded-lg transition ${
                  authMode === 'instructor'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Instructor
              </button>
            </div>

            {authMode === 'login' && (
              <form onSubmit={handlePupilLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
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
                  Sign In to Pupil Portal
                </button>
              </form>
            )}

            {authMode === 'register' && (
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    >
                      <option value="Manual">Manual</option>
                      <option value="Automatic">Automatic</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Create Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-md transition mt-2"
                >
                  Create Account & Start Setup →
                </button>
              </form>
            )}

            {authMode === 'instructor' && (
              <form onSubmit={handleInstructorLogin} className="space-y-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800">
                  Instructor Admin Access ({INSTRUCTOR_EMAIL})
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Instructor Passcode
                  </label>
                  <input
                    type="password"
                    required
                    value={instructorPasscodeInput}
                    onChange={(e) => setInstructorPasscodeInput(e.target.value)}
                    placeholder="Enter instructor passcode"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-md transition"
                >
                  Open Instructor Dashboard
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3-STEP PUPIL ONBOARDING WIZARD (Runs if pupil has not completed onboarding/T&Cs)
  if (
    currentUser.role === 'pupil' &&
    (!currentUser.onboardingCompleted || !currentUser.termsAccepted)
  ) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4">
        {toast && <ToastBanner toast={toast} onClose={() => setToast(null)} />}

        <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-blue-200 font-bold">
                  Welcome, {currentUser.name}
                </p>
                <h2 className="text-xl font-extrabold mt-0.5">
                  New Pupil Setup — Step {onboardingStep} of 3
                </h2>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-lg font-semibold"
              >
                Sign Out
              </button>
            </div>

            {/* Step Progress Bar */}
            <div className="grid grid-cols-3 gap-2 mt-4">
              {[
                { num: 1, label: '1. Driving Licence' },
                { num: 2, label: '2. DVSA Check Code' },
                { num: 3, label: '3. Terms & Conditions' },
              ].map((s) => (
                <div
                  key={s.num}
                  className={`py-2 px-3 rounded-xl text-xs font-bold text-center transition ${
                    onboardingStep === s.num
                      ? 'bg-white text-blue-700 shadow'
                      : onboardingStep > s.num
                      ? 'bg-emerald-500 text-white'
                      : 'bg-blue-800/50 text-blue-200'
                  }`}
                >
                  {s.label}
                </div>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {onboardingStep === 1 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    UK Provisional / Full Driving Licence Details
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Enter your photocard details now so your instructor can verify your entitlement before your first lesson. (If you are still waiting for your card in the post, you can skip this step and add it later.)
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                </div>

                <label className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={obWearsGlasses}
                    onChange={(e) => setObWearsGlasses(e.target.checked)}
                    className="w-5 h-5 rounded"
                  />
                  <span className="text-sm font-semibold text-slate-800">
                    I wear glasses or contact lenses for driving (20m eyesight requirement)
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="text-sm text-slate-500 hover:text-slate-800 font-semibold underline"
                  >
                    I&apos;ll add my licence later →
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow transition"
                  >
                    Next: DVSA Check Code →
                  </button>
                </div>
              </div>
            )}

            {onboardingStep === 2 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Generate Your DVSA Licence Check Code
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    DVSA rules require instructors to verify your licence status. Tap the official GOV.UK link below to generate an 8-character share code, then paste it here.
                  </p>
                </div>

                <a
                  href="https://www.gov.uk/view-driving-licence"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open GOV.UK View Driving Licence
                </a>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    8-Character DVSA Check Code
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={obCheckCode}
                    onChange={(e) => setObCheckCode(e.target.value.toUpperCase())}
                    placeholder="e.g. aB3dE5gH"
                    className="w-full max-w-xs px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono text-base"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    We will automatically send this code to your instructor&apos;s inbox when you complete setup.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(1)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
                  >
                    ← Back
                  </button>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setOnboardingStep(3)}
                      className="text-sm text-slate-500 hover:text-slate-800 font-semibold underline"
                    >
                      Skip for now
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnboardingStep(3)}
                      className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow transition"
                    >
                      Next: Terms & Conditions →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {onboardingStep === 3 && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Terms & Conditions Agreement
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Please review our lesson booking, payment, and 48-hour cancellation policy before booking your first lesson.
                  </p>
                </div>

                <div className="max-h-60 overflow-y-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {schoolSettings.termsText || DEFAULT_TERMS_TEXT}
                </div>

                <label className="flex items-start gap-3 p-4 rounded-xl border-2 border-blue-200 bg-blue-50/70 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={obAgreedTerms}
                    onChange={(e) => setObAgreedTerms(e.target.checked)}
                    className="w-5 h-5 mt-0.5 rounded"
                  />
                  <span className="text-sm font-bold text-slate-900">
                    I have read and agree to the Learn To Pass With Us Terms & Conditions (including the 48-hour late cancellation & cash/online payment policy).
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setOnboardingStep(2)}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteOnboarding}
                    disabled={!obAgreedTerms}
                    className={`px-6 py-3.5 rounded-xl font-bold text-white shadow transition ${
                      obAgreedTerms
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-slate-300 cursor-not-allowed'
                    }`}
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

      {/* Top Navigation Header */}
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
                  ? 'Instructor Management Portal'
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

        {/* Navigation Tabs */}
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
                icon={<MessageSquare className="w-4 h-4" />}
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

      {/* Main Content Area */}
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

  // Backward-compatible mapping for any older saved topic keys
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

  // Overall syllabus completion %
  const allItems = DVSA_SYLLABUS_TOPICS.flatMap((g) => g.items);
  const totalPoints = allItems.reduce((sum, item) => sum + getTopicLevel(item.id), 0);
  const overallPct =
    allItems.length > 0
      ? Math.round((totalPoints / (allItems.length * 5)) * 100)
      : 0;

  return (
    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
      {/* Header */}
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

      {/* Category Sections */}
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
              {/* Rounded Pill Category Header with % and Circular Ring */}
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

              {/* Individual Topic Rows with Connected 5-Dot Slider Track */}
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

                      {/* 5-Dot Connected Horizontal Track */}
                      <div className="relative flex items-center justify-between py-1.5 select-none">
                        {/* Background Grey Line */}
                        <div className="absolute left-2 right-2 h-1.5 bg-slate-200 rounded-full" />

                        {/* Active Coloured Line */}
                        {lvl >= 1 && (
                          <div
                            className={`absolute left-2 h-1.5 rounded-full transition-all duration-200 ${trackFillClass}`}
                            style={{
                              width: `calc((100% - 16px) * ${fillPercent / 100})`,
                            }}
                          />
                        )}

                        {/* 5 Interactive Dots */}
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
    if (currentUser.role === 'instructor' && !selectedPupilId && pupils.length > 0) {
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

  // Mark messages as read
  useEffect(() => {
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
    if (!draft.trim() || !activePupilId) return;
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
// PUPIL VIEW 4: MY UK DRIVING LICENCE, SAVED LOCATIONS & TERMS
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

  // Alternative Pick-Up / Drop-Off Locations
  const [locLabel, setLocLabel] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locPostcode, setLocPostcode] = useState('PO19');

  const handleSaveLicence = async (sendToInstructor = false) => {
    const cleanNum = licenceNumber.trim().toUpperCase();
    const cleanCode = dvlaCheckCode.trim().toUpperCase();
    await updateDoc(doc(db, 'pupils', currentUser.id), {
      licenceNumber: cleanNum,
      licenceExpiry,
      dvlaCheckCode: cleanCode,
      wearsGlasses,
    });

    if (sendToInstructor && cleanCode) {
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

  const handleAddLocation = async (e) => {
    e.preventDefault();
    if (!locLabel.trim() || !locAddress.trim()) return;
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