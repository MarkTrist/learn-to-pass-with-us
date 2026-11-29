import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  User,
  Users,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Edit3,
  Save,
  Send,
  MessageSquare,
  Settings,
  LogOut,
  ShieldCheck,
  Award,
  BookOpen,
  FileText,
  Car,
  Phone,
  Mail,
  RefreshCw,
  Download,
  Upload,
  Sparkles,
  Check,
  X,
  Lock,
  Unlock,
  ExternalLink,
  DollarSign,
  Repeat,
  Layers,
  Info,
  Bell,
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  getDocs,
} from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE & LOCAL STORAGE CONFIGURATION
// ============================================================================
const readEnvVar = (key) => {
  try {
    // Support Vite/ESM environments without triggering es2015 import.meta warnings
    const metaEnv = new Function(
      'try { return typeof import.meta !== "undefined" ? import.meta.env : undefined; } catch (e) { return undefined; }'
    )();
    if (metaEnv && metaEnv[key]) return metaEnv[key];
  } catch {
    // Ignore when import.meta is unavailable
  }
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      return process.env[key];
    }
  } catch {
    // Ignore when process is unavailable
  }
  try {
    if (typeof window !== 'undefined' && window.__ENV__ && window.__ENV__[key]) {
      return window.__ENV__[key];
    }
  } catch {
    // Ignore
  }
  return '';
};

const firebaseConfig = {
  apiKey: readEnvVar('VITE_FIREBASE_API_KEY') || 'AIzaSyDummyKeyForLearnToPassWithUs',
  authDomain: readEnvVar('VITE_FIREBASE_AUTH_DOMAIN') || 'learn-2-pass-with-us.firebaseapp.com',
  projectId: readEnvVar('VITE_FIREBASE_PROJECT_ID') || 'learn-2-pass-with-us',
  storageBucket: readEnvVar('VITE_FIREBASE_STORAGE_BUCKET') || 'learn-2-pass-with-us.appspot.com',
  messagingSenderId: readEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID') || '000000000000',
  appId: readEnvVar('VITE_FIREBASE_APP_ID') || '1:000000000000:web:000000000000',
};

const hasRealFirebaseConfig =
  Boolean(firebaseConfig.apiKey) &&
  !firebaseConfig.apiKey.includes('DummyKey') &&
  Boolean(firebaseConfig.projectId);

let firebaseApp = null;
let authInstance = null;
let dbInstance = null;

if (hasRealFirebaseConfig) {
  try {
    firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    authInstance = getAuth(firebaseApp);
    dbInstance = getFirestore(firebaseApp);
  } catch (err) {
    console.error('Firebase init error:', err);
  }
}

const LOCAL_STORAGE_KEYS = {
  ACCOUNTS: 'ltpwu_accounts_v2',
  LESSONS: 'ltpwu_lessons_v2',
  MESSAGES: 'ltpwu_messages_v2',
  UNAVAILABILITY: 'ltpwu_unavailability_v2',
  ROTA_EVENTS: 'ltpwu_rota_events_v2',
  SETTINGS: 'ltpwu_settings_v2',
  SESSION_USER_ID: 'ltpwu_session_user_id_v2',
};

const loadLocal = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const saveLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('LocalStorage save failed:', e);
  }
};

// ============================================================================
// 2. POSTCODE AREAS, TRAVEL TIME & DVSA SYLLABUS CONSTANTS
// ============================================================================
const POSTCODE_AREAS = [
  { code: 'PO19', label: 'PO19 — Chichester City Centre / North / West' },
  { code: 'PO20', label: 'PO20 — Selsey / Witterings / Hunston / Sidlesham' },
  { code: 'PO18', label: 'PO18 — Bosham / Fishbourne / Lavant / Boxgrove' },
  { code: 'PO21', label: 'PO21 — Bognor Regis / Aldwick / Pagham' },
  { code: 'PO22', label: 'PO22 — Felpham / Middleton / Elmer / Barnham' },
  { code: 'BN18', label: 'BN18 — Arundel / Yapton / Ford / Walberton' },
  { code: 'BN17', label: 'BN17 — Littlehampton / Wick / Rustington' },
  { code: 'BN16', label: 'BN16 — East Preston / Angmering' },
  { code: 'PO10', label: 'PO10 — Emsworth / Southbourne / Westbourne' },
  { code: 'PO9', label: 'PO9 — Havant / Rowland’s Castle' },
  { code: 'GU29', label: 'GU29 — Midhurst / Easebourne' },
  { code: 'GU28', label: 'GU28 — Petworth' },
];

const AREA_COORDS = {
  PO19: { lat: 50.8365, lng: -0.7792 },
  PO20: { lat: 50.7335, lng: -0.7897 },
  PO18: { lat: 50.845, lng: -0.845 },
  PO21: { lat: 50.783, lng: -0.674 },
  PO22: { lat: 50.793, lng: -0.625 },
  BN18: { lat: 50.854, lng: -0.555 },
  BN17: { lat: 50.812, lng: -0.541 },
  BN16: { lat: 50.808, lng: -0.495 },
  PO10: { lat: 50.846, lng: -0.937 },
  PO9: { lat: 50.853, lng: -0.984 },
  GU29: { lat: 50.985, lng: -0.739 },
  GU28: { lat: 50.987, lng: -0.611 },
};

const TEST_CENTRES = [
  { id: 'chichester', name: 'Chichester Practical Test Centre', area: 'PO19' },
  { id: 'portsmouth', name: 'Portsmouth (Hilsea) Practical Test Centre', area: 'PO9' },
  { id: 'worthing', name: 'Worthing (Lancing) Practical Test Centre', area: 'BN16' },
  { id: 'burgess-hill', name: 'Burgess Hill Practical Test Centre', area: 'BN16' },
];

const extractPostcodeArea = (text = '') => {
  const upper = String(text).toUpperCase();
  const match = upper.match(/\b(PO19|PO20|PO18|PO21|PO22|BN18|BN17|BN16|PO10|PO9|GU29|GU28)\b/);
  return match ? match[1] : 'PO19';
};

const estimateTravelMinutes = (areaA = 'PO19', areaB = 'PO19') => {
  const a = AREA_COORDS[areaA] || AREA_COORDS.PO19;
  const b = AREA_COORDS[areaB] || AREA_COORDS.PO19;
  if (areaA === areaB) return 10;
  const dLat = (a.lat - b.lat) * 69;
  const dLng = (a.lng - b.lng) * 44;
  const miles = Math.sqrt(dLat * dLat + dLng * dLng);
  return Math.max(10, Math.round((miles / 26) * 60));
};

const DVSA_SYLLABUS = [
  {
    category: '1. Preparing the Car & Legal Checks',
    topics: [
      { id: 'cockpit-drill', title: 'Cockpit Drill & Safety Checks (DSSSM)' },
      { id: 'controls-instruments', title: 'Controls, Mirrors & Warning Lights' },
      { id: 'show-me-tell-me', title: 'DVSA Show Me, Tell Me Vehicle Safety Questions' },
    ],
  },
  {
    category: '2. Basic Control & Moving Off',
    topics: [
      { id: 'moving-off-stopping', title: 'Moving Off & Stopping Safely (POM / MSM)' },
      { id: 'clutch-gears', title: 'Clutch Control, Gear Changing & Eco-Safe Driving' },
      { id: 'steering-positioning', title: 'Steering Control & Normal Road Positioning' },
      { id: 'hill-starts', title: 'Uphill & Downhill Starts' },
    ],
  },
  {
    category: '3. Junctions, Roundabouts & Crossings',
    topics: [
      { id: 't-junctions', title: 'Emerging & Turning at T-Junctions' },
      { id: 'crossroads', title: 'Crossroads & Box Junctions' },
      { id: 'roundabouts-mini', title: 'Mini Roundabouts' },
      { id: 'roundabouts-multi', title: 'Multi-Lane & Spiral Roundabouts' },
      { id: 'pedestrian-crossings', title: 'Zebra, Pelican, Puffin & Toucan Crossings' },
    ],
  },
  {
    category: '4. Manoeuvres & Emergency Stop',
    topics: [
      { id: 'parallel-park', title: 'Parallel Parking (Reverse Behind Parked Car)' },
      { id: 'bay-park-reverse', title: 'Reverse Bay Parking' },
      { id: 'bay-park-forward', title: 'Forward Bay Parking & Reversing Out' },
      { id: 'pull-up-right', title: 'Pulling Up on the Right & Reversing 2 Car Lengths' },
      { id: 'emergency-stop', title: 'Controlled Emergency Stop' },
    ],
  },
  {
    category: '5. Road Types, Hazards & Independent Driving',
    topics: [
      { id: 'meeting-traffic', title: 'Meeting Traffic & Narrow Roads' },
      { id: 'dual-carriageways', title: 'Dual Carriageways & High-Speed Roads' },
      { id: 'rural-roads', title: 'Country Lanes, Bends & Hazard Perception' },
      { id: 'satnav-independent', title: 'Independent Driving (Sat-Nav & Traffic Signs)' },
      { id: 'mock-test', title: 'Full DVSA Mock Driving Test Readiness' },
    ],
  },
];

const PROGRESS_LEVELS = [
  { value: 0, label: 'Not Started', color: 'bg-slate-100 text-slate-600 border-slate-200' },
  { value: 1, label: 'Introduced', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 2, label: 'Helped', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 3, label: 'Prompted', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 4, label: 'Independent', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

const DEFAULT_TERMS_TEXT = `LEARN TO PASS WITH US — PUPIL TERMS & CONDITIONS

1. Driving Licence & Eyesight Requirements
• You must hold a valid UK Provisional (or Full) Driving Licence and bring your physical photocard to your first lesson.
• You must be able to read a standard UK number plate from 20 metres (with glasses or contact lenses if worn).

2. Lesson Bookings, Punctuality & Cancellations
• Lessons may be booked directly via the portal subject to instructor availability and a maximum 30-minute travel radius between consecutive lessons.
• A minimum of 48 hours' notice is required to cancel or reschedule a lesson without charge. Lessons cancelled with less than 48 hours' notice may be charged in full at the instructor's discretion.
• Your instructor will wait up to 15 minutes from the scheduled start time before marking the lesson as a late cancellation.

3. Payments & Block Bookings
• Lesson fees are payable prior to or at the start of each lesson unless a 10-lesson block booking has been agreed.
• Block booking hours remain valid for 6 months from the date of purchase.

4. Practical Driving Test Use of School Car
• Use of the tuition vehicle for a DVSA Practical Driving Test is subject to the instructor confirming you have reached a safe, test-ready standard and prior diary approval.

5. Personal Data & Privacy
• Your contact details, address, and driving licence information are stored securely solely for lesson scheduling, DVSA progress tracking, and legal compliance.`;

const DEFAULT_SCHOOL_SETTINGS = {
  schoolName: 'Learn To Pass With Us',
  instructorName: 'Mark',
  workStart: '07:00',
  workEnd: '18:00',
  rate1hr: 38,
  rate1_5hr: 57,
  rate2hr: 76,
  rateBlock10: 360,
  rotaUrl: '',
  googleCalendarId: '40fm8ke545of3e7e6583opmnj5sr2qbu@import.calendar.google.com',
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
  termsAndConditions: DEFAULT_TERMS_TEXT,
};

// ============================================================================
// 3. DATE, TIME, ICS PARSER & SLOT AVAILABILITY ENGINE
// ============================================================================
const pad2 = (n) => String(n).padStart(2, '0');

const getTodayDateStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const normalizeDateStr = (val) => {
  if (!val) return '';
  if (typeof val === 'string') {
    const m = val.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;
  }
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const addDaysToDateStr = (dateStr, days) => {
  const norm = normalizeDateStr(dateStr);
  if (!norm) return getTodayDateStr();
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};

const formatDisplayDate = (dateStr) => {
  const norm = normalizeDateStr(dateStr);
  if (!norm) return '';
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const timeToMinutes = (hhmm) => {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const minutesToTime = (mins) => {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
};

const parseIcsTextToEvents = (icsText) => {
  if (!icsText || typeof icsText !== 'string') return [];
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const events = [];
  let current = null;

  const parseIcsDateTime = (rawVal) => {
    const clean = rawVal.split(':').slice(1).join(':').trim();
    // YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS
    const dtMatch = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
    if (dtMatch) {
      const [, y, mo, d, h, mi, s, z] = dtMatch;
      if (z === 'Z') {
        const utcDate = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
        return {
          date: `${utcDate.getFullYear()}-${pad2(utcDate.getMonth() + 1)}-${pad2(utcDate.getDate())}`,
          minutes: utcDate.getHours() * 60 + utcDate.getMinutes(),
          allDay: false,
        };
      }
      return {
        date: `${y}-${mo}-${d}`,
        minutes: Number(h) * 60 + Number(mi),
        allDay: false,
      };
    }
    const dMatch = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (dMatch) {
      const [, y, mo, d] = dMatch;
      return {
        date: `${y}-${mo}-${d}`,
        minutes: 0,
        allDay: true,
      };
    }
    return null;
  };

  for (const line of lines) {
    if (line.startsWith('BEGIN:VEVENT')) {
      current = {};
    } else if (line.startsWith('END:VEVENT') && current) {
      if (current.start) {
        const endInfo = current.end || {
          date: current.start.date,
          minutes: current.start.allDay ? 23 * 60 + 59 : current.start.minutes + 60,
          allDay: current.start.allDay,
        };
        events.push({
          id: current.uid || `rota_${events.length}_${current.start.date}_${current.start.minutes}`,
          title: current.summary || 'Work Shift (Rota)',
          date: current.start.date,
          startMinutes: current.start.allDay ? 0 : current.start.minutes,
          endMinutes: endInfo.allDay ? 23 * 60 + 59 : endInfo.minutes,
          allDay: Boolean(current.start.allDay),
        });
      }
      current = null;
    } else if (current) {
      if (line.startsWith('SUMMARY')) {
        current.summary = line.split(':').slice(1).join(':').trim();
      } else if (line.startsWith('UID')) {
        current.uid = line.split(':').slice(1).join(':').trim();
      } else if (line.startsWith('DTSTART')) {
        current.start = parseIcsDateTime(line);
      } else if (line.startsWith('DTEND')) {
        current.end = parseIcsDateTime(line);
      }
    }
  }
  return events;
};

const computeSlotAvailability = ({
  date,
  durationMinutes = 60,
  pickupArea = 'PO19',
  dropoffArea = 'PO19',
  lessons = [],
  accounts = null,
  unavailability = [],
  rotaEvents = [],
  settings = {},
  ignoreLessonId = null,
}) => {
  const targetDate = normalizeDateStr(date);
  if (!targetDate) return [];

  const firstStart = timeToMinutes(settings.workStart || '07:00');
  const lastStart = timeToMinutes(settings.workEnd || '18:00');
  const NOTES_WRAPUP_MINUTES = 10;

  const validPupilIds = Array.isArray(accounts)
    ? new Set(accounts.filter((a) => a.role === 'pupil').map((a) => a.id))
    : null;

  const blockedIntervals = [];

  // 1. Existing confirmed & pending lessons (excluding deleted pupil accounts)
  const sameDayLessons = lessons.filter(
    (l) =>
      normalizeDateStr(l.date) === targetDate &&
      l.id !== ignoreLessonId &&
      l.status !== 'cancelled' &&
      l.status !== 'declined' &&
      (!validPupilIds || validPupilIds.has(l.pupilId))
  );

  sameDayLessons.forEach((lesson) => {
    const lStart = timeToMinutes(lesson.startTime);
    const lDur = Number(lesson.durationMinutes) || 60;
    const lEnd = lStart + lDur;
    blockedIntervals.push({
      type: 'lesson',
      start: lStart,
      end: lEnd,
      pickupArea: lesson.pickupArea || 'PO19',
      dropoffArea: lesson.dropoffArea || lesson.pickupArea || 'PO19',
      label: `Booked (${lesson.pupilName || 'Pupil'})`,
    });
  });

  // 2. Manual instructor unavailability blocks
  unavailability
    .filter((u) => normalizeDateStr(u.date) === targetDate)
    .forEach((u) => {
      blockedIntervals.push({
        type: 'unavailable',
        start: u.allDay ? 0 : timeToMinutes(u.startTime || '00:00'),
        end: u.allDay ? 24 * 60 : timeToMinutes(u.endTime || '23:59'),
        label: u.reason || 'Instructor Unavailable',
      });
    });

  // 3. Work rota shifts (1 hour before and 1 hour after each shift)
  rotaEvents
    .filter((r) => normalizeDateStr(r.date) === targetDate)
    .forEach((r) => {
      const startWithBuffer = r.allDay ? 0 : Math.max(0, (Number(r.startMinutes) || 0) - 60);
      const endWithBuffer = r.allDay ? 24 * 60 : Math.min(24 * 60, (Number(r.endMinutes) || 0) + 60);
      blockedIntervals.push({
        type: 'rota',
        start: startWithBuffer,
        end: endWithBuffer,
        label: r.title || 'Work Rota Shift (+1hr buffer)',
      });
    });

  const slots = [];
  for (let start = firstStart; start <= lastStart; start += 30) {
    const end = start + durationMinutes;
    let available = true;
    let conflictReason = '';

    // Check direct overlaps with unavailability, rota, and lessons
    for (const block of blockedIntervals) {
      if (block.type === 'lesson') {
        // Previous lesson ending before or at candidate start
        if (block.end <= start) {
          const driveMins = estimateTravelMinutes(block.dropoffArea, pickupArea);
          if (driveMins > 30) {
            available = false;
            conflictReason = `Over 30-min drive from previous drop-off (${block.dropoffArea} → ${pickupArea}: ~${driveMins} mins)`;
            break;
          }
          const earliestStart = block.end + NOTES_WRAPUP_MINUTES + driveMins;
          if (start < earliestStart) {
            available = false;
            conflictReason = `Needs 10m notes + ${driveMins}m drive from ${block.dropoffArea}`;
            break;
          }
        } else if (block.start >= end) {
          // Candidate lesson ending before next booked lesson
          const driveMins = estimateTravelMinutes(dropoffArea, block.pickupArea);
          if (driveMins > 30) {
            available = false;
            conflictReason = `Over 30-min drive to next pick-up (${dropoffArea} → ${block.pickupArea}: ~${driveMins} mins)`;
            break;
          }
          const latestEnd = block.start - NOTES_WRAPUP_MINUTES - driveMins;
          if (end > latestEnd) {
            available = false;
            conflictReason = `Needs 10m notes + ${driveMins}m drive to ${block.pickupArea}`;
            break;
          }
        } else {
          // Direct time overlap
          available = false;
          conflictReason = block.label;
          break;
        }
      } else {
        if (start < block.end && end > block.start) {
          available = false;
          conflictReason = block.label;
          break;
        }
      }
    }

    slots.push({
      startTime: minutesToTime(start),
      endTime: minutesToTime(end),
      available,
      conflictReason,
    });
  }

  return slots;
};

const getPupilEffectiveRates = (pupilAccount = {}, schoolSettings = DEFAULT_SCHOOL_SETTINGS) => {
  const custom = pupilAccount?.customRates || {};
  return {
    rate1hr:
      custom.rate1hr !== '' && custom.rate1hr !== undefined && custom.rate1hr !== null
        ? Number(custom.rate1hr)
        : Number(schoolSettings.rate1hr || 38),
    rate1_5hr:
      custom.rate1_5hr !== '' && custom.rate1_5hr !== undefined && custom.rate1_5hr !== null
        ? Number(custom.rate1_5hr)
        : Number(schoolSettings.rate1_5hr || 57),
    rate2hr:
      custom.rate2hr !== '' && custom.rate2hr !== undefined && custom.rate2hr !== null
        ? Number(custom.rate2hr)
        : Number(schoolSettings.rate2hr || 76),
    rateBlock10:
      custom.rateBlock10 !== '' && custom.rateBlock10 !== undefined && custom.rateBlock10 !== null
        ? Number(custom.rateBlock10)
        : Number(schoolSettings.rateBlock10 || 360),
    hasCustom: Boolean(
      (custom.rate1hr !== '' && custom.rate1hr !== undefined && custom.rate1hr !== null) ||
        (custom.rate1_5hr !== '' && custom.rate1_5hr !== undefined && custom.rate1_5hr !== null) ||
        (custom.rate2hr !== '' && custom.rate2hr !== undefined && custom.rate2hr !== null) ||
        (custom.rateBlock10 !== '' && custom.rateBlock10 !== undefined && custom.rateBlock10 !== null)
    ),
  };
};

const calculateLessonPrice = (lesson, rates) => {
  if (lesson.isBlock10) {
    return Number((rates.rateBlock10 / 10).toFixed(2));
  }
  const mins = Number(lesson.durationMinutes) || 60;
  if (mins === 90) return rates.rate1_5hr;
  if (mins === 120) return rates.rate2hr;
  return Number(((mins / 60) * rates.rate1hr).toFixed(2));
};

// ============================================================================
// 4. REUSABLE MINI CALENDAR DATE PICKER & TERMS SPLASH MODAL
// ============================================================================
function CalendarDateInput({
  value,
  onChange,
  minDate = '',
  disabled = false,
  placeholder = 'Select date',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const initialCursor = useMemo(() => {
    const norm = normalizeDateStr(value) || normalizeDateStr(minDate) || getTodayDateStr();
    const [y, m] = norm.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1);
  }, [value, minDate]);

  const [viewMonth, setViewMonth] = useState(initialCursor);

  useEffect(() => {
    if (value) {
      const norm = normalizeDateStr(value);
      if (norm) {
        const [y, m] = norm.split('-').map(Number);
        setViewMonth(new Date(y, m - 1, 1));
      }
    }
  }, [value]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDayWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${pad2(month + 1)}-${pad2(d)}`);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-medium transition ${
          disabled
            ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            : 'bg-white border-slate-300 text-slate-800 hover:border-blue-500 focus:ring-2 focus:ring-blue-500'
        }`}
      >
        <span>{value ? formatDisplayDate(value) : placeholder}</span>
        <Calendar className="w-4 h-4 text-blue-600 shrink-0" />
      </button>

      {open && !disabled && (
        <div className="absolute z-50 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 left-0">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold text-slate-800">
              {viewMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 mb-1">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((wd) => (
              <div key={wd}>{wd}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {cells.map((dateStr, idx) => {
              if (!dateStr) return <div key={`empty_${idx}`} />;
              const isSelected = normalizeDateStr(value) === dateStr;
              const isDisabled = minDate && dateStr < normalizeDateStr(minDate);
              const isToday = dateStr === getTodayDateStr();
              return (
                <button
                  key={dateStr}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(dateStr);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm'
                      : isDisabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : isToday
                      ? 'bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {Number(dateStr.split('-')[2])}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function TermsSplashModal({ termsText, pupilName, onAccept }) {
  const [checked, setChecked] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-5 text-white">
          <div className="flex items-center gap-2 text-blue-200 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" /> Welcome to Learn To Pass With Us
          </div>
          <h2 className="text-xl font-extrabold">Pupil Terms & Conditions</h2>
          <p className="text-sm text-blue-100 mt-0.5">
            Hi {pupilName}, please review and accept our driving school terms before booking lessons.
          </p>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-slate-50">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed shadow-inner">
            {termsText || DEFAULT_TERMS_TEXT}
          </div>
        </div>

        <div className="p-6 bg-white border-t border-slate-200 space-y-4">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-1 w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-slate-700">
              I have read, understood, and agree to the <strong>Learn To Pass With Us</strong> Pupil Terms & Conditions.
            </span>
          </label>

          <button
            type="button"
            disabled={!checked}
            onClick={onAccept}
            className={`w-full py-3.5 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 ${
              checked
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <CheckCircle2 className="w-5 h-5" /> Accept & Continue to Pupil Portal
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [accounts, setAccounts] = useState(() => loadLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, []));
  const [lessons, setLessons] = useState(() => loadLocal(LOCAL_STORAGE_KEYS.LESSONS, []));
  const [messages, setMessages] = useState(() => loadLocal(LOCAL_STORAGE_KEYS.MESSAGES, []));
  const [unavailability, setUnavailability] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.UNAVAILABILITY, [])
  );
  const [rotaEvents, setRotaEvents] = useState(() => loadLocal(LOCAL_STORAGE_KEYS.ROTA_EVENTS, []));
  const [schoolSettings, setSchoolSettings] = useState(() => ({
    ...DEFAULT_SCHOOL_SETTINGS,
    ...loadLocal(LOCAL_STORAGE_KEYS.SETTINGS, {}),
  }));

  const [sessionUserId, setSessionUserId] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.SESSION_USER_ID, null)
  );
  const [justSignedUpUserId, setJustSignedUpUserId] = useState(null);

  // Auth screen state
  const [authMode, setAuthMode] = useState('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regRole, setRegRole] = useState('pupil');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPostcodeArea, setRegPostcodeArea] = useState('PO19');
  const [authError, setAuthError] = useState('');

  // Navigation & toast
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState(null);

  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4500);
  };

  // Sync local storage backups whenever state updates
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, accounts), [accounts]);
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.LESSONS, lessons), [lessons]);
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.MESSAGES, messages), [messages]);
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.UNAVAILABILITY, unavailability), [unavailability]);
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.ROTA_EVENTS, rotaEvents), [rotaEvents]);
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.SETTINGS, schoolSettings), [schoolSettings]);
  useEffect(() => saveLocal(LOCAL_STORAGE_KEYS.SESSION_USER_ID, sessionUserId), [sessionUserId]);

  // URL parameter check (?tab=messages)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get('tab');
    if (requestedTab && ['dashboard', 'diary', 'pupils', 'progress', 'messages', 'settings'].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, []);

  // Firestore real-time listeners
  useEffect(() => {
    if (!hasRealFirebaseConfig || !authInstance || !dbInstance) return;

    let unsubs = [];
    const initSync = async () => {
      try {
        await signInAnonymously(authInstance);
      } catch (err) {
        console.warn('Anonymous auth note:', err);
      }

      unsubs.push(
        onSnapshot(collection(dbInstance, 'accounts'), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setAccounts(list);
        })
      );

      unsubs.push(
        onSnapshot(collection(dbInstance, 'lessons'), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setLessons(list);
        })
      );

      unsubs.push(
        onSnapshot(collection(dbInstance, 'messages'), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setMessages(list);
        })
      );

      unsubs.push(
        onSnapshot(collection(dbInstance, 'unavailability'), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setUnavailability(list);
        })
      );

      unsubs.push(
        onSnapshot(collection(dbInstance, 'rotaEvents'), (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          setRotaEvents(list);
        })
      );

      unsubs.push(
        onSnapshot(doc(dbInstance, 'settings', 'school'), (docSnap) => {
          if (docSnap.exists()) {
            setSchoolSettings((prev) => ({ ...prev, ...docSnap.data() }));
          }
        })
      );
    };

    initSync();
    return () => unsubs.forEach((fn) => fn && fn());
  }, []);

  const currentUser = useMemo(
    () => accounts.find((a) => a.id === sessionUserId) || null,
    [accounts, sessionUserId]
  );

  const isInstructor = currentUser?.role === 'instructor';

  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    return messages.filter((m) => m.toId === currentUser.id && !m.read).length;
  }, [messages, currentUser]);

  // ============================================================================
  // EMAILJS HELPER
  // ============================================================================
  const sendEmailNotification = async ({ toEmail, toName, subject, messageText, linkUrl }) => {
    if (
      !toEmail ||
      !schoolSettings.emailjsServiceId ||
      !schoolSettings.emailjsTemplateId ||
      !schoolSettings.emailjsPublicKey
    ) {
      return;
    }
    try {
      await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: schoolSettings.emailjsServiceId,
          template_id: schoolSettings.emailjsTemplateId,
          user_id: schoolSettings.emailjsPublicKey,
          template_params: {
            to_email: toEmail,
            to_name: toName || 'Student',
            subject: subject || 'New Message — Learn To Pass With Us',
            message: `${messageText}\n\nOpen your inbox directly: ${
              linkUrl || `${window.location.origin}?tab=messages`
            }`,
            action_url: linkUrl || `${window.location.origin}?tab=messages`,
          },
        }),
      });
    } catch (err) {
      console.warn('EmailJS notification failed:', err);
    }
  };

  // ============================================================================
  // DATA MUTATION HANDLERS
  // ============================================================================
  const persistAccountUpdate = async (accountId, updates) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', accountId), updates);
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === accountId ? { ...a, ...updates } : a))
      );
    }
  };

  const handleSendMessage = async ({ fromId, fromName, toId, text }) => {
    if (!text?.trim() || !toId) return;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newMsg = {
      id: msgId,
      fromId: fromId || currentUser?.id || 'system',
      fromName: fromName || currentUser?.name || 'Learn To Pass With Us',
      toId,
      text: text.trim(),
      read: false,
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await setDoc(doc(dbInstance, 'messages', msgId), newMsg);
    } else {
      setMessages((prev) => [...prev, newMsg]);
    }

    const recipient = accounts.find((a) => a.id === toId);
    if (recipient?.email) {
      sendEmailNotification({
        toEmail: recipient.email,
        toName: recipient.name,
        subject: `New Message from ${newMsg.fromName} — Learn To Pass With Us`,
        messageText: newMsg.text,
        linkUrl: `${window.location.origin}?tab=messages`,
      });
    }
  };

  const handleMarkThreadAsRead = async (contactId) => {
    if (!currentUser) return;
    const unreadInThread = messages.filter(
      (m) => m.toId === currentUser.id && m.fromId === contactId && !m.read
    );
    if (unreadInThread.length === 0) return;

    if (hasRealFirebaseConfig && dbInstance) {
      for (const m of unreadInThread) {
        await updateDoc(doc(dbInstance, 'messages', m.id), { read: true });
      }
    } else {
      const ids = new Set(unreadInThread.map((m) => m.id));
      setMessages((prev) => prev.map((m) => (ids.has(m.id) ? { ...m, read: true } : m)));
    }
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    const found = accounts.find(
      (a) =>
        a.email?.trim().toLowerCase() === loginEmail.trim().toLowerCase() &&
        a.password === loginPassword
    );
    if (!found) {
      setAuthError('Invalid email address or password.');
      return;
    }
    setSessionUserId(found.id);
    setJustSignedUpUserId(null);
    const params = new URLSearchParams(window.location.search);
    setActiveTab(params.get('tab') || 'dashboard');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setAuthError('Please complete your name, email address, and password.');
      return;
    }
    const exists = accounts.some(
      (a) => a.email?.trim().toLowerCase() === regEmail.trim().toLowerCase()
    );
    if (exists) {
      setAuthError('An account with that email address already exists.');
      return;
    }

    const newId = `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newAccount = {
      id: newId,
      role: regRole,
      name: regName.trim(),
      email: regEmail.trim(),
      phone: regPhone.trim(),
      password: regPassword,
      address: regAddress.trim() || 'Chichester',
      postcodeArea: regPostcodeArea || 'PO19',
      savedLocations: [],
      termsAccepted: regRole === 'instructor',
      licenceNumber: '',
      licenceExpiry: '',
      dvlaCheckCode: '',
      glassesRequired: false,
      licenceVerified: false,
      hoursBooked: 0,
      hoursDelivered: 0,
      hoursCancelled: 0,
      customRates: {},
      theoryTestDate: '',
      theoryTestPassed: false,
      practicalTestDate: '',
      practicalTestTime: '10:00',
      practicalTestCentre: 'Chichester Practical Test Centre',
      practicalTestPassed: false,
      progress: {},
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await setDoc(doc(dbInstance, 'accounts', newId), newAccount);
    } else {
      setAccounts((prev) => [...prev, newAccount]);
    }

    setSessionUserId(newId);
    if (regRole === 'pupil') {
      setJustSignedUpUserId(newId);
    }
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    setSessionUserId(null);
    setJustSignedUpUserId(null);
    setActiveTab('dashboard');
  };

  const handleAcceptTerms = async () => {
    if (!currentUser) return;
    await persistAccountUpdate(currentUser.id, {
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
    });
    setJustSignedUpUserId(null);
    showToast('Terms & Conditions accepted. Welcome!');
  };

  // Instant lesson booking (single, repeat, or 10-lesson block)
  const handleCreateBookingRequest = async (bookingItems) => {
    const items = Array.isArray(bookingItems) ? bookingItems : [bookingItems];
    if (items.length === 0) return;

    const pupil = accounts.find((a) => a.id === items[0].pupilId) || currentUser;
    let totalAddedHours = 0;

    for (const item of items) {
      const lessonId = `les_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const durMins = Number(item.durationMinutes) || 60;
      totalAddedHours += durMins / 60;

      const newLesson = {
        id: lessonId,
        pupilId: item.pupilId,
        pupilName: item.pupilName || pupil?.name || 'Pupil',
        date: normalizeDateStr(item.date),
        startTime: item.startTime,
        durationMinutes: durMins,
        pickupAddress: item.pickupAddress || pupil?.address || 'Home Address',
        pickupArea: item.pickupArea || pupil?.postcodeArea || 'PO19',
        dropoffAddress: item.dropoffAddress || pupil?.address || 'Home Address',
        dropoffArea: item.dropoffArea || pupil?.postcodeArea || 'PO19',
        isBlock10: Boolean(item.isBlock10),
        status: 'confirmed',
        delivered: false,
        instructorNote: '',
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await setDoc(doc(dbInstance, 'lessons', lessonId), newLesson);
      } else {
        setLessons((prev) => [...prev, newLesson]);
      }
    }

    if (pupil) {
      const updatedBooked = Number(((pupil.hoursBooked || 0) + totalAddedHours).toFixed(2));
      await persistAccountUpdate(pupil.id, { hoursBooked: updatedBooked });
    }

    showToast(
      items.length === 1
        ? `Lesson booked for ${formatDisplayDate(items[0].date)} at ${items[0].startTime}!`
        : `${items.length} lessons booked successfully!`
    );
  };

  // Custom slot request when no standard slot is available
  const handleRequestCustomSlot = async ({ date, startTime, durationMinutes, pickupAddress, pickupArea, dropoffAddress, dropoffArea, note }) => {
    if (!currentUser) return;
    const lessonId = `les_req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLesson = {
      id: lessonId,
      pupilId: currentUser.id,
      pupilName: currentUser.name,
      date: normalizeDateStr(date),
      startTime,
      durationMinutes: Number(durationMinutes) || 60,
      pickupAddress: pickupAddress || currentUser.address || 'Home Address',
      pickupArea: pickupArea || currentUser.postcodeArea || 'PO19',
      dropoffAddress: dropoffAddress || currentUser.address || 'Home Address',
      dropoffArea: dropoffArea || currentUser.postcodeArea || 'PO19',
      isCustomSlotRequest: true,
      requestNote: note || '',
      status: 'pending',
      delivered: false,
      instructorNote: '',
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await setDoc(doc(dbInstance, 'lessons', lessonId), newLesson);
    } else {
      setLessons((prev) => [...prev, newLesson]);
    }

    const instructor = accounts.find((a) => a.role === 'instructor');
    if (instructor) {
      await handleSendMessage({
        fromId: currentUser.id,
        fromName: currentUser.name,
        toId: instructor.id,
        text: `📅 Custom Slot Request: ${currentUser.name} requested a ${durationMinutes}-min lesson on ${formatDisplayDate(
          date
        )} at ${startTime}.${note ? ` Note: "${note}"` : ''} Review & approve on your Home dashboard.`,
      });
    }

    showToast('Slot request sent to your instructor for review!');
  };

  const handleRescheduleLesson = async (lesson, newDate, newStartTime) => {
    const updates = {
      date: normalizeDateStr(newDate),
      startTime: newStartTime,
      status: 'confirmed',
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lesson.id), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, ...updates } : l))
      );
    }
    showToast(`Lesson rescheduled to ${formatDisplayDate(newDate)} at ${newStartTime}.`);
  };

  const handleCancelLesson = async (lesson, cancelledByRole = 'pupil') => {
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lesson.id), {
        status: 'cancelled',
        cancelledBy: cancelledByRole,
        cancelledAt: new Date().toISOString(),
      });
    } else {
      setLessons((prev) =>
        prev.map((l) =>
          l.id === lesson.id
            ? { ...l, status: 'cancelled', cancelledBy: cancelledByRole }
            : l
        )
      );
    }

    const pupil = accounts.find((a) => a.id === lesson.pupilId);
    if (pupil) {
      const hrs = (Number(lesson.durationMinutes) || 60) / 60;
      const nextBooked = Math.max(0, Number(((pupil.hoursBooked || 0) - hrs).toFixed(2)));
      const nextCancelled = Number(((pupil.hoursCancelled || 0) + hrs).toFixed(2));
      await persistAccountUpdate(pupil.id, {
        hoursBooked: nextBooked,
        hoursCancelled: nextCancelled,
      });
    }

    showToast('Lesson cancelled and slot reopened.');
  };

  const handleMarkLessonDelivered = async (lesson, noteText = '') => {
    const updates = {
      delivered: true,
      status: 'confirmed',
      instructorNote: noteText.trim(),
      deliveredAt: new Date().toISOString(),
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lesson.id), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, ...updates } : l))
      );
    }

    const pupil = accounts.find((a) => a.id === lesson.pupilId);
    if (pupil) {
      const hrs = (Number(lesson.durationMinutes) || 60) / 60;
      const nextBooked = Math.max(0, Number(((pupil.hoursBooked || 0) - hrs).toFixed(2)));
      const nextDelivered = Number(((pupil.hoursDelivered || 0) + hrs).toFixed(2));
      await persistAccountUpdate(pupil.id, {
        hoursBooked: nextBooked,
        hoursDelivered: nextDelivered,
      });
    }

    showToast(`Marked ${lesson.pupilName}'s lesson as delivered!`);
  };

  const handleDecidePendingTestLesson = async (lesson, approve) => {
    const newStatus = approve ? 'confirmed' : 'declined';
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lesson.id), { status: newStatus });
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, status: newStatus } : l))
      );
    }

    const pupil = accounts.find((a) => a.id === lesson.pupilId);
    if (approve && pupil) {
      const hrs = (Number(lesson.durationMinutes) || 60) / 60;
      await persistAccountUpdate(pupil.id, {
        hoursBooked: Number(((pupil.hoursBooked || 0) + hrs).toFixed(2)),
      });
    }

    if (pupil && currentUser) {
      await handleSendMessage({
        fromId: currentUser.id,
        fromName: currentUser.name,
        toId: pupil.id,
        text: approve
          ? `✅ Your ${lesson.isTestBooking ? 'Practical Driving Test' : 'requested'} booking on ${formatDisplayDate(
              lesson.date
            )} at ${lesson.startTime} has been APPROVED and added to your diary!`
          : `❌ Your requested slot on ${formatDisplayDate(lesson.date)} at ${
              lesson.startTime
            } could not be confirmed. Please reply here so we can arrange an alternative time.`,
      });
    }

    showToast(approve ? 'Request approved & pupil notified!' : 'Request declined & pupil notified.');
  };

  // Theory & Practical Test submission with automatic diary check
  const handleSaveTestsAndAutoBook = async ({
    theoryTestDate,
    theoryTestPassed,
    practicalTestDate,
    practicalTestTime,
    practicalTestCentre,
    practicalTestPassed,
  }) => {
    if (!currentUser) return;

    const prevPracticalDate = currentUser.practicalTestDate;
    const prevPracticalTime = currentUser.practicalTestTime;
    const prevPracticalCentre = currentUser.practicalTestCentre;

    await persistAccountUpdate(currentUser.id, {
      theoryTestDate: normalizeDateStr(theoryTestDate),
      theoryTestPassed: Boolean(theoryTestPassed),
      practicalTestDate: theoryTestPassed ? normalizeDateStr(practicalTestDate) : '',
      practicalTestTime: theoryTestPassed ? practicalTestTime || '10:00' : '',
      practicalTestCentre: theoryTestPassed ? practicalTestCentre || '' : '',
      practicalTestPassed: theoryTestPassed ? Boolean(practicalTestPassed) : false,
    });

    const isNewPracticalBooking =
      theoryTestPassed &&
      practicalTestDate &&
      practicalTestTime &&
      practicalTestCentre &&
      (normalizeDateStr(practicalTestDate) !== normalizeDateStr(prevPracticalDate) ||
        practicalTestTime !== prevPracticalTime ||
        practicalTestCentre !== prevPracticalCentre);

    if (!isNewPracticalBooking) {
      showToast('Test details saved & synced with your instructor!');
      return;
    }

    // Calculate required booking window:
    // 1 hr before test (rounded down to nearest 30-min slot) + 1 hr test + travel back to home postcode
    const testStartMins = timeToMinutes(practicalTestTime);
    const rawPreStart = testStartMins - 60;
    const roundedStartMins = Math.floor(rawPreStart / 30) * 30;
    const centreObj =
      TEST_CENTRES.find((c) => c.name === practicalTestCentre) || TEST_CENTRES[0];
    const returnDriveMins = estimateTravelMinutes(
      centreObj.area,
      currentUser.postcodeArea || 'PO19'
    );
    const totalEndMins = testStartMins + 60 + returnDriveMins;
    const totalDurationMins = Math.max(120, Math.ceil((totalEndMins - roundedStartMins) / 30) * 30);

    const daySlots = computeSlotAvailability({
      date: practicalTestDate,
      durationMinutes: totalDurationMins,
      pickupArea: currentUser.postcodeArea || 'PO19',
      dropoffArea: currentUser.postcodeArea || 'PO19',
      lessons,
      accounts,
      unavailability,
      rotaEvents,
      settings: schoolSettings,
    });

    const targetSlotStart = minutesToTime(roundedStartMins);
    const matchingSlot = daySlots.find((s) => s.startTime === targetSlotStart);
    const instructor = accounts.find((a) => a.role === 'instructor');

    if (matchingSlot && matchingSlot.available) {
      const lessonId = `les_test_${Date.now()}`;
      const testLesson = {
        id: lessonId,
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        date: normalizeDateStr(practicalTestDate),
        startTime: targetSlotStart,
        durationMinutes: totalDurationMins,
        pickupAddress: currentUser.address || 'Home Address',
        pickupArea: currentUser.postcodeArea || 'PO19',
        dropoffAddress: `${practicalTestCentre} → Home`,
        dropoffArea: currentUser.postcodeArea || 'PO19',
        isTestBooking: true,
        testCentre: practicalTestCentre,
        testTime: practicalTestTime,
        status: 'pending',
        delivered: false,
        instructorNote: '',
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await setDoc(doc(dbInstance, 'lessons', lessonId), testLesson);
      } else {
        setLessons((prev) => [...prev, testLesson]);
      }

      if (instructor) {
        await handleSendMessage({
          fromId: currentUser.id,
          fromName: currentUser.name,
          toId: instructor.id,
          text: `🎓 Practical Driving Test Booked! ${currentUser.name} booked a test on ${formatDisplayDate(
            practicalTestDate
          )} at ${practicalTestTime} (${practicalTestCentre}). A provisional ${totalDurationMins}-min test booking starting at ${targetSlotStart} is awaiting your approval on the Home dashboard.`,
        });
      }
      showToast('Practical test saved! Test lesson reserved pending instructor approval.');
    } else {
      if (instructor) {
        await handleSendMessage({
          fromId: currentUser.id,
          fromName: currentUser.name,
          toId: instructor.id,
          text: `⚠️ Practical Driving Test Clash: ${currentUser.name} booked a test on ${formatDisplayDate(
            practicalTestDate
          )} at ${practicalTestTime} (${practicalTestCentre}), but ${targetSlotStart} (${totalDurationMins} mins) conflicted with your diary.`,
        });
        await handleSendMessage({
          fromId: instructor.id,
          fromName: instructor.name,
          toId: currentUser.id,
          text: `Hi ${currentUser.name}, we received your Practical Driving Test details for ${formatDisplayDate(
            practicalTestDate
          )} at ${practicalTestTime} (${practicalTestCentre}). That exact window currently overlaps with an existing diary entry, so your instructor will look into it and be in touch shortly.`,
        });
      }
      showToast('Test saved! Your instructor has been notified to check diary availability.');
    }
  };

  // Account Deletion with Complete Lesson Cleanup & Broadcast Alerts
  const handleDeleteAccount = async (accountId) => {
    const targetAccount = accounts.find((a) => a.id === accountId);
    if (!targetAccount) return;

    const isDeletingSelf = currentUser && currentUser.id === accountId;
    const instructorAccount = accounts.find((a) => a.role === 'instructor');

    if (targetAccount.role === 'pupil') {
      const targetNameLower = (targetAccount.name || '').trim().toLowerCase();
      const allPupilLessons = lessons.filter(
        (l) =>
          l.pupilId === accountId ||
          (targetNameLower && (l.pupilName || '').trim().toLowerCase() === targetNameLower)
      );

      const freedUpcomingLessons = allPupilLessons.filter(
        (l) => !l.delivered && (l.status === 'confirmed' || l.status === 'pending')
      );

      if (allPupilLessons.length > 0) {
        if (hasRealFirebaseConfig && dbInstance) {
          for (const lesson of allPupilLessons) {
            await deleteDoc(doc(dbInstance, 'lessons', lesson.id));
          }
        } else {
          const removeIds = new Set(allPupilLessons.map((l) => l.id));
          setLessons((prev) => prev.filter((l) => !removeIds.has(l.id)));
        }
      }

      const remainingPupils = accounts.filter(
        (a) => a.role === 'pupil' && a.id !== accountId
      );
      if (remainingPupils.length > 0 && freedUpcomingLessons.length > 0) {
        const sender = instructorAccount || currentUser;
        for (const p of remainingPupils) {
          await handleSendMessage({
            fromId: sender?.id || 'system',
            fromName: sender?.name || schoolSettings.schoolName,
            toId: p.id,
            text: `📅 New Lesson Slots Available! Some upcoming lesson slots have just become available in the diary. Open your Lessons tab to book if you'd like an extra session.`,
          });
        }
      }
    } else if (targetAccount.role === 'instructor') {
      const remainingInstructors = accounts.filter(
        (a) => a.role === 'instructor' && a.id !== accountId
      );
      if (remainingInstructors.length === 0) {
        const allPupils = accounts.filter((a) => a.role === 'pupil');
        for (const p of allPupils) {
          await handleSendMessage({
            fromId: targetAccount.id,
            fromName: targetAccount.name,
            toId: p.id,
            text: `Important Notice: ${schoolSettings.schoolName} has now closed. Thank you for learning to drive with us, and we wish you every success on the road.`,
          });
        }
      }
    }

    if (hasRealFirebaseConfig && dbInstance) {
      await deleteDoc(doc(dbInstance, 'accounts', accountId));
    } else {
      setAccounts((prev) => prev.filter((a) => a.id !== accountId));
    }

    if (isDeletingSelf) {
      handleLogout();
    } else {
      showToast(`${targetAccount.name}'s account and all associated lessons have been removed.`);
    }
  };

  // Work Rota Sync (.ics URL or file)
  const handleSyncRotaFromText = async (icsContent, sourceUrl = '') => {
    const parsed = parseIcsTextToEvents(icsContent);
    if (parsed.length === 0) {
      showToast('No calendar shifts were found in that feed/file.', 'error');
      return false;
    }

    if (hasRealFirebaseConfig && dbInstance) {
      const existingSnap = await getDocs(collection(dbInstance, 'rotaEvents'));
      for (const d of existingSnap.docs) {
        await deleteDoc(doc(dbInstance, 'rotaEvents', d.id));
      }
      for (const ev of parsed) {
        await setDoc(doc(dbInstance, 'rotaEvents', ev.id), ev);
      }
      if (sourceUrl) {
        await setDoc(doc(dbInstance, 'settings', 'school'), { rotaUrl: sourceUrl }, { merge: true });
      }
    } else {
      setRotaEvents(parsed);
      if (sourceUrl) {
        setSchoolSettings((prev) => ({ ...prev, rotaUrl: sourceUrl }));
      }
    }

    showToast(`Synced ${parsed.length} rota shifts (+1hr pre/post buffers applied)!`);
    return true;
  };

  // ============================================================================
  // 6. AUTHENTICATION SCREEN (NO DEMO ACCOUNTS)
  // ============================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex flex-col justify-center items-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-700 to-indigo-700 p-7 text-white text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
              <span
                className={`w-2 h-2 rounded-full ${
                  hasRealFirebaseConfig ? 'bg-emerald-400' : 'bg-amber-300'
                }`}
              />
              {hasRealFirebaseConfig ? 'Live Booking Portal' : 'Local Preview Mode'}
            </div>
            <div className="w-14 h-14 bg-white/15 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Car className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {schoolSettings.schoolName}
            </h1>
            <p className="text-blue-100 text-sm mt-1">
              DVSA Approved Driving Tuition & Pupil Booking Portal
            </p>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`py-2 text-sm font-bold rounded-lg transition ${
                  authMode === 'login'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`py-2 text-sm font-bold rounded-lg transition ${
                  authMode === 'register'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authMode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-600/20 transition"
                >
                  Sign In to Portal
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Account Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegRole('pupil')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
                        regRole === 'pupil'
                          ? 'bg-blue-50 border-blue-600 text-blue-700'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      Learner Pupil
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegRole('instructor')}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
                        regRole === 'instructor'
                          ? 'bg-blue-50 border-blue-600 text-blue-700'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      Driving Instructor
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Alex Taylor"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="alex@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="07700 900000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {regRole === 'pupil' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Home Pick-Up Address
                      </label>
                      <input
                        type="text"
                        required
                        value={regAddress}
                        onChange={(e) => {
                          setRegAddress(e.target.value);
                          const detected = extractPostcodeArea(e.target.value);
                          if (detected) setRegPostcodeArea(detected);
                        }}
                        placeholder="House number, street, town & postcode"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Postcode Area (For 30-Min Travel Radius)
                      </label>
                      <select
                        value={regPostcodeArea}
                        onChange={(e) => setRegPostcodeArea(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:border-blue-500"
                      >
                        {POSTCODE_AREAS.map((area) => (
                          <option key={area.code} value={area.code}>
                            {area.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Create Password
                  </label>
                  <input
                    type="password"
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Choose a password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-600/20 transition"
                >
                  Create Account & Continue
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // 7. AUTHENTICATED PORTAL SHELL
  // ============================================================================
  const showTermsSplash =
    !isInstructor && justSignedUpUserId === currentUser.id && !currentUser.termsAccepted;

  const navItems = isInstructor
    ? [
        { id: 'dashboard', label: 'Home', icon: Car },
        { id: 'diary', label: 'Diary', icon: Calendar },
        { id: 'pupils', label: 'Pupils', icon: Users },
        { id: 'progress', label: 'Syllabus', icon: Award },
        { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessagesCount },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'dashboard', label: 'Lessons', icon: Car },
        { id: 'diary', label: 'Diary', icon: Calendar },
        { id: 'progress', label: 'Progress', icon: Award },
        { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessagesCount },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {showTermsSplash && (
        <TermsSplashModal
          termsText={schoolSettings.termsAndConditions}
          pupilName={currentUser.name}
          onAccept={handleAcceptTerms}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3.5 rounded-2xl shadow-xl border text-sm font-bold flex items-center gap-2.5 ${
            toast.type === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Car className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 leading-tight">
                {schoolSettings.schoolName}
              </h1>
              <p className="text-xs text-slate-500">
                {isInstructor ? 'Instructor Portal' : 'Pupil Portal'} • {currentUser.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-600 flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-6xl mx-auto px-4 flex items-center gap-1 overflow-x-auto pb-2">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="ml-0.5 px-2 py-0.5 text-[11px] font-extrabold rounded-full bg-red-600 text-white shadow-sm">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl w-full mx-auto px-4 py-6 flex-1">
        {activeTab === 'dashboard' && isInstructor && (
          <InstructorDashboardView
            lessons={lessons}
            accounts={accounts}
            onMarkLessonDelivered={handleMarkLessonDelivered}
            onCancelLesson={(lesson) => handleCancelLesson(lesson, 'instructor')}
            onDecidePendingTestLesson={handleDecidePendingTestLesson}
          />
        )}

        {activeTab === 'dashboard' && !isInstructor && (
          <PupilDashboardView
            currentUser={currentUser}
            accounts={accounts}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
            settings={schoolSettings}
            onCreateBookingRequest={handleCreateBookingRequest}
            onRequestCustomSlot={handleRequestCustomSlot}
            onRescheduleLesson={handleRescheduleLesson}
            onCancelLesson={(lesson) => handleCancelLesson(lesson, 'pupil')}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'diary' && isInstructor && (
          <GoogleStyleDiaryView
            isInstructor={true}
            currentUser={currentUser}
            accounts={accounts}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
          />
        )}

        {activeTab === 'diary' && !isInstructor && (
          <PupilLessonDiaryAndCostsView
            currentUser={currentUser}
            accounts={accounts}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
            settings={schoolSettings}
            onRescheduleLesson={handleRescheduleLesson}
            onCancelLesson={(lesson) => handleCancelLesson(lesson, 'pupil')}
          />
        )}

        {activeTab === 'pupils' && isInstructor && (
          <InstructorPupilsDirectoryView
            accounts={accounts}
            lessons={lessons}
            settings={schoolSettings}
            onUpdateAccount={persistAccountUpdate}
            onDeleteAccount={handleDeleteAccount}
            showToast={showToast}
          />
        )}

        {activeTab === 'progress' && (
          <SyllabusFlowchartView
            isInstructor={isInstructor}
            currentUser={currentUser}
            accounts={accounts}
            onUpdateAccount={persistAccountUpdate}
            onSaveTestsAndAutoBook={handleSaveTestsAndAutoBook}
            showToast={showToast}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            currentUser={currentUser}
            accounts={accounts}
            messages={messages}
            onSendMessage={handleSendMessage}
            onMarkThreadAsRead={handleMarkThreadAsRead}
          />
        )}

        {activeTab === 'settings' && (
          <AccountAndCalendarSettingsView
            isInstructor={isInstructor}
            currentUser={currentUser}
            accounts={accounts}
            settings={schoolSettings}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
            onUpdateAccount={persistAccountUpdate}
            onDeleteAccount={handleDeleteAccount}
            onSendMessage={handleSendMessage}
            onUpdateSettings={async (newSet) => {
              if (hasRealFirebaseConfig && dbInstance) {
                await setDoc(doc(dbInstance, 'settings', 'school'), newSet, { merge: true });
              } else {
                setSchoolSettings((prev) => ({ ...prev, ...newSet }));
              }
              showToast('Settings saved!');
            }}
            onAddUnavailability={async (block) => {
              const id = `unav_${Date.now()}`;
              const item = { id, ...block };
              if (hasRealFirebaseConfig && dbInstance) {
                await setDoc(doc(dbInstance, 'unavailability', id), item);
              } else {
                setUnavailability((prev) => [...prev, item]);
              }
              showToast('Diary unavailability added.');
            }}
            onRemoveUnavailability={async (id) => {
              if (hasRealFirebaseConfig && dbInstance) {
                await deleteDoc(doc(dbInstance, 'unavailability', id));
              } else {
                setUnavailability((prev) => prev.filter((u) => u.id !== id));
              }
              showToast('Diary unavailability removed.');
            }}
            onSyncRotaFromText={handleSyncRotaFromText}
            showToast={showToast}
          />
        )}
      </main>
    </div>
  );
}

// ============================================================================
// 8. INSTRUCTOR HOME DASHBOARD
// ============================================================================
function InstructorDashboardView({
  lessons,
  accounts,
  onMarkLessonDelivered,
  onCancelLesson,
  onDecidePendingTestLesson,
}) {
  const [noteDrafts, setNoteDrafts] = useState({});

  const activePupilIds = useMemo(
    () => new Set(accounts.filter((a) => a.role === 'pupil').map((a) => a.id)),
    [accounts]
  );

  const activeLessons = useMemo(
    () => lessons.filter((l) => activePupilIds.has(l.pupilId)),
    [lessons, activePupilIds]
  );

  const pendingRequests = useMemo(
    () =>
      activeLessons
        .filter((l) => l.status === 'pending')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [activeLessons]
  );

  const upcomingBooked = useMemo(
    () =>
      activeLessons
        .filter((l) => l.status === 'confirmed' && !l.delivered)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [activeLessons]
  );

  const deliveredCount = useMemo(
    () => activeLessons.filter((l) => l.delivered).length,
    [activeLessons]
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Active Pupils
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-1">
            {activePupilIds.size}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Upcoming Lessons Booked
          </div>
          <div className="text-3xl font-extrabold text-blue-600 mt-1">
            {upcomingBooked.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Lessons Delivered
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-1">
            {deliveredCount}
          </div>
        </div>
      </div>

      {/* Pending Practical Test & Custom Slot Approvals */}
      {pendingRequests.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5 space-y-4">
          <div className="flex items-center gap-2 text-amber-900 font-extrabold text-base">
            <Bell className="w-5 h-5 text-amber-600" />
            <span>Pending Test & Custom Slot Requests ({pendingRequests.length})</span>
          </div>
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-xl border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900">{req.pupilName}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                      {req.isTestBooking ? 'Practical Test Booking' : 'Custom Slot Request'}
                    </span>
                  </div>
                  <div className="text-sm text-slate-700 font-medium">
                    {formatDisplayDate(req.date)} • {req.startTime} ({req.durationMinutes} mins)
                  </div>
                  <div className="text-xs text-slate-500">
                    Pick-up: {req.pickupAddress} ({req.pickupArea})
                  </div>
                  {req.requestNote && (
                    <div className="text-xs text-slate-600 italic">“{req.requestNote}”</div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onDecidePendingTestLesson(req, true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Approve & Book
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecidePendingTestLesson(req, false)}
                    className="px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upcoming Booked Lessons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">
            Upcoming Booked Lessons
          </h2>
          <span className="text-xs font-bold text-slate-400">
            10-min notes wrap-up + 30-min drive radius enforced
          </span>
        </div>

        {upcomingBooked.length === 0 ? (
          <div className="text-center py-10 text-slate-400 text-sm">
            No upcoming lessons booked right now.
          </div>
        ) : (
          <div className="space-y-3">
            {upcomingBooked.map((lesson) => (
              <div
                key={lesson.id}
                className="rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-blue-300 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900 text-base">
                      {lesson.pupilName}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {formatDisplayDate(lesson.date)} at {lesson.startTime} ({lesson.durationMinutes} mins)
                    </span>
                    {lesson.isBlock10 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700">
                        10-Lesson Block
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Pick-up:</strong> {lesson.pickupAddress} ({lesson.pickupArea}) •{' '}
                    <strong>Drop-off:</strong> {lesson.dropoffAddress} ({lesson.dropoffArea})
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={noteDrafts[lesson.id] || ''}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [lesson.id]: e.target.value }))
                    }
                    placeholder="Optional lesson notes for pupil..."
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500 min-w-[200px]"
                  />
                  <button
                    type="button"
                    onClick={() => onMarkLessonDelivered(lesson, noteDrafts[lesson.id] || '')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Mark Delivered
                  </button>
                  <button
                    type="button"
                    onClick={() => onCancelLesson(lesson)}
                    className="px-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 9. PUPIL LESSONS BOOKING DASHBOARD (SINGLE, REPEAT, 10-BLOCK, REQUEST SLOT)
// ============================================================================
function PupilDashboardView({
  currentUser,
  accounts,
  lessons,
  unavailability,
  rotaEvents,
  settings,
  onCreateBookingRequest,
  onRequestCustomSlot,
  onRescheduleLesson,
  onCancelLesson,
  onGoToSettings,
}) {
  const [bookingMode, setBookingMode] = useState('single'); // 'single' | 'block10'
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [selectedTime, setSelectedTime] = useState('');
  const [repeatIntervalWeeks, setRepeatIntervalWeeks] = useState(0);
  const [repeatCount, setRepeatCount] = useState(4);

  // Pick-up & drop-off location options
  const locationOptions = useMemo(() => {
    const base = [
      {
        id: 'home',
        label: `Home — ${currentUser.address || 'Home Address'} (${currentUser.postcodeArea || 'PO19'})`,
        address: currentUser.address || 'Home Address',
        area: currentUser.postcodeArea || 'PO19',
      },
    ];
    (currentUser.savedLocations || []).forEach((loc, idx) => {
      base.push({
        id: loc.id || `saved_${idx}`,
        label: `${loc.label || 'Saved Location'} — ${loc.address} (${loc.postcodeArea || 'PO19'})`,
        address: loc.address,
        area: loc.postcodeArea || 'PO19',
      });
    });
    return base;
  }, [currentUser]);

  const [pickupId, setPickupId] = useState('home');
  const [dropoffId, setDropoffId] = useState('home');
  const pickupOption = locationOptions.find((l) => l.id === pickupId) || locationOptions[0];
  const dropoffOption = locationOptions.find((l) => l.id === dropoffId) || locationOptions[0];

  // 10-Lesson Block builder state
  const [blockStartDate, setBlockStartDate] = useState(getTodayDateStr());
  const [blockDefaultTime, setBlockDefaultTime] = useState('10:00');
  const [blockDaysOfWeek, setBlockDaysOfWeek] = useState([6]); // Saturday default
  const [blockRows, setBlockRows] = useState([]);

  useEffect(() => {
    const rows = [];
    let cursor = normalizeDateStr(blockStartDate) || getTodayDateStr();
    const activeDays = blockDaysOfWeek.length > 0 ? blockDaysOfWeek : [6];
    let guard = 0;
    while (rows.length < 10 && guard < 180) {
      const [y, m, d] = cursor.split('-').map(Number);
      const dow = new Date(y, m - 1, d).getDay();
      if (activeDays.includes(dow)) {
        rows.push({
          index: rows.length + 1,
          date: cursor,
          startTime: blockDefaultTime,
        });
      }
      cursor = addDaysToDateStr(cursor, 1);
      guard++;
    }
    setBlockRows(rows);
  }, [blockStartDate, blockDefaultTime, blockDaysOfWeek]);

  // Custom slot request state
  const [showCustomRequest, setShowCustomRequest] = useState(false);
  const [customReqDate, setCustomReqDate] = useState(getTodayDateStr());
  const [customReqTime, setCustomReqTime] = useState('10:00');
  const [customReqNote, setCustomReqNote] = useState('');

  // Reschedule & Cancel modal state
  const [cancelPromptLesson, setCancelPromptLesson] = useState(null);
  const [rescheduleLesson, setRescheduleLesson] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTodayDateStr());
  const [rescheduleTime, setRescheduleTime] = useState('');

  const computedSlots = useMemo(
    () =>
      computeSlotAvailability({
        date: selectedDate,
        durationMinutes,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
        accounts,
        unavailability,
        rotaEvents,
        settings,
      }),
    [
      selectedDate,
      durationMinutes,
      pickupOption,
      dropoffOption,
      lessons,
      accounts,
      unavailability,
      rotaEvents,
      settings,
    ]
  );

  const openSlots = useMemo(() => computedSlots.filter((s) => s.available), [computedSlots]);

  const repeatPreview = useMemo(() => {
    if (!selectedTime || repeatIntervalWeeks === 0) return [];
    const items = [];
    for (let i = 0; i < repeatCount; i++) {
      const dStr = addDaysToDateStr(selectedDate, i * repeatIntervalWeeks * 7);
      const daySlots = computeSlotAvailability({
        date: dStr,
        durationMinutes,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
        accounts,
        unavailability,
        rotaEvents,
        settings,
      });
      const slot = daySlots.find((s) => s.startTime === selectedTime);
      items.push({
        date: dStr,
        startTime: selectedTime,
        available: Boolean(slot && slot.available),
        conflictReason: slot?.conflictReason || 'Unavailable',
      });
    }
    return items;
  }, [
    selectedDate,
    selectedTime,
    repeatIntervalWeeks,
    repeatCount,
    durationMinutes,
    pickupOption,
    dropoffOption,
    lessons,
    accounts,
    unavailability,
    rotaEvents,
    settings,
  ]);

  const evaluatedBlockRows = useMemo(() => {
    return blockRows.map((row) => {
      const daySlots = computeSlotAvailability({
        date: row.date,
        durationMinutes: 60,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
        accounts,
        unavailability,
        rotaEvents,
        settings,
      });
      const slot = daySlots.find((s) => s.startTime === row.startTime);
      return {
        ...row,
        available: Boolean(slot && slot.available),
        conflictReason: slot?.conflictReason || 'Unavailable',
      };
    });
  }, [blockRows, pickupOption, dropoffOption, lessons, accounts, unavailability, rotaEvents, settings]);

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleLesson) return [];
    return computeSlotAvailability({
      date: rescheduleDate,
      durationMinutes: Number(rescheduleLesson.durationMinutes) || 60,
      pickupArea: rescheduleLesson.pickupArea || 'PO19',
      dropoffArea: rescheduleLesson.dropoffArea || rescheduleLesson.pickupArea || 'PO19',
      lessons,
      accounts,
      unavailability,
      rotaEvents,
      settings,
      ignoreLessonId: rescheduleLesson.id,
    });
  }, [rescheduleLesson, rescheduleDate, lessons, accounts, unavailability, rotaEvents, settings]);

  const myUpcomingLessons = useMemo(
    () =>
      lessons
        .filter(
          (l) =>
            l.pupilId === currentUser.id &&
            !l.delivered &&
            (l.status === 'confirmed' || l.status === 'pending')
        )
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [lessons, currentUser.id]
  );

  const rates = getPupilEffectiveRates(currentUser, settings);

  return (
    <div className="space-y-6">
      {/* Driving Licence Prompt Banner if missing */}
      {!currentUser.licenceNumber && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-extrabold text-blue-950">
                Add Your Driving Licence Details & DVLA Check Code
              </div>
              <p className="text-xs text-blue-800">
                Please enter your 16-character provisional licence number and send your DVLA check code before your first lesson.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToSettings}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
          >
            Enter Licence Details →
          </button>
        </div>
      )}

      {/* Cancel vs Reschedule Prompt Modal */}
      {cancelPromptLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Cancel or Reschedule Lesson?
            </h3>
            <p className="text-sm text-slate-600">
              Would you like to <strong>reschedule</strong> your lesson on{' '}
              <strong>{formatDisplayDate(cancelPromptLesson.date)}</strong> at{' '}
              <strong>{cancelPromptLesson.startTime}</strong> to another date/time, or cancel it permanently?
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = cancelPromptLesson;
                  setCancelPromptLesson(null);
                  setRescheduleLesson(target);
                  setRescheduleDate(target.date);
                  setRescheduleTime('');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                Reschedule Lesson
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = cancelPromptLesson;
                  setCancelPromptLesson(null);
                  onCancelLesson(target);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Cancel Permanently
              </button>
              <button
                type="button"
                onClick={() => setCancelPromptLesson(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold"
              >
                Keep
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Lesson Modal */}
      {rescheduleLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Reschedule Lesson</h3>
              <button
                type="button"
                onClick={() => setRescheduleLesson(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                New Lesson Date
              </label>
              <CalendarDateInput
                value={rescheduleDate}
                minDate={getTodayDateStr()}
                onChange={(d) => {
                  setRescheduleDate(d);
                  setRescheduleTime('');
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Available Start Times
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                {rescheduleSlots
                  .filter((s) => s.available)
                  .map((s) => (
                    <button
                      key={s.startTime}
                      type="button"
                      onClick={() => setRescheduleTime(s.startTime)}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        rescheduleTime === s.startTime
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-blue-400'
                      }`}
                    >
                      {s.startTime}
                    </button>
                  ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleLesson(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!rescheduleTime}
                onClick={() => {
                  onRescheduleLesson(rescheduleLesson, rescheduleDate, rescheduleTime);
                  setRescheduleLesson(null);
                }}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book a Driving Lesson Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Book a Driving Lesson</h2>
            <p className="text-xs text-slate-500">
              Instant confirmation • 10-min instructor notes buffer & 30-min travel radius applied
            </p>
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setBookingMode('single')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                bookingMode === 'single'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Single / Repeat Lesson
            </button>
            <button
              type="button"
              onClick={() => setBookingMode('block10')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                bookingMode === 'block10'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              10-Lesson Block (£{rates.rateBlock10})
            </button>
          </div>
        </div>

        {/* Pick-up & Drop-off Location Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
              Pick-Up Location
            </label>
            <select
              value={pickupId}
              onChange={(e) => setPickupId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:border-blue-500"
            >
              {locationOptions.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
              Drop-Off Location
            </label>
            <select
              value={dropoffId}
              onChange={(e) => setDropoffId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:border-blue-500"
            >
              {locationOptions.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {bookingMode === 'single' ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Lesson Date
                </label>
                <CalendarDateInput
                  value={selectedDate}
                  minDate={getTodayDateStr()}
                  onChange={(d) => {
                    setSelectedDate(d);
                    setSelectedTime('');
                    setCustomReqDate(d);
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Duration & Price
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => {
                    setDurationMinutes(Number(e.target.value));
                    setSelectedTime('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:border-blue-500"
                >
                  <option value={60}>1 Hour — £{rates.rate1hr}</option>
                  <option value={90}>1.5 Hours — £{rates.rate1_5hr}</option>
                  <option value={120}>2 Hours — £{rates.rate2hr}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Repeat Booking
                </label>
                <select
                  value={repeatIntervalWeeks}
                  onChange={(e) => setRepeatIntervalWeeks(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none focus:border-blue-500"
                >
                  <option value={0}>One-off Lesson (No Repeat)</option>
                  <option value={1}>Repeat Every Week</option>
                  <option value={2}>Repeat Every 2 Weeks</option>
                  <option value={3}>Repeat Every 3 Weeks</option>
                  <option value={4}>Repeat Every 4 Weeks</option>
                </select>
              </div>
            </div>

            {repeatIntervalWeeks > 0 && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-blue-900">
                    <Repeat className="w-4 h-4 text-blue-600" />
                    <span>Number of Repeat Lessons</span>
                  </div>
                  <select
                    value={repeatCount}
                    onChange={(e) => setRepeatCount(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-lg border border-blue-300 bg-white text-xs font-bold text-blue-900"
                  >
                    {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n} Lessons Total
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTime && repeatPreview.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {repeatPreview.map((occ) => (
                      <div
                        key={occ.date}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between border ${
                          occ.available
                            ? 'bg-white border-emerald-200 text-emerald-800'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        <span>
                          {formatDisplayDate(occ.date)} • {occ.startTime}
                        </span>
                        <span>{occ.available ? '✓ Available' : '✕ Conflict'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Available Start Times Grid */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Available Start Times on {formatDisplayDate(selectedDate)}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCustomReqDate(selectedDate);
                    setShowCustomRequest((v) => !v);
                  }}
                  className="text-xs font-bold text-blue-600 hover:underline"
                >
                  Can’t see your preferred time? Request a Slot
                </button>
              </div>

              {openSlots.length === 0 ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center space-y-3">
                  <div className="text-sm font-extrabold text-amber-900">
                    No open slots available on {formatDisplayDate(selectedDate)}
                  </div>
                  <p className="text-xs text-amber-800">
                    You can choose another date above, or send a custom slot request to your instructor.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomReqDate(selectedDate);
                      setShowCustomRequest(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                  >
                    Request a Custom Slot
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                  {openSlots.map((slot) => (
                    <button
                      key={slot.startTime}
                      type="button"
                      onClick={() => setSelectedTime(slot.startTime)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition ${
                        selectedTime === slot.startTime
                          ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                          : 'bg-white border-slate-200 text-slate-800 hover:border-blue-500 hover:bg-blue-50/40'
                      }`}
                    >
                      {slot.startTime}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Request a Custom Slot Box */}
            {showCustomRequest && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-indigo-950">
                    Request a Custom Lesson Slot
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowCustomRequest(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Preferred Date
                    </label>
                    <CalendarDateInput
                      value={customReqDate}
                      minDate={getTodayDateStr()}
                      onChange={setCustomReqDate}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Preferred Time
                    </label>
                    <input
                      type="time"
                      value={customReqTime}
                      onChange={(e) => setCustomReqTime(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={customReqNote}
                      onChange={(e) => setCustomReqNote(e.target.value)}
                      placeholder="e.g. Finish college at 15:30"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRequestCustomSlot({
                      date: customReqDate,
                      startTime: customReqTime,
                      durationMinutes,
                      pickupAddress: pickupOption.address,
                      pickupArea: pickupOption.area,
                      dropoffAddress: dropoffOption.address,
                      dropoffArea: dropoffOption.area,
                      note: customReqNote,
                    });
                    setShowCustomRequest(false);
                    setCustomReqNote('');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  Send Slot Request to Instructor
                </button>
              </div>
            )}

            {/* Confirm Single / Repeat Booking Button */}
            <button
              type="button"
              disabled={!selectedTime}
              onClick={() => {
                if (!selectedTime) return;
                if (repeatIntervalWeeks > 0) {
                  const validOccurrences = repeatPreview
                    .filter((o) => o.available)
                    .map((o) => ({
                      pupilId: currentUser.id,
                      pupilName: currentUser.name,
                      date: o.date,
                      startTime: o.startTime,
                      durationMinutes,
                      pickupAddress: pickupOption.address,
                      pickupArea: pickupOption.area,
                      dropoffAddress: dropoffOption.address,
                      dropoffArea: dropoffOption.area,
                    }));
                  onCreateBookingRequest(validOccurrences);
                } else {
                  onCreateBookingRequest({
                    pupilId: currentUser.id,
                    pupilName: currentUser.name,
                    date: selectedDate,
                    startTime: selectedTime,
                    durationMinutes,
                    pickupAddress: pickupOption.address,
                    pickupArea: pickupOption.area,
                    dropoffAddress: dropoffOption.address,
                    dropoffArea: dropoffOption.area,
                  });
                }
                setSelectedTime('');
              }}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm shadow-lg shadow-blue-600/20 transition"
            >
              {!selectedTime
                ? 'Select an Available Start Time Above'
                : repeatIntervalWeeks > 0
                ? `Confirm ${repeatPreview.filter((o) => o.available).length} Available Repeat Lessons`
                : `Confirm Booking — ${formatDisplayDate(selectedDate)} at ${selectedTime}`}
            </button>
          </div>
        ) : (
          /* 10-Lesson Block Booking Builder */
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Start Date
                </label>
                <CalendarDateInput
                  value={blockStartDate}
                  minDate={getTodayDateStr()}
                  onChange={setBlockStartDate}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Default Lesson Time
                </label>
                <input
                  type="time"
                  step="1800"
                  value={blockDefaultTime}
                  onChange={(e) => setBlockDefaultTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Preferred Days of Week
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { d: 1, l: 'Mon' },
                    { d: 2, l: 'Tue' },
                    { d: 3, l: 'Wed' },
                    { d: 4, l: 'Thu' },
                    { d: 5, l: 'Fri' },
                    { d: 6, l: 'Sat' },
                    { d: 0, l: 'Sun' },
                  ].map((item) => {
                    const active = blockDaysOfWeek.includes(item.d);
                    return (
                      <button
                        key={item.d}
                        type="button"
                        onClick={() =>
                          setBlockDaysOfWeek((prev) =>
                            prev.includes(item.d)
                              ? prev.filter((x) => x !== item.d)
                              : [...prev, item.d]
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.l}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {evaluatedBlockRows.map((row, idx) => (
                <div
                  key={row.index}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    row.available
                      ? 'bg-white border-slate-200'
                      : 'bg-red-50/70 border-red-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 font-extrabold text-xs flex items-center justify-center">
                      #{row.index}
                    </span>
                    <CalendarDateInput
                      value={row.date}
                      minDate={getTodayDateStr()}
                      onChange={(newD) =>
                        setBlockRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, date: newD } : r))
                        )
                      }
                    />
                    <input
                      type="time"
                      step="1800"
                      value={row.startTime}
                      onChange={(e) =>
                        setBlockRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, startTime: e.target.value } : r
                          )
                        )
                      }
                      className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                    />
                  </div>
                  <div className="text-xs font-bold">
                    {row.available ? (
                      <span className="text-emerald-600">✓ Slot Available</span>
                    ) : (
                      <span className="text-red-600">✕ {row.conflictReason}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={evaluatedBlockRows.some((r) => !r.available)}
              onClick={() => {
                const payload = evaluatedBlockRows.map((r) => ({
                  pupilId: currentUser.id,
                  pupilName: currentUser.name,
                  date: r.date,
                  startTime: r.startTime,
                  durationMinutes: 60,
                  pickupAddress: pickupOption.address,
                  pickupArea: pickupOption.area,
                  dropoffAddress: dropoffOption.address,
                  dropoffArea: dropoffOption.area,
                  isBlock10: true,
                }));
                onCreateBookingRequest(payload);
              }}
              className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm shadow-lg transition"
            >
              {evaluatedBlockRows.some((r) => !r.available)
                ? 'Adjust Conflicting Dates/Times Above to Book 10-Lesson Block'
                : `Confirm 10-Lesson Block (£${rates.rateBlock10})`}
            </button>
          </div>
        )}
      </div>

      {/* Upcoming Booked Lessons Quick List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-extrabold text-slate-900">
          Your Upcoming Lessons ({myUpcomingLessons.length})
        </h3>
        {myUpcomingLessons.length === 0 ? (
          <p className="text-sm text-slate-400">You have no upcoming lessons booked yet.</p>
        ) : (
          <div className="space-y-2.5">
            {myUpcomingLessons.map((lesson) => (
              <div
                key={lesson.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900 text-sm">
                      {formatDisplayDate(lesson.date)} at {lesson.startTime} ({lesson.durationMinutes} mins)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        lesson.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {lesson.status === 'pending' ? 'Pending Approval' : 'Confirmed'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Pick-up: {lesson.pickupAddress} • Drop-off: {lesson.dropoffAddress}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRescheduleLesson(lesson);
                      setRescheduleDate(lesson.date);
                      setRescheduleTime('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-bold"
                  >
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelPromptLesson(lesson)}
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 10. PUPIL DIARY & LESSON COSTS VIEW
// ============================================================================
function PupilLessonDiaryAndCostsView({
  currentUser,
  accounts,
  lessons,
  unavailability,
  rotaEvents,
  settings,
  onRescheduleLesson,
  onCancelLesson,
}) {
  const [segment, setSegment] = useState('booked'); // 'booked' | 'previous' | 'cancelled'
  const [cancelPromptLesson, setCancelPromptLesson] = useState(null);
  const [rescheduleLesson, setRescheduleLesson] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTodayDateStr());
  const [rescheduleTime, setRescheduleTime] = useState('');

  const rates = getPupilEffectiveRates(currentUser, settings);

  const myLessons = useMemo(
    () => lessons.filter((l) => l.pupilId === currentUser.id),
    [lessons, currentUser.id]
  );

  const bookedLessons = useMemo(
    () =>
      myLessons
        .filter((l) => !l.delivered && (l.status === 'confirmed' || l.status === 'pending'))
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [myLessons]
  );

  const previousLessons = useMemo(
    () =>
      myLessons
        .filter((l) => l.delivered)
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)),
    [myLessons]
  );

  const cancelledLessons = useMemo(
    () =>
      myLessons
        .filter((l) => l.status === 'cancelled' || l.status === 'declined')
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)),
    [myLessons]
  );

  const completedCost = useMemo(
    () => previousLessons.reduce((sum, l) => sum + calculateLessonPrice(l, rates), 0),
    [previousLessons, rates]
  );

  const upcomingCost = useMemo(
    () => bookedLessons.reduce((sum, l) => sum + calculateLessonPrice(l, rates), 0),
    [bookedLessons, rates]
  );

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleLesson) return [];
    return computeSlotAvailability({
      date: rescheduleDate,
      durationMinutes: Number(rescheduleLesson.durationMinutes) || 60,
      pickupArea: rescheduleLesson.pickupArea || 'PO19',
      dropoffArea: rescheduleLesson.dropoffArea || rescheduleLesson.pickupArea || 'PO19',
      lessons,
      accounts,
      unavailability,
      rotaEvents,
      settings,
      ignoreLessonId: rescheduleLesson.id,
    });
  }, [rescheduleLesson, rescheduleDate, lessons, accounts, unavailability, rotaEvents, settings]);

  return (
    <div className="space-y-6">
      {/* Hours & Costs Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Hours Completed
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            {currentUser.hoursDelivered || 0} hrs
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Hours Booked
          </div>
          <div className="text-2xl font-extrabold text-blue-600 mt-1">
            {currentUser.hoursBooked || 0} hrs
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Completed Cost
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            £{completedCost.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Upcoming Booked Cost
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 mt-1">
            £{upcomingCost.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Cancel vs Reschedule Pop-Up */}
      {cancelPromptLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Cancel or Reschedule Lesson?
            </h3>
            <p className="text-sm text-slate-600">
              Would you like to <strong>reschedule</strong> your lesson on{' '}
              <strong>{formatDisplayDate(cancelPromptLesson.date)}</strong> at{' '}
              <strong>{cancelPromptLesson.startTime}</strong> or cancel it permanently?
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = cancelPromptLesson;
                  setCancelPromptLesson(null);
                  setRescheduleLesson(target);
                  setRescheduleDate(target.date);
                  setRescheduleTime('');
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                Reschedule Lesson
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = cancelPromptLesson;
                  setCancelPromptLesson(null);
                  onCancelLesson(target);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Cancel Permanently
              </button>
              <button
                type="button"
                onClick={() => setCancelPromptLesson(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold"
              >
                Keep
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Reschedule Lesson</h3>
              <button
                type="button"
                onClick={() => setRescheduleLesson(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <CalendarDateInput
              value={rescheduleDate}
              minDate={getTodayDateStr()}
              onChange={(d) => {
                setRescheduleDate(d);
                setRescheduleTime('');
              }}
            />
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
              {rescheduleSlots
                .filter((s) => s.available)
                .map((s) => (
                  <button
                    key={s.startTime}
                    type="button"
                    onClick={() => setRescheduleTime(s.startTime)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      rescheduleTime === s.startTime
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {s.startTime}
                  </button>
                ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleLesson(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!rescheduleTime}
                onClick={() => {
                  onRescheduleLesson(rescheduleLesson, rescheduleDate, rescheduleTime);
                  setRescheduleLesson(null);
                }}
                className="px-5 py-2 rounded-xl bg-blue-600 disabled:bg-slate-300 text-white text-xs font-bold"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Segmented Toggle Buttons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => setSegment('booked')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition ${
              segment === 'booked'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Lessons Booked ({bookedLessons.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('previous')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition ${
              segment === 'previous'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Previous Lessons ({previousLessons.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSegment('cancelled')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition ${
              segment === 'cancelled'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <XCircle className="w-4 h-4" />
            <span>Cancelled Lessons ({cancelledLessons.length})</span>
          </button>
        </div>

        {segment === 'booked' && (
          <div className="space-y-3">
            {bookedLessons.length === 0 ? (
              <p className="text-center py-8 text-sm text-slate-400">
                No upcoming lessons booked.
              </p>
            ) : (
              bookedLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-extrabold text-slate-900 text-sm">
                      {formatDisplayDate(lesson.date)} • {lesson.startTime} ({lesson.durationMinutes} mins) — £
                      {calculateLessonPrice(lesson, rates).toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Pick-up: {lesson.pickupAddress} • Drop-off: {lesson.dropoffAddress}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleLesson(lesson);
                        setRescheduleDate(lesson.date);
                        setRescheduleTime('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 text-xs font-bold"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelPromptLesson(lesson)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {segment === 'previous' && (
          <div className="space-y-3">
            {previousLessons.length === 0 ? (
              <p className="text-center py-8 text-sm text-slate-400">
                No completed lessons yet.
              </p>
            ) : (
              previousLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold text-slate-900 text-sm">
                      {formatDisplayDate(lesson.date)} • {lesson.startTime} ({lesson.durationMinutes} mins) — £
                      {calculateLessonPrice(lesson, rates).toFixed(2)}
                    </div>
                    <span className="text-xs font-extrabold text-emerald-700">
                      ✓ Delivered
                    </span>
                  </div>
                  <div className="bg-white rounded-xl border border-emerald-200/80 p-3 text-xs text-slate-700">
                    <strong className="text-slate-900">Instructor Notes:</strong>{' '}
                    {lesson.instructorNote
                      ? lesson.instructorNote
                      : 'No notes added for this session.'}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {segment === 'cancelled' && (
          <div className="space-y-3">
            {cancelledLessons.length === 0 ? (
              <p className="text-center py-8 text-sm text-slate-400">
                No cancelled lessons.
              </p>
            ) : (
              cancelledLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="rounded-xl border border-red-200 bg-red-50/40 p-4 flex items-center justify-between"
                >
                  <div>
                    <div className="font-extrabold text-slate-900 text-sm">
                      {formatDisplayDate(lesson.date)} • {lesson.startTime} ({lesson.durationMinutes} mins)
                    </div>
                    <div className="text-xs text-slate-500">
                      Pick-up: {lesson.pickupAddress}
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-red-600">Cancelled</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 11. INSTRUCTOR DIARY VIEW (MONTH / WEEK / DAY + ROTA & UNAVAILABILITY)
// ============================================================================
function GoogleStyleDiaryView({
  isInstructor,
  currentUser,
  accounts = [],
  lessons,
  unavailability,
  rotaEvents,
}) {
  const [viewMode, setViewMode] = useState('month');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const activePupilIds = useMemo(
    () => new Set(accounts.filter((a) => a.role === 'pupil').map((a) => a.id)),
    [accounts]
  );

  const visibleLessons = useMemo(() => {
    const active = lessons.filter(
      (l) =>
        l.status !== 'cancelled' &&
        l.status !== 'declined' &&
        (activePupilIds.size === 0 || activePupilIds.has(l.pupilId))
    );
    if (isInstructor) return active;
    return active.filter((l) => l.pupilId === currentUser.id);
  }, [lessons, isInstructor, currentUser.id, activePupilIds]);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < firstWeekday; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(`${year}-${pad2(month + 1)}-${pad2(d)}`);
  }

  const dayLessons = visibleLessons
    .filter((l) => normalizeDateStr(l.date) === selectedDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const dayRota = rotaEvents.filter((r) => normalizeDateStr(r.date) === selectedDate);
  const dayUnav = unavailability.filter((u) => normalizeDateStr(u.date) === selectedDate);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month - 1, 1))}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-lg font-extrabold text-slate-900 min-w-[160px] text-center">
              {cursorDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </h2>
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month + 1, 1))}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            {['month', 'day'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize ${
                  viewMode === m ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                {m} View
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'month' && (
          <div>
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-400 mb-2">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((dateStr, idx) => {
                if (!dateStr) return <div key={`blank_${idx}`} className="h-20" />;
                const countLessons = visibleLessons.filter(
                  (l) => normalizeDateStr(l.date) === dateStr
                ).length;
                const countRota = rotaEvents.filter(
                  (r) => normalizeDateStr(r.date) === dateStr
                ).length;
                const isSelected = selectedDate === dateStr;
                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(dateStr)}
                    className={`h-20 rounded-xl border p-2 text-left flex flex-col justify-between transition ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <span className="text-xs font-extrabold text-slate-800">
                      {Number(dateStr.split('-')[2])}
                    </span>
                    <div className="space-y-1">
                      {countLessons > 0 && (
                        <div className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold truncate">
                          {countLessons} Lesson{countLessons > 1 ? 's' : ''}
                        </div>
                      )}
                      {countRota > 0 && (
                        <div className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold truncate">
                          {countRota} Shift{countRota > 1 ? 's' : ''}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Selected Day Schedule Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-extrabold text-slate-900">
          Schedule for {formatDisplayDate(selectedDate)}
        </h3>

        {dayRota.map((r) => (
          <div
            key={r.id}
            className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-900 flex items-center justify-between"
          >
            <span>
              Work Rota: {r.title} ({r.allDay ? 'All Day' : `${minutesToTime(r.startMinutes)} – ${minutesToTime(r.endMinutes)}`})
            </span>
            <span>+1hr Pre/Post Buffer Active</span>
          </div>
        ))}

        {dayUnav.map((u) => (
          <div
            key={u.id}
            className="rounded-xl border border-slate-300 bg-slate-100 p-3.5 text-xs font-bold text-slate-700"
          >
            Unavailable: {u.reason} ({u.allDay ? 'All Day' : `${u.startTime} – ${u.endTime}`})
          </div>
        ))}

        {dayLessons.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">No driving lessons scheduled on this date.</p>
        ) : (
          <div className="space-y-2.5">
            {dayLessons.map((l) => (
              <div
                key={l.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                  l.delivered
                    ? 'bg-emerald-50/60 border-emerald-200'
                    : 'bg-blue-50/40 border-blue-200'
                }`}
              >
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">
                    {l.startTime} ({l.durationMinutes} mins) — {l.pupilName}
                  </div>
                  <div className="text-xs text-slate-600">
                    Pick-up: {l.pickupAddress} • Drop-off: {l.dropoffAddress}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold self-start sm:self-center ${
                    l.delivered
                      ? 'bg-emerald-600 text-white'
                      : l.status === 'pending'
                      ? 'bg-amber-500 text-white'
                      : 'bg-blue-600 text-white'
                  }`}
                >
                  {l.delivered ? 'COMPLETED' : l.status.toUpperCase()}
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
// 12. INSTRUCTOR PUPILS DIRECTORY (HOURS, LESSONS, DVLA LICENCE, CUSTOM RATES)
// ============================================================================
function InstructorPupilsDirectoryView({
  accounts,
  lessons,
  settings,
  onUpdateAccount,
  onDeleteAccount,
  showToast,
}) {
  const pupils = useMemo(
    () => accounts.filter((a) => a.role === 'pupil'),
    [accounts]
  );

  const [selectedPupilId, setSelectedPupilId] = useState(pupils[0]?.id || '');
  const [subTab, setSubTab] = useState('lessons'); // 'lessons' | 'licence' | 'rates'
  const [lessonFilter, setLessonFilter] = useState('future'); // 'future' | 'past'
  const [confirmDeletePupil, setConfirmDeletePupil] = useState(null);

  useEffect(() => {
    if (!pupils.some((p) => p.id === selectedPupilId)) {
      setSelectedPupilId(pupils[0]?.id || '');
    }
  }, [pupils, selectedPupilId]);

  const activePupil = pupils.find((p) => p.id === selectedPupilId) || null;

  // Editable licence & custom rate drafts
  const [licenceDraft, setLicenceDraft] = useState({});
  const [ratesDraft, setRatesDraft] = useState({});

  useEffect(() => {
    if (activePupil) {
      setLicenceDraft({
        licenceNumber: activePupil.licenceNumber || '',
        licenceExpiry: activePupil.licenceExpiry || '',
        dvlaCheckCode: activePupil.dvlaCheckCode || '',
        glassesRequired: Boolean(activePupil.glassesRequired),
        licenceVerified: Boolean(activePupil.licenceVerified),
      });
      setRatesDraft({
        rate1hr: activePupil.customRates?.rate1hr ?? '',
        rate1_5hr: activePupil.customRates?.rate1_5hr ?? '',
        rate2hr: activePupil.customRates?.rate2hr ?? '',
        rateBlock10: activePupil.customRates?.rateBlock10 ?? '',
      });
    }
  }, [activePupil]);

  if (pupils.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
        No pupils registered yet. Once pupils sign up, their profiles, hours, and licence checks appear here.
      </div>
    );
  }

  const pupilLessons = lessons.filter((l) => l.pupilId === activePupil?.id);
  const futureLessons = pupilLessons
    .filter((l) => !l.delivered && (l.status === 'confirmed' || l.status === 'pending'))
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  const pastLessons = pupilLessons
    .filter((l) => l.delivered || l.status === 'cancelled' || l.status === 'declined')
    .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Delete Pupil Confirmation Modal */}
      {confirmDeletePupil && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Delete {confirmDeletePupil.name}?
            </h3>
            <p className="text-sm text-slate-600">
              This will permanently delete <strong>{confirmDeletePupil.name}</strong>’s account and remove all of their lessons (booked, completed, and cancelled), freeing up all slots in your diary.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeletePupil(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDeletePupil;
                  setConfirmDeletePupil(null);
                  onDeleteAccount(target.id);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Yes, Delete Pupil & Free Slots
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pupil Selector List */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2 h-fit">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
          Registered Pupils ({pupils.length})
        </div>
        {pupils.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedPupilId(p.id)}
            className={`w-full text-left p-3.5 rounded-xl border transition ${
              p.id === activePupil?.id
                ? 'bg-blue-50 border-blue-600 text-blue-950'
                : 'bg-white border-slate-200 hover:border-blue-300 text-slate-800'
            }`}
          >
            <div className="font-extrabold text-sm">{p.name}</div>
            <div className="text-xs text-slate-500">
              {p.postcodeArea} • {p.phone || p.email}
            </div>
          </button>
        ))}
      </div>

      {/* Selected Pupil Details */}
      {activePupil && (
        <div className="lg:col-span-8 space-y-5">
          {/* Header & Hours Strip */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">{activePupil.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activePupil.address} ({activePupil.postcodeArea}) • {activePupil.email} •{' '}
                  {activePupil.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeletePupil(activePupil)}
                className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Pupil
              </button>
            </div>

            {/* Hours Delivered, Cancelled, Booked Strip */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="text-center">
                <div className="text-lg font-extrabold text-emerald-600">
                  {activePupil.hoursDelivered || 0} hrs
                </div>
                <div className="text-xs font-bold text-slate-500">Delivered</div>
              </div>
              <div className="text-center border-x border-slate-200">
                <div className="text-lg font-extrabold text-red-600">
                  {activePupil.hoursCancelled || 0} hrs
                </div>
                <div className="text-xs font-bold text-slate-500">Cancelled</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-extrabold text-blue-600">
                  {activePupil.hoursBooked || 0} hrs
                </div>
                <div className="text-xs font-bold text-slate-500">Booked</div>
              </div>
            </div>

            {/* Sub-navigation */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              {[
                { id: 'lessons', label: 'Lessons & Hours' },
                { id: 'licence', label: 'Driving Licence & DVLA' },
                { id: 'rates', label: 'Lesson Rates' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    subTab === t.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {subTab === 'lessons' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setLessonFilter('future')}
                    className={`py-2 rounded-lg text-xs font-extrabold ${
                      lessonFilter === 'future'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Future Lessons ({futureLessons.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLessonFilter('past')}
                    className={`py-2 rounded-lg text-xs font-extrabold ${
                      lessonFilter === 'past'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Past Lessons ({pastLessons.length})
                  </button>
                </div>

                {lessonFilter === 'future' ? (
                  futureLessons.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">
                      No future lessons booked for {activePupil.name}.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {futureLessons.map((l) => (
                        <div
                          key={l.id}
                          className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-extrabold text-slate-900">
                              {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                            </div>
                            <div className="text-slate-500">
                              {l.pickupAddress} → {l.dropoffAddress}
                            </div>
                          </div>
                          <span className="font-bold text-blue-600 uppercase">{l.status}</span>
                        </div>
                      ))}
                    </div>
                  )
                ) : pastLessons.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-6">
                    No previous lessons recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pastLessons.map((l) => (
                      <div
                        key={l.id}
                        className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-extrabold text-slate-900">
                            {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                          </div>
                          {l.instructorNote && (
                            <div className="text-slate-500 mt-0.5">Note: {l.instructorNote}</div>
                          )}
                        </div>
                        {l.delivered ? (
                          <span className="font-extrabold text-emerald-600">Delivered</span>
                        ) : (
                          <span className="font-extrabold text-red-600">Cancelled</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {subTab === 'licence' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Physical Licence Sighting Status
                  </span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                      licenceDraft.licenceVerified
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {licenceDraft.licenceVerified
                      ? '✓ Physically Verified'
                      : 'Awaiting Physical Sighting at 1st Lesson'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      16-Character Driver Number
                    </label>
                    <input
                      type="text"
                      maxLength={18}
                      value={licenceDraft.licenceNumber || ''}
                      onChange={(e) =>
                        setLicenceDraft((p) => ({
                          ...p,
                          licenceNumber: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="e.g. SMITH901015S99AB"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Photocard Expiry Date
                    </label>
                    <CalendarDateInput
                      value={licenceDraft.licenceExpiry || ''}
                      onChange={(d) => setLicenceDraft((p) => ({ ...p, licenceExpiry: d }))}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    DVLA Check Code
                  </label>
                  <input
                    type="text"
                    value={licenceDraft.dvlaCheckCode || ''}
                    onChange={(e) =>
                      setLicenceDraft((p) => ({ ...p, dvlaCheckCode: e.target.value }))
                    }
                    placeholder="8-character DVLA share code"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-4 pt-1">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(licenceDraft.glassesRequired)}
                      onChange={(e) =>
                        setLicenceDraft((p) => ({ ...p, glassesRequired: e.target.checked }))
                      }
                      className="w-4 h-4 rounded text-blue-600"
                    />
                    <span>Glasses / Corrective Lenses Required</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-emerald-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(licenceDraft.licenceVerified)}
                      onChange={(e) =>
                        setLicenceDraft((p) => ({ ...p, licenceVerified: e.target.checked }))
                      }
                      className="w-4 h-4 rounded text-emerald-600"
                    />
                    <span>Licence Sighted & Physically Verified</span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateAccount(activePupil.id, licenceDraft);
                    showToast('Pupil driving licence details saved!');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Save Licence Verification
                </button>
              </div>
            )}

            {subTab === 'rates' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-500">
                  Leave any field blank to use your default school rates (£{settings.rate1hr} / £
                  {settings.rate1_5hr} / £{settings.rate2hr} / £{settings.rateBlock10}).
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">1 Hour (£)</label>
                    <input
                      type="number"
                      value={ratesDraft.rate1hr}
                      onChange={(e) =>
                        setRatesDraft((p) => ({ ...p, rate1hr: e.target.value }))
                      }
                      placeholder={String(settings.rate1hr)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">1.5 Hours (£)</label>
                    <input
                      type="number"
                      value={ratesDraft.rate1_5hr}
                      onChange={(e) =>
                        setRatesDraft((p) => ({ ...p, rate1_5hr: e.target.value }))
                      }
                      placeholder={String(settings.rate1_5hr)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">2 Hours (£)</label>
                    <input
                      type="number"
                      value={ratesDraft.rate2hr}
                      onChange={(e) =>
                        setRatesDraft((p) => ({ ...p, rate2hr: e.target.value }))
                      }
                      placeholder={String(settings.rate2hr)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      10-Lesson Block (£)
                    </label>
                    <input
                      type="number"
                      value={ratesDraft.rateBlock10}
                      onChange={(e) =>
                        setRatesDraft((p) => ({ ...p, rateBlock10: e.target.value }))
                      }
                      placeholder={String(settings.rateBlock10)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateAccount(activePupil.id, { customRates: ratesDraft });
                      showToast(`Custom rates saved for ${activePupil.name}.`);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    Save Pupil Rates
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setRatesDraft({ rate1hr: '', rate1_5hr: '', rate2hr: '', rateBlock10: '' });
                      await onUpdateAccount(activePupil.id, { customRates: {} });
                      showToast('Reset to default school rates.');
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold"
                  >
                    Reset to School Defaults
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 13. DVSA SYLLABUS PROGRESS, THEORY TEST & PRACTICAL DRIVING TEST VIEW
// ============================================================================
function SyllabusFlowchartView({
  isInstructor,
  currentUser,
  accounts,
  onUpdateAccount,
  onSaveTestsAndAutoBook,
  showToast,
}) {
  const pupils = useMemo(() => accounts.filter((a) => a.role === 'pupil'), [accounts]);
  const [selectedPupilId, setSelectedPupilId] = useState(
    isInstructor ? pupils[0]?.id || '' : currentUser.id
  );

  useEffect(() => {
    if (!isInstructor) {
      setSelectedPupilId(currentUser.id);
    } else if (!pupils.some((p) => p.id === selectedPupilId)) {
      setSelectedPupilId(pupils[0]?.id || '');
    }
  }, [isInstructor, currentUser.id, pupils, selectedPupilId]);

  const targetPupil = isInstructor
    ? pupils.find((p) => p.id === selectedPupilId) || null
    : currentUser;

  const [theoryDate, setTheoryDate] = useState('');
  const [theoryPassed, setTheoryPassed] = useState(false);
  const [practicalDate, setPracticalDate] = useState('');
  const [practicalTime, setPracticalTime] = useState('10:00');
  const [practicalCentre, setPracticalCentre] = useState(TEST_CENTRES[0].name);
  const [practicalPassed, setPracticalPassed] = useState(false);

  useEffect(() => {
    if (targetPupil) {
      setTheoryDate(targetPupil.theoryTestDate || '');
      setTheoryPassed(Boolean(targetPupil.theoryTestPassed));
      setPracticalDate(targetPupil.practicalTestDate || '');
      setPracticalTime(targetPupil.practicalTestTime || '10:00');
      setPracticalCentre(targetPupil.practicalTestCentre || TEST_CENTRES[0].name);
      setPracticalPassed(Boolean(targetPupil.practicalTestPassed));
    }
  }, [targetPupil]);

  if (!targetPupil) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
        No pupils registered yet to track syllabus progress.
      </div>
    );
  }

  const progressMap = targetPupil.progress || {};
  const allTopics = DVSA_SYLLABUS.flatMap((c) => c.topics);
  const totalPoints = allTopics.reduce((sum, t) => sum + (Number(progressMap[t.id]) || 0), 0);
  const maxPoints = allTopics.length * 4;
  const readinessPct = Math.round((totalPoints / maxPoints) * 100);

  const isTheoryLocked = !isInstructor && Boolean(targetPupil.theoryTestPassed);

  return (
    <div className="space-y-6">
      {isInstructor && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Viewing DVSA Progress For:
          </span>
          <select
            value={selectedPupilId}
            onChange={(e) => setSelectedPupilId(e.target.value)}
            className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold bg-white"
          >
            {pupils.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Theory Test & Practical Driving Test Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Theory & Practical Driving Test Tracker
            </h2>
            <p className="text-xs text-slate-500">
              Pass your Theory Test to unlock Practical Driving Test booking & automatic diary check
            </p>
          </div>
          <div className="px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-extrabold">
            Test Readiness: {readinessPct}%
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Theory Test Box */}
          <div className="rounded-2xl border border-slate-200 p-4 bg-slate-50/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">1. DVSA Theory Test</span>
              {isTheoryLocked && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <Lock className="w-3.5 h-3.5" /> Locked (Passed)
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Theory Test Date
              </label>
              <CalendarDateInput
                value={theoryDate}
                disabled={isTheoryLocked}
                onChange={setTheoryDate}
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={theoryPassed}
                disabled={isTheoryLocked}
                onChange={(e) => setTheoryPassed(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600"
              />
              <span>Theory Test Passed on this date</span>
            </label>
          </div>

          {/* Practical Driving Test Box */}
          <div
            className={`rounded-2xl border p-4 space-y-3 ${
              theoryPassed
                ? 'border-blue-200 bg-blue-50/40'
                : 'border-slate-200 bg-slate-100/70 opacity-75'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">
                2. Practical Driving Test
              </span>
              {!theoryPassed && (
                <span className="text-[11px] font-bold text-slate-500">
                  Unlocks after Theory Pass
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Driving Test Date
                </label>
                <CalendarDateInput
                  value={practicalDate}
                  minDate={getTodayDateStr()}
                  disabled={!theoryPassed}
                  onChange={setPracticalDate}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Test Time
                </label>
                <input
                  type="time"
                  disabled={!theoryPassed}
                  value={practicalTime}
                  onChange={(e) => setPracticalTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm disabled:bg-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                DVSA Test Centre
              </label>
              <select
                disabled={!theoryPassed}
                value={practicalCentre}
                onChange={(e) => setPracticalCentre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm disabled:bg-slate-100"
              >
                {TEST_CENTRES.map((tc) => (
                  <option key={tc.id} value={tc.name}>
                    {tc.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                disabled={!theoryPassed}
                checked={practicalPassed}
                onChange={(e) => setPracticalPassed(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600"
              />
              <span>Practical Driving Test Passed</span>
            </label>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            if (isInstructor) {
              await onUpdateAccount(targetPupil.id, {
                theoryTestDate: normalizeDateStr(theoryDate),
                theoryTestPassed: theoryPassed,
                practicalTestDate: theoryPassed ? normalizeDateStr(practicalDate) : '',
                practicalTestTime: theoryPassed ? practicalTime : '',
                practicalTestCentre: theoryPassed ? practicalCentre : '',
                practicalTestPassed: theoryPassed ? practicalPassed : false,
              });
              showToast('Pupil test record updated!');
            } else {
              await onSaveTestsAndAutoBook({
                theoryTestDate: theoryDate,
                theoryTestPassed: theoryPassed,
                practicalTestDate: practicalDate,
                practicalTestTime: practicalTime,
                practicalTestCentre: practicalCentre,
                practicalTestPassed: practicalPassed,
              });
            }
          }}
          className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-sm"
        >
          {isInstructor ? 'Save Pupil Test Dates' : 'Save Test Details & Check Diary Availability'}
        </button>
      </div>

      {/* DVSA Syllabus Topics */}
      <div className="space-y-4">
        {DVSA_SYLLABUS.map((section) => (
          <div
            key={section.category}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-extrabold text-slate-900">{section.category}</h3>
            <div className="space-y-2.5">
              {section.topics.map((topic) => {
                const currentLevel = Number(progressMap[topic.id]) || 0;
                const badge = PROGRESS_LEVELS[currentLevel] || PROGRESS_LEVELS[0];
                return (
                  <div
                    key={topic.id}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold text-slate-800">{topic.title}</span>
                    {isInstructor ? (
                      <div className="flex flex-wrap gap-1">
                        {PROGRESS_LEVELS.map((lvl) => (
                          <button
                            key={lvl.value}
                            type="button"
                            onClick={async () => {
                              const nextProgress = {
                                ...progressMap,
                                [topic.id]: lvl.value,
                              };
                              await onUpdateAccount(targetPupil.id, { progress: nextProgress });
                              showToast(`Updated "${topic.title}" to ${lvl.label}`);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                              currentLevel === lvl.value
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                            }`}
                          >
                            {lvl.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-extrabold border self-start sm:self-center ${badge.color}`}
                      >
                        {badge.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 14. IN-APP MESSAGING VIEW (WITH UNREAD COUNTERS & EMAIL ALERTS)
// ============================================================================
function MessagesView({
  currentUser,
  accounts,
  messages,
  onSendMessage,
  onMarkThreadAsRead,
}) {
  const isInstructor = currentUser.role === 'instructor';
  const contacts = useMemo(
    () =>
      accounts.filter((a) =>
        isInstructor ? a.role === 'pupil' : a.role === 'instructor'
      ),
    [accounts, isInstructor]
  );

  const [selectedContactId, setSelectedContactId] = useState(contacts[0]?.id || '');
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!contacts.some((c) => c.id === selectedContactId)) {
      setSelectedContactId(contacts[0]?.id || '');
    }
  }, [contacts, selectedContactId]);

  useEffect(() => {
    if (selectedContactId) {
      onMarkThreadAsRead(selectedContactId);
    }
  }, [selectedContactId, messages]);

  const activeContact = contacts.find((c) => c.id === selectedContactId) || null;

  const threadMessages = useMemo(() => {
    if (!activeContact) return [];
    return messages
      .filter(
        (m) =>
          (m.fromId === currentUser.id && m.toId === activeContact.id) ||
          (m.fromId === activeContact.id && m.toId === currentUser.id)
      )
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  }, [messages, currentUser.id, activeContact]);

  if (contacts.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
        {isInstructor
          ? 'No pupils registered yet to message.'
          : 'No instructor account found yet.'}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
      {/* Contacts Sidebar */}
      <div className="md:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2 h-fit">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 px-2 pb-1">
          Conversations
        </div>
        {contacts.map((c) => {
          const unread = messages.filter(
            (m) => m.fromId === c.id && m.toId === currentUser.id && !m.read
          ).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedContactId(c.id)}
              className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition ${
                c.id === activeContact?.id
                  ? 'bg-blue-50 border-blue-600 text-blue-950'
                  : 'bg-white border-slate-200 hover:border-blue-300'
              }`}
            >
              <div>
                <div className="font-extrabold text-sm">{c.name}</div>
                <div className="text-xs text-slate-500 capitalize">{c.role}</div>
              </div>
              {unread > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-white text-xs font-extrabold">
                  {unread}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Message Thread */}
      <div className="md:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[520px]">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="font-extrabold text-slate-900 text-sm">
              {activeContact?.name}
            </div>
            <div className="text-xs text-slate-400">{activeContact?.email}</div>
          </div>
        </div>

        <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/60">
          {threadMessages.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-12">
              No messages yet. Send a message below!
            </div>
          ) : (
            threadMessages.map((m) => {
              const mine = m.fromId === currentUser.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col max-w-[82%] ${
                    mine ? 'ml-auto items-end' : 'mr-auto items-start'
                  }`}
                >
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                      mine
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">
                    {m.createdAt
                      ? new Date(m.createdAt).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!draft.trim() || !activeContact) return;
            const textToSend = draft;
            setDraft('');
            await onSendMessage({
              fromId: currentUser.id,
              fromName: currentUser.name,
              toId: activeContact.id,
              text: textToSend,
            });
          }}
          className="p-3.5 border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${activeContact?.name || ''}...`}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// 15. SETTINGS VIEW (INSTRUCTOR & PUPIL)
// ============================================================================
function AccountAndCalendarSettingsView({
  isInstructor,
  currentUser,
  accounts,
  settings,
  unavailability,
  rotaEvents,
  onUpdateAccount,
  onDeleteAccount,
  onSendMessage,
  onUpdateSettings,
  onAddUnavailability,
  onRemoveUnavailability,
  onSyncRotaFromText,
  showToast,
}) {
  // Pupil Driving Licence & Saved Locations State
  const [licenceNumber, setLicenceNumber] = useState(currentUser.licenceNumber || '');
  const [licenceExpiry, setLicenceExpiry] = useState(currentUser.licenceExpiry || '');
  const [dvlaCheckCode, setDvlaCheckCode] = useState(currentUser.dvlaCheckCode || '');
  const [glassesRequired, setGlassesRequired] = useState(Boolean(currentUser.glassesRequired));

  const [newLocLabel, setNewLocLabel] = useState('');
  const [newLocAddress, setNewLocAddress] = useState('');
  const [newLocArea, setNewLocArea] = useState('PO19');

  // Instructor Settings Draft
  const [localSettings, setLocalSettings] = useState(settings);
  const [termsDraft, setTermsDraft] = useState(settings.termsAndConditions || DEFAULT_TERMS_TEXT);
  const [rotaUrl, setRotaUrl] = useState(settings.rotaUrl || '');
  const [showAppsScriptHelper, setShowAppsScriptHelper] = useState(false);

  // Manual Diary Unavailability State
  const [unavDate, setUnavDate] = useState(getTodayDateStr());
  const [unavAllDay, setUnavAllDay] = useState(false);
  const [unavStart, setUnavStart] = useState('09:00');
  const [unavEnd, setUnavEnd] = useState('17:00');
  const [unavReason, setUnavReason] = useState('');

  // Confirm account deletion modal
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setLocalSettings(settings);
    setTermsDraft(settings.termsAndConditions || DEFAULT_TERMS_TEXT);
    setRotaUrl(settings.rotaUrl || '');
  }, [settings]);

  const handleAddAlternativeLocation = async (e) => {
    e.preventDefault();
    if (!newLocAddress.trim()) return;
    const nextList = [
      ...(currentUser.savedLocations || []),
      {
        id: `loc_${Date.now()}`,
        label: newLocLabel.trim() || 'Alternative Location',
        address: newLocAddress.trim(),
        postcodeArea: newLocArea,
      },
    ];
    await onUpdateAccount(currentUser.id, { savedLocations: nextList });
    setNewLocLabel('');
    setNewLocAddress('');
    showToast('Alternative pick-up/drop-off location saved!');
  };

  const appsScriptSnippet = `function syncConnecteamToFirebase() {
  var calId = "${localSettings.googleCalendarId || '40fm8ke545of3e7e6583opmnj5sr2qbu@import.calendar.google.com'}";
  var projectId = "${firebaseConfig.projectId}";
  var cal = CalendarApp.getCalendarById(calId);
  if (!cal) { Logger.log("Calendar not found"); return; }
  var now = new Date();
  var future = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  var events = cal.getEvents(now, future);
  events.forEach(function(ev, idx) {
    var start = ev.getStartTime();
    var end = ev.getEndTime();
    var dateStr = Utilities.formatDate(start, Session.getScriptTimeZone(), "yyyy-MM-dd");
    var startMins = start.getHours() * 60 + start.getMinutes();
    var endMins = end.getHours() * 60 + end.getMinutes();
    var docId = "gcal_" + dateStr + "_" + idx;
    var url = "https://firestore.googleapis.com/v1/projects/" + projectId + "/databases/(default)/documents/rotaEvents/" + docId;
    var payload = {
      fields: {
        id: { stringValue: docId },
        title: { stringValue: ev.getTitle() || "Work Shift" },
        date: { stringValue: dateStr },
        startMinutes: { integerValue: String(startMins) },
        endMinutes: { integerValue: String(endMins) },
        allDay: { booleanValue: ev.isAllDayEvent() }
      }
    };
    UrlFetchApp.fetch(url, {
      method: "patch",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
  });
}`;

  return (
    <div className="space-y-6">
      {/* Account Deletion Confirmation Pop-Up */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Confirm Account Deletion
            </h3>
            <p className="text-sm text-slate-600">
              {deleteTarget.role === 'pupil'
                ? `Deleting ${
                    deleteTarget.id === currentUser.id ? 'your' : `${deleteTarget.name}’s`
                  } pupil account will permanently cancel and remove all lessons (booked, completed, and cancelled), freeing up those slots for other pupils.`
                : `Are you sure you want to delete ${
                    deleteTarget.id === currentUser.id ? 'your' : `${deleteTarget.name}’s`
                  } instructor account? If no instructor accounts remain, all pupils will be notified that the driving school has closed.`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = deleteTarget;
                  setDeleteTarget(null);
                  onDeleteAccount(t.id);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PUPIL SETTINGS */}
      {!isInstructor && (
        <>
          {/* Pupil Driving Licence & DVLA Check Code Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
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
                className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                  currentUser.licenceVerified
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {currentUser.licenceVerified
                  ? '✓ Physically Verified by Instructor'
                  : 'Pending 1st Lesson Physical Check'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  16-Character Driver Number
                </label>
                <input
                  type="text"
                  maxLength={18}
                  value={licenceNumber}
                  onChange={(e) => setLicenceNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. SMITH901015S99AB"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Photocard Expiry Date
                </label>
                <CalendarDateInput value={licenceExpiry} onChange={setLicenceExpiry} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  DVLA Check Code{' '}
                  <a
                    href="https://www.gov.uk/view-driving-licence"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 underline ml-1"
                  >
                    (Get code on GOV.UK)
                  </a>
                </label>
                <input
                  type="text"
                  value={dvlaCheckCode}
                  onChange={(e) => setDvlaCheckCode(e.target.value)}
                  placeholder="8-character share code"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-700 pb-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={glassesRequired}
                  onChange={(e) => setGlassesRequired(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600"
                />
                <span>I wear glasses / contact lenses for driving</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={async () => {
                  await onUpdateAccount(currentUser.id, {
                    licenceNumber,
                    licenceExpiry,
                    dvlaCheckCode,
                    glassesRequired,
                  });
                  showToast('Driving licence details saved!');
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800"
              >
                Save Details Only
              </button>

              <button
                type="button"
                onClick={async () => {
                  await onUpdateAccount(currentUser.id, {
                    licenceNumber,
                    licenceExpiry,
                    dvlaCheckCode,
                    glassesRequired,
                  });
                  const instructor = accounts.find((a) => a.role === 'instructor');
                  if (instructor) {
                    await onSendMessage({
                      fromId: currentUser.id,
                      fromName: currentUser.name,
                      toId: instructor.id,
                      text: `🪪 Driving Licence & DVLA Check Code from ${currentUser.name}:\n• Driver Number: ${
                        licenceNumber || 'Not entered'
                      }\n• Expiry Date: ${
                        licenceExpiry ? formatDisplayDate(licenceExpiry) : 'Not entered'
                      }\n• DVLA Check Code: ${
                        dvlaCheckCode || 'Not entered'
                      }\n• Glasses/Lenses: ${glassesRequired ? 'Yes' : 'No'}`,
                    });
                  }
                  showToast('Licence details saved & sent to your instructor!');
                }}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Save & Send Check Code to Instructor
              </button>
            </div>
          </div>

          {/* Saved Alternative Pick-Up / Drop-Off Locations */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Saved Alternative Pick-Up & Drop-Off Locations
              </h2>
              <p className="text-xs text-slate-500">
                Add college, work, or station addresses so you can choose them when booking lessons.
              </p>
            </div>

            <form onSubmit={handleAddAlternativeLocation} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newLocLabel}
                onChange={(e) => setNewLocLabel(e.target.value)}
                placeholder="Label (e.g. College / Work)"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                required
                value={newLocAddress}
                onChange={(e) => setNewLocAddress(e.target.value)}
                placeholder="Street & Postcode"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex gap-2">
                <select
                  value={newLocArea}
                  onChange={(e) => setNewLocArea(e.target.value)}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {POSTCODE_AREAS.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  Add
                </button>
              </div>
            </form>

            {(currentUser.savedLocations || []).length > 0 && (
              <div className="space-y-2">
                {(currentUser.savedLocations || []).map((loc) => (
                  <div
                    key={loc.id}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <span>
                      <strong>{loc.label}:</strong> {loc.address} ({loc.postcodeArea})
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const filtered = (currentUser.savedLocations || []).filter(
                          (x) => x.id !== loc.id
                        );
                        await onUpdateAccount(currentUser.id, { savedLocations: filtered });
                      }}
                      className="text-red-600 font-bold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* INSTRUCTOR SETTINGS */}
      {isInstructor && (
        <>
          {/* 1. Price Per Lesson */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Default Lesson Pricing & Working Hours
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">1 Hour (£)</label>
                <input
                  type="number"
                  value={localSettings.rate1hr}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rate1hr: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">1.5 Hours (£)</label>
                <input
                  type="number"
                  value={localSettings.rate1_5hr}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rate1_5hr: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">2 Hours (£)</label>
                <input
                  type="number"
                  value={localSettings.rate2hr}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rate2hr: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  10-Lesson Block (£)
                </label>
                <input
                  type="number"
                  value={localSettings.rateBlock10}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rateBlock10: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  First Lesson Start Time
                </label>
                <input
                  type="time"
                  value={localSettings.workStart}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, workStart: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Last Lesson Start Time
                </label>
                <input
                  type="time"
                  value={localSettings.workEnd}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, workEnd: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUpdateSettings(localSettings)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Save Rates & Working Hours
            </button>
          </div>

          {/* 2. Work Rota & External Calendar Sync (.ics + Google Apps Script Auto-Sync) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Work Rota & External Calendar Sync (.ics)
              </h2>
              <p className="text-xs text-slate-500">
                Imports your Connecteam / Google shifts and blocks <strong>1 hour before</strong> and{' '}
                <strong>1 hour after</strong> every shift ({rotaEvents.length} shifts currently synced).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={rotaUrl}
                onChange={(e) => setRotaUrl(e.target.value)}
                placeholder="Paste .ics URL or Google Calendar ID"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!rotaUrl.trim()) return;
                  let fetchUrl = rotaUrl.trim();
                  if (!fetchUrl.startsWith('http') && fetchUrl.includes('@')) {
                    fetchUrl = `https://calendar.google.com/calendar/ical/${encodeURIComponent(
                      fetchUrl
                    )}/public/basic.ics`;
                  }
                  try {
                    const res = await fetch(fetchUrl);
                    if (!res.ok) throw new Error('Fetch blocked');
                    const text = await res.text();
                    await onSyncRotaFromText(text, rotaUrl.trim());
                  } catch {
                    showToast(
                      'Browser blocked direct URL fetch (private/CORS). Use Upload .ics File or Hourly Auto-Sync below.',
                      'error'
                    );
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
              >
                Sync Rota URL Now
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-2">
                <Upload className="w-4 h-4" />
                <span>Upload Downloaded .ics File</span>
                <input
                  type="file"
                  accept=".ics,text/calendar"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                      await onSyncRotaFromText(String(ev.target?.result || ''));
                    };
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => setShowAppsScriptHelper((v) => !v)}
                className="px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 text-blue-800 text-xs font-bold"
              >
                {showAppsScriptHelper
                  ? 'Hide Hands-Free Hourly Auto-Sync Setup'
                  : 'Hands-Free Hourly Auto-Sync Setup (Google Calendar)'}
              </button>
            </div>

            {showAppsScriptHelper && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 space-y-3 text-xs text-slate-700">
                <div className="font-extrabold text-blue-950">
                  Automatic Hourly Sync from Your Private Connecteam Google Calendar:
                </div>
                <ol className="list-decimal ml-4 space-y-1">
                  <li>
                    Go to <strong>script.google.com</strong> → click <strong>New project</strong>.
                  </li>
                  <li>
                    Paste the script below, click <strong>Save</strong>, and click <strong>Run</strong> once to authorise Google Calendar access.
                  </li>
                  <li>
                    Click the <strong>Triggers (alarm clock icon)</strong> on the left → <strong>+ Add Trigger</strong> → choose <code>syncConnecteamToFirebase</code> → <strong>Time-driven → Hour timer → Every hour</strong>.
                  </li>
                </ol>
                <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-[11px] overflow-x-auto">
                  {appsScriptSnippet}
                </pre>
              </div>
            )}
          </div>

          {/* 3. Manual Diary Unavailability */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Block Out Holidays / Personal Unavailability
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Date</label>
                <CalendarDateInput value={unavDate} onChange={setUnavDate} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Reason</label>
                <input
                  type="text"
                  value={unavReason}
                  onChange={(e) => setUnavReason(e.target.value)}
                  placeholder="e.g. Holiday / Dentist"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                {!unavAllDay && (
                  <>
                    <input
                      type="time"
                      value={unavStart}
                      onChange={(e) => setUnavStart(e.target.value)}
                      className="px-2.5 py-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                    <input
                      type="time"
                      value={unavEnd}
                      onChange={(e) => setUnavEnd(e.target.value)}
                      className="px-2.5 py-2.5 rounded-xl border border-slate-300 text-xs"
                    />
                  </>
                )}
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={unavAllDay}
                    onChange={(e) => setUnavAllDay(e.target.checked)}
                  />
                  All Day
                </label>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onAddUnavailability({
                    date: unavDate,
                    allDay: unavAllDay,
                    startTime: unavStart,
                    endTime: unavEnd,
                    reason: unavReason || 'Unavailable',
                  });
                  setUnavReason('');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Block Time
              </button>
            </div>

            {unavailability.length > 0 && (
              <div className="space-y-2 pt-2">
                {unavailability.map((u) => (
                  <div
                    key={u.id}
                    className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <span>
                      <strong>{formatDisplayDate(u.date)}:</strong> {u.reason} (
                      {u.allDay ? 'All Day' : `${u.startTime} – ${u.endTime}`})
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveUnavailability(u.id)}
                      className="text-red-600 font-bold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Pupil Terms & Conditions Editor */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Pupil Terms & Conditions
                </h2>
                <p className="text-xs text-slate-500">
                  Shown to new pupils immediately after they register. Edit anytime below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTermsDraft(DEFAULT_TERMS_TEXT)}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Reset to Default Template
              </button>
            </div>

            <textarea
              rows={9}
              value={termsDraft}
              onChange={(e) => setTermsDraft(e.target.value)}
              className="w-full p-4 rounded-2xl border border-slate-300 text-xs leading-relaxed font-mono outline-none focus:border-blue-500"
            />

            <button
              type="button"
              onClick={() => onUpdateSettings({ termsAndConditions: termsDraft })}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Save Terms & Conditions
            </button>
          </div>

          {/* 5. EmailJS Notifications Configuration */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              EmailJS Message Notifications (Optional)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={localSettings.emailjsServiceId || ''}
                onChange={(e) =>
                  setLocalSettings((s) => ({ ...s, emailjsServiceId: e.target.value }))
                }
                placeholder="EmailJS Service ID"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={localSettings.emailjsTemplateId || ''}
                onChange={(e) =>
                  setLocalSettings((s) => ({ ...s, emailjsTemplateId: e.target.value }))
                }
                placeholder="EmailJS Template ID"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={localSettings.emailjsPublicKey || ''}
                onChange={(e) =>
                  setLocalSettings((s) => ({ ...s, emailjsPublicKey: e.target.value }))
                }
                placeholder="EmailJS Public Key"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings(localSettings)}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Save EmailJS Keys
            </button>
          </div>

          {/* 6. Manage Instructor Accounts */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Instructor Accounts Management
            </h2>
            <div className="space-y-2">
              {accounts
                .filter((a) => a.role === 'instructor')
                .map((inst) => (
                  <div
                    key={inst.id}
                    className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-extrabold text-sm text-slate-900">
                        {inst.name} {inst.id === currentUser.id ? '(You)' : ''}
                      </div>
                      <div className="text-xs text-slate-500">{inst.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(inst)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                    >
                      Delete Instructor Account
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </>
      )}

      {/* Self-Service Delete My Account Card (Both Pupil & Instructor) */}
      <div className="bg-red-50/60 rounded-2xl border border-red-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-red-900">Delete My Account</h3>
          <p className="text-xs text-red-700 mt-0.5">
            {isInstructor
              ? 'Permanently delete your instructor account.'
              : 'Permanently delete your pupil account and cancel all of your lessons.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDeleteTarget(currentUser)}
          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold whitespace-nowrap"
        >
          Delete My Account
        </button>
      </div>
    </div>
  );
}