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
  Fingerprint,
  KeyRound,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  getDocs,
} from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE & LOCAL STORAGE CONFIGURATION
// ============================================================================
const getViteEnv = () => {
  try {
    return import.meta.env || {};
  } catch {
    return {};
  }
};

const viteEnv = getViteEnv();

const firebaseConfig = {
  apiKey: viteEnv.VITE_FIREBASE_API_KEY || 'AIzaSyDummyKeyForLearnToPassWithUs',
  authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN || 'learn-2-pass-with-us.firebaseapp.com',
  projectId: viteEnv.VITE_FIREBASE_PROJECT_ID || 'learn-2-pass-with-us',
  storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET || 'learn-2-pass-with-us.appspot.com',
  messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: viteEnv.VITE_FIREBASE_APP_ID || '1:000000000000:web:000000000000',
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
  BIOMETRIC_CRED: 'ltpwu_biometric_cred_v1',
};

const LEGACY_STORAGE_KEYS = {
  ACCOUNTS: 'ltpwu_accounts_v1',
  LESSONS: 'ltpwu_lessons_v1',
  MESSAGES: 'ltpwu_messages_v1',
  UNAVAILABILITY: 'ltpwu_unavailability_v1',
  ROTA_EVENTS: 'ltpwu_rota_events_v1',
  SETTINGS: 'ltpwu_settings_v1',
  SESSION_USER_ID: 'ltpwu_session_user_id_v1',
};

const loadLocal = (key, fallback, legacyKey = '') => {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
    if (legacyKey) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) return JSON.parse(legacyRaw);
    }
    return fallback;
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
  { value: 0, label: 'Not Started', textColor: 'text-slate-500', dotColor: 'bg-slate-300', lineColor: 'bg-slate-300' },
  { value: 1, label: 'Introduced', textColor: 'text-red-600', dotColor: 'bg-red-500', lineColor: 'bg-red-500' },
  { value: 2, label: 'Under Full Instruction', textColor: 'text-orange-600', dotColor: 'bg-orange-500', lineColor: 'bg-orange-500' },
  { value: 3, label: 'Prompted', textColor: 'text-orange-600', dotColor: 'bg-orange-500', lineColor: 'bg-orange-500' },
  { value: 4, label: 'Seldom Prompted', textColor: 'text-orange-600', dotColor: 'bg-orange-500', lineColor: 'bg-orange-500' },
  { value: 5, label: 'Independent', textColor: 'text-emerald-600', dotColor: 'bg-emerald-500', lineColor: 'bg-emerald-500' },
];

const DEFAULT_TERMS_TEXT = `LEARN TO PASS WITH US — PUPIL TERMS & CONDITIONS

1. Driving Licence & Eyesight Requirements
- You must hold a valid UK Provisional (or Full) Driving Licence and bring your physical photocard to your first lesson.
- You must be able to read a standard UK number plate from 20 metres (with glasses or contact lenses if worn).

2. Lesson Bookings, Punctuality & 48-Hour Cancellation Policy
- Lessons may be booked directly via the portal subject to instructor availability and a maximum 30-minute travel radius between consecutive lessons.
- A minimum of 48 hours' notice is required to cancel or reschedule a lesson without charge.
- Any lesson cancelled with less than 48 hours' notice remains chargeable in full.
- Your instructor will wait up to 15 minutes from the scheduled start time before marking the lesson as a late cancellation.

3. Payments & Cash Lesson Policy
- Lessons may be paid online at the time of booking (Card / Apple Pay / Google Pay) or paid in cash at the start of the lesson.
- If a lesson is not paid online at the time of booking, it is assumed the lesson will be paid by cash at the start of the lesson.
- If a cash lesson is cancelled within 48 hours of its scheduled start time, payment for that cancelled lesson will be expected at the start of your next lesson alongside that lesson's fee (effectively paying for 2 lessons).
- Block booking hours remain valid for 6 months from the date of purchase.

4. Practical Driving Test Use of School Car
- Use of the tuition vehicle for a DVSA Practical Driving Test is subject to the instructor confirming you have reached a safe, test-ready standard and prior diary approval.

5. Personal Data & Privacy
- Your contact details, address, and driving licence information are stored securely solely for lesson scheduling, DVSA progress tracking, and legal compliance.`;

const DEFAULT_SCHOOL_SETTINGS = {
  schoolName: 'Learn To Pass With Us',
  instructorName: 'Mark',
  instructorAccessCode: 'LTPWU-ADI',
  workStart: '07:00',
  workEnd: '18:00',
  rate1hr: 38,
  rate1_5hr: 57,
  rate2hr: 76,
  rateBlock10: 360,
  stripePaymentLink1hr: '',
  stripePaymentLink1_5hr: '',
  stripePaymentLink2hr: '',
  stripePaymentLinkBlock10: '',
  rotaUrl: '',
  googleCalendarId: '40fm8ke545of3e7e6583opmnj5sr2qbu@import.calendar.google.com',
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
  emailjsServices: [],
  termsAndConditions: DEFAULT_TERMS_TEXT,
};

// ============================================================================
// 3. DATE, TIME, ICS PARSER, ICS EXPORT & SLOT AVAILABILITY ENGINE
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

const expandDateRangeStrs = (startStr, endStr) => {
  const startNorm = normalizeDateStr(startStr);
  const endNorm = normalizeDateStr(endStr) || startNorm;
  if (!startNorm) return [];
  const finalEnd = endNorm < startNorm ? startNorm : endNorm;
  const dates = [];
  let cursor = startNorm;
  let guard = 0;
  while (cursor <= finalEnd && guard < 366) {
    dates.push(cursor);
    cursor = addDaysToDateStr(cursor, 1);
    guard++;
  }
  return dates;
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

const getHoursUntilLesson = (lesson) => {
  const dateStr = normalizeDateStr(lesson?.date);
  if (!dateStr) return 999;
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = String(lesson?.startTime || '09:00').split(':').map(Number);
  const startDt = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  return (startDt.getTime() - Date.now()) / (1000 * 60 * 60);
};

const downloadLessonIcs = (lesson, action = 'PUBLISH') => {
  const dateStr = normalizeDateStr(lesson?.date);
  const timeStr = lesson?.startTime || lesson?.time || '09:00';
  const durationMins = Number(lesson?.durationMinutes) || (Number(lesson?.duration) || 1) * 60;
  if (!dateStr) return;

  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day, hour || 9, minute || 0));
  const end = new Date(start.getTime() + durationMins * 60 * 1000);

  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const isCancelled =
    action === 'CANCEL' || lesson?.status === 'cancelled' || lesson?.status === 'declined';

  const summary = `Driving Lesson${
    lesson?.pupilName ? ` - ${lesson.pupilName}` : ''
  } (${(durationMins / 60).toFixed(1).replace(/\.0$/, '')}h)`;

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Learn To Pass With Us//Lesson Invite//EN',
    `METHOD:${isCancelled ? 'CANCEL' : 'PUBLISH'}`,
    'BEGIN:VEVENT',
    `UID:lesson-${lesson.id}@learntopasswithus.co.uk`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${summary}`,
    lesson?.pickupAddress ? `LOCATION:${lesson.pickupAddress}` : '',
    lesson?.instructorNote || lesson?.requestNote
      ? `DESCRIPTION:${lesson.instructorNote || lesson.requestNote}`
      : '',
    `STATUS:${isCancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    `SEQUENCE:${Date.now()}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `driving-lesson-${dateStr}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const parseIcsTextToEvents = (icsText) => {
  if (!icsText || typeof icsText !== 'string') return [];
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const events = [];
  let current = null;

  const parseIcsDateTime = (rawVal) => {
    const clean = rawVal.split(':').slice(1).join(':').trim();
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
        const cleanTitle = (current.summary || 'Work Shift (Rota)').trim();
        const isRestDay = /\brest\s*day\b/i.test(cleanTitle);
        if (!isRestDay) {
          const endInfo = current.end || {
            date: current.start.date,
            minutes: current.start.allDay ? 23 * 60 + 59 : current.start.minutes + 60,
            allDay: current.start.allDay,
          };
          events.push({
            id: current.uid || `rota_${events.length}_${current.start.date}_${current.start.minutes}`,
            title: cleanTitle,
            date: current.start.date,
            startMinutes: current.start.allDay ? 0 : current.start.minutes,
            endMinutes: endInfo.allDay ? 23 * 60 + 59 : endInfo.minutes,
            allDay: Boolean(current.start.allDay),
          });
        }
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

  // 2. Manual instructor unavailability blocks (1 hour before & 1 hour after timed appointments)
  unavailability
    .filter((u) => u && normalizeDateStr(u.date) === targetDate)
    .forEach((u) => {
      const startWithBuffer = u.allDay
        ? 0
        : Math.max(0, timeToMinutes(u.startTime || '00:00') - 60);
      const endWithBuffer = u.allDay
        ? 24 * 60
        : Math.min(24 * 60, timeToMinutes(u.endTime || '23:59') + 60);
      blockedIntervals.push({
        type: 'unavailable',
        start: startWithBuffer,
        end: endWithBuffer,
        label: u.allDay
          ? u.reason || 'Instructor Unavailable'
          : `${u.reason || 'Instructor Unavailable'} (+1hr buffer)`,
      });
    });

  // 3. Work rota shifts (1 hour before and 1 hour after each shift, ignoring REST DAY)
  const now = new Date();
  const isToday = targetDate === getTodayDateStr();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  rotaEvents
    .filter(
      (r) =>
        r &&
        normalizeDateStr(r.date) === targetDate &&
        !/\brest\s*day\b/i.test(String(r.title || ''))
    )
    .forEach((r) => {
      const rawStart = Number(r.startMinutes);
      const rawEnd = Number(r.endMinutes);
      const hasValidTimes = !Number.isNaN(rawStart) && !Number.isNaN(rawEnd);
      const isAllDayShift = Boolean(r.allDay) || !hasValidTimes || (rawStart === 0 && rawEnd >= 1430);
      const startWithBuffer = isAllDayShift ? 0 : Math.max(0, rawStart - 60);
      const endWithBuffer = isAllDayShift ? 24 * 60 : Math.min(24 * 60, rawEnd + 60);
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

    if (targetDate < getTodayDateStr() || (isToday && start <= nowMinutes)) {
      available = false;
      conflictReason = 'Time has already passed';
    }

    for (const block of blockedIntervals) {
      if (!available) break;
      if (block.type === 'lesson') {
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

const generateUniquePupilPin = (existingAccounts = []) => {
  const usedPins = new Set(
    existingAccounts.map((a) => String(a.pupilPin || '')).filter(Boolean)
  );
  for (let attempt = 0; attempt < 500; attempt++) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    if (!usedPins.has(candidate)) return candidate;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
};

const bufferToBase64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const base64ToBuffer = (b64) => {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

// ============================================================================
// 4. REUSABLE MINI CALENDAR DATE PICKER & 3-STEP PUPIL ONBOARDING MODAL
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
  const firstDayWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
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

function PupilOnboardingModal({
  termsText,
  pupil,
  onCompleteOnboarding,
}) {
  const [step, setStep] = useState(1); // 1: Licence Details, 2: DVSA Check Code, 3: Terms & Conditions
  const [licenceNumber, setLicenceNumber] = useState(pupil?.licenceNumber || '');
  const [licenceExpiry, setLicenceExpiry] = useState(pupil?.licenceExpiry || '');
  const [glassesRequired, setGlassesRequired] = useState(Boolean(pupil?.glassesRequired));
  const [dvlaCheckCode, setDvlaCheckCode] = useState(pupil?.dvlaCheckCode || '');
  const [termsChecked, setTermsChecked] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white text-slate-900 rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header & Step Progress Indicator */}
        <div className="bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-5 text-white space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-200 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" /> Welcome to Learn To Pass With Us
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
              Step {step} of 3
            </span>
          </div>

          <div>
            <h2 className="text-xl font-extrabold">
              {step === 1 && 'Step 1: Your UK Driving Licence Details'}
              {step === 2 && 'Step 2: Generate Your DVSA Licence Check Code'}
              {step === 3 && 'Step 3: Pupil Terms & Conditions'}
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
              {step === 1 &&
                `Hi ${pupil?.name || 'there'}, enter your provisional licence details so your instructor can verify your entitlement to drive.`}
              {step === 2 &&
                'Generate your 8-character DVSA share code on GOV.UK so your instructor can verify your licence status before your first lesson.'}
              {step === 3 &&
                'Please review and accept our driving school Terms & Conditions to unlock your lesson booking homepage.'}
            </p>
          </div>

          {/* 3-Step Visual Progress Bar */}
          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { num: 1, title: '1. Licence' },
              { num: 2, title: '2. DVSA Code' },
              { num: 3, title: '3. Terms' },
            ].map((s) => (
              <div key={s.num} className="space-y-1">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    step >= s.num ? 'bg-emerald-400' : 'bg-white/25'
                  }`}
                />
                <div
                  className={`text-[11px] font-bold ${
                    step >= s.num ? 'text-white' : 'text-blue-200'
                  }`}
                >
                  {s.title}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Step Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-white space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    16-Character Driver Number
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={licenceNumber}
                    onChange={(e) => setLicenceNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. SMITH901015S99AB"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono uppercase focus:border-blue-500 outline-none"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Found at section 5 on the front of your UK photocard licence.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Photocard Expiry Date (Section 4b)
                  </label>
                  <CalendarDateInput
                    value={licenceExpiry}
                    onChange={setLicenceExpiry}
                    placeholder="Select expiry date"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={glassesRequired}
                  onChange={(e) => setGlassesRequired(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600"
                />
                <span className="text-xs sm:text-sm font-semibold text-slate-800">
                  I wear glasses or contact lenses to read a number plate at 20 metres
                </span>
              </label>

              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 text-xs text-blue-900">
                <strong>Still waiting for your provisional licence card to arrive?</strong> You can skip this step for now and add your licence number later in <strong>Settings</strong>.
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 space-y-3">
                <div className="text-sm font-extrabold text-blue-950">
                  How to get your free DVSA Check Code (takes 60 seconds):
                </div>
                <ol className="list-decimal ml-4 space-y-1 text-xs text-blue-900">
                  <li>Tap the button below to open the official GOV.UK licence service.</li>
                  <li>
                    Enter your <strong>Driving Licence Number</strong>,{' '}
                    <strong>National Insurance Number</strong>, and{' '}
                    <strong>Postcode</strong>.
                  </li>
                  <li>
                    Select <strong>“Get your check code”</strong> and paste the 8-character code below.
                  </li>
                </ol>
                <a
                  href="https://www.gov.uk/view-driving-licence"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-sm transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open GOV.UK View Driving Licence</span>
                </a>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  8-Character DVSA Check Code
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={dvlaCheckCode}
                  onChange={(e) => setDvlaCheckCode(e.target.value)}
                  placeholder="e.g. aB3dE5gH"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-base font-mono tracking-wider focus:border-blue-500 outline-none"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Check codes are case-sensitive and valid for 21 days. Your code will be sent straight to your instructor’s inbox when you complete setup.
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                {termsText || DEFAULT_TERMS_TEXT}
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-slate-200 bg-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={termsChecked}
                  onChange={(e) => setTermsChecked(e.target.checked)}
                  className="mt-0.5 w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs sm:text-sm font-semibold text-slate-800">
                  I have read, understood, and agree to the <strong>Learn To Pass With Us</strong> Pupil Terms & Conditions (including the 48-hour late cancellation & cash payment policy).
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="p-5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
            >
              ← Back
            </button>
          ) : (
            <div />
          )}

          {step === 1 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 text-xs font-bold"
              >
                Skip for Now
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-sm"
              >
                Save & Next: DVSA Code →
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 text-xs font-bold"
              >
                Skip for Now
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-sm"
              >
                Next: Terms & Conditions →
              </button>
            </div>
          )}

          {step === 3 && (
            <button
              type="button"
              disabled={!termsChecked}
              onClick={() =>
                onCompleteOnboarding({
                  licenceNumber: licenceNumber.trim().toUpperCase(),
                  licenceExpiry,
                  glassesRequired,
                  dvlaCheckCode: dvlaCheckCode.trim(),
                })
              }
              className={`px-6 py-3 rounded-xl font-extrabold text-xs sm:text-sm transition flex items-center gap-2 ${
                termsChecked
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" /> Agree & Go to Lesson Booking →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [accounts, setAccounts] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.ACCOUNTS, [], LEGACY_STORAGE_KEYS.ACCOUNTS)
  );
  const [lessons, setLessons] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.LESSONS, [], LEGACY_STORAGE_KEYS.LESSONS)
  );
  const [messages, setMessages] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.MESSAGES, [], LEGACY_STORAGE_KEYS.MESSAGES)
  );
  const [unavailability, setUnavailability] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.UNAVAILABILITY, [], LEGACY_STORAGE_KEYS.UNAVAILABILITY)
  );
  const [rotaEvents, setRotaEvents] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.ROTA_EVENTS, [], LEGACY_STORAGE_KEYS.ROTA_EVENTS)
  );
  const [schoolSettings, setSchoolSettings] = useState(() => ({
    ...DEFAULT_SCHOOL_SETTINGS,
    ...loadLocal(LOCAL_STORAGE_KEYS.SETTINGS, {}, LEGACY_STORAGE_KEYS.SETTINGS),
  }));

  const [sessionUserId, setSessionUserId] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.SESSION_USER_ID, null, LEGACY_STORAGE_KEYS.SESSION_USER_ID)
  );
  const [justSignedUpUserId, setJustSignedUpUserId] = useState(null);

  // Auth screen state
  const [authMode, setAuthMode] = useState('login');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotCodeSent, setForgotCodeSent] = useState('');
  const [forgotCodeEntered, setForgotCodeEntered] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState(1);
  const [regRole, setRegRole] = useState('pupil');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regPostcodeArea, setRegPostcodeArea] = useState('PO19');
  const [regInstructorCode, setRegInstructorCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [savedBiometric, setSavedBiometric] = useState(() =>
    loadLocal(LOCAL_STORAGE_KEYS.BIOMETRIC_CRED, null)
  );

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

  // URL parameter check (?tab=messages or Stripe return ?payment=success / ?payment=cancelled)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get('tab');
    if (requestedTab && ['dashboard', 'diary', 'pupils', 'progress', 'messages', 'settings'].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }

    const paymentStatus = params.get('payment');
    const paidLessonIdsParam = params.get('lessonIds');
    if (paymentStatus === 'success' && paidLessonIdsParam) {
      const ids = paidLessonIdsParam.split(',').filter(Boolean);
      const markPaid = async () => {
        for (const id of ids) {
          if (hasRealFirebaseConfig && dbInstance) {
            await updateDoc(doc(dbInstance, 'lessons', id), {
              paymentMethod: 'online',
              paymentStatus: 'paid_online',
              paidAt: new Date().toISOString(),
            });
          } else {
            setLessons((prev) =>
              prev.map((l) =>
                l.id === id
                  ? {
                      ...l,
                      paymentMethod: 'online',
                      paymentStatus: 'paid_online',
                      paidAt: new Date().toISOString(),
                    }
                  : l
              )
            );
          }
        }
        showToast('Online card payment confirmed! Your lesson is paid and booked.');
        window.history.replaceState({}, '', window.location.pathname);
      };
      markPaid();
    } else if (paymentStatus === 'cancelled') {
      showToast(
        'Online checkout was not completed—your booking has been kept as Pay Cash on Lesson.',
        'error'
      );
      window.history.replaceState({}, '', window.location.pathname);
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
    const validSenderIds = new Set(
      accounts
        .filter((a) => (isInstructor ? a.role === 'pupil' : a.role === 'instructor'))
        .map((a) => a.id)
    );
    return messages.filter(
      (m) => m.toId === currentUser.id && !m.read && validSenderIds.has(m.fromId)
    ).length;
  }, [messages, currentUser, accounts, isInstructor]);

  // Auto-sync saved public .ics URL (or default Connecteam Google Calendar ID) silently
  const autoSyncedUrlRef = useRef('');
  useEffect(() => {
    const feedTarget = (schoolSettings.rotaUrl || schoolSettings.googleCalendarId || '').trim();
    if (!feedTarget) return;
    if (autoSyncedUrlRef.current === feedTarget) return;
    autoSyncedUrlRef.current = feedTarget;

    fetchRotaTextWithFallback(feedTarget)
      .then((text) => handleSyncRotaFromText(text, schoolSettings.rotaUrl || '', true))
      .catch(() => {});
  }, [schoolSettings.rotaUrl, schoolSettings.googleCalendarId]);

  // ============================================================================
  // EMAILJS HELPER (SUPPORTS MULTIPLE SERVICES WITH AUTOMATIC FAILOVER)
  // ============================================================================
  const getConfiguredEmailServices = () => {
    const list = Array.isArray(schoolSettings.emailjsServices)
      ? schoolSettings.emailjsServices.filter(
          (s) => s && s.serviceId && s.templateId && s.publicKey
        )
      : [];
    if (
      schoolSettings.emailjsServiceId &&
      schoolSettings.emailjsTemplateId &&
      schoolSettings.emailjsPublicKey &&
      !list.some((s) => s.serviceId === schoolSettings.emailjsServiceId)
    ) {
      list.unshift({
        id: 'primary_legacy',
        label: 'Primary EmailJS Service',
        serviceId: schoolSettings.emailjsServiceId,
        templateId: schoolSettings.emailjsTemplateId,
        publicKey: schoolSettings.emailjsPublicKey,
      });
    }
    return list;
  };

  const sendEmailNotification = async ({ toEmail, toName, subject, messageText, linkUrl }) => {
    const services = getConfiguredEmailServices();
    if (!toEmail || services.length === 0) return;

    const startIdx = Math.floor(Date.now() / 1000) % services.length;
    const ordered = [
      ...services.slice(startIdx),
      ...services.slice(0, startIdx),
    ];

    for (const svc of ordered) {
      try {
        const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service_id: svc.serviceId,
            template_id: svc.templateId,
            user_id: svc.publicKey,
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
        if (res.ok) return;
      } catch (err) {
        console.warn(`EmailJS service (${svc.label || svc.serviceId}) failed, trying next:`, err);
      }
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
    const validSenderIds = new Set(
      accounts
        .filter((a) => (isInstructor ? a.role === 'pupil' : a.role === 'instructor'))
        .map((a) => a.id)
    );
    const unreadInThread = messages.filter(
      (m) =>
        m.toId === currentUser.id &&
        !m.read &&
        (m.fromId === contactId || !validSenderIds.has(m.fromId))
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
    setAuthNotice('');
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

  const handlePinLogin = (pinDigits) => {
    setAuthError('');
    setAuthNotice('');
    const cleanPin = String(pinDigits || '').trim();
    if (cleanPin.length !== 4) {
      setAuthError('Please enter your 4-digit pupil PIN.');
      return;
    }
    const found = accounts.find(
      (a) => a.role === 'pupil' && String(a.pupilPin || '') === cleanPin
    );
    if (!found) {
      setAuthError('No pupil account matches that 4-digit PIN.');
      setPinInput('');
      return;
    }
    setPinInput('');
    setSessionUserId(found.id);
    setJustSignedUpUserId(null);
    const params = new URLSearchParams(window.location.search);
    setActiveTab(params.get('tab') || 'dashboard');
  };

  const handleStartForgotPassword = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    const target = accounts.find(
      (a) => a.email?.trim().toLowerCase() === forgotEmail.trim().toLowerCase()
    );
    if (!target) {
      setAuthError('No account found with that email address.');
      return;
    }
    const hasEmailJs = getConfiguredEmailServices().length > 0;

    if (hasEmailJs) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      setForgotCodeSent(code);
      await sendEmailNotification({
        toEmail: target.email,
        toName: target.name,
        subject: 'Password Reset Code — Learn To Pass With Us',
        messageText: `Your 6-digit password reset code is: ${code}\n\nEnter this code on the sign-in screen to choose a new password.`,
        linkUrl: window.location.origin,
      });
      setForgotStep(2);
      setAuthNotice(`A 6-digit reset code has been emailed to ${target.email}.`);
    } else {
      const cleanSavedPhone = String(target.phone || '').replace(/\s+/g, '');
      const cleanEnteredPhone = String(forgotPhone || '').replace(/\s+/g, '');
      if (!cleanEnteredPhone || cleanSavedPhone.slice(-6) !== cleanEnteredPhone.slice(-6)) {
        setAuthError('Please enter the phone number registered on your account to verify your identity.');
        return;
      }
      setForgotStep(2);
      setAuthNotice('Identity verified! Enter your new password below.');
    }
  };

  const handleCompleteForgotPassword = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!forgotNewPassword.trim() || forgotNewPassword.trim().length < 4) {
      setAuthError('Please enter a new password (at least 4 characters).');
      return;
    }
    if (forgotCodeSent && forgotCodeEntered.trim() !== forgotCodeSent) {
      setAuthError('Incorrect 6-digit reset code. Please check your email and try again.');
      return;
    }
    const target = accounts.find(
      (a) => a.email?.trim().toLowerCase() === forgotEmail.trim().toLowerCase()
    );
    if (!target) {
      setAuthError('Account could not be found.');
      return;
    }
    await persistAccountUpdate(target.id, { password: forgotNewPassword.trim() });
    setLoginEmail(target.email);
    setLoginPassword('');
    setForgotStep(1);
    setForgotCodeSent('');
    setForgotCodeEntered('');
    setForgotNewPassword('');
    setAuthMode('login');
    setAuthNotice('Password updated! Sign in with your new password below.');
  };

  const handleRegisterBiometric = async (userAccount) => {
    try {
      if (!window.PublicKeyCredential || !navigator.credentials) {
        showToast('Biometrics (Face ID / Touch ID) are not supported in this browser.', 'error');
        return;
      }
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      const userIdBytes = new TextEncoder().encode(userAccount.id);

      const credential = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: schoolSettings.schoolName || 'Learn To Pass With Us' },
          user: {
            id: userIdBytes,
            name: userAccount.email,
            displayName: userAccount.name,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60000,
        },
      });

      if (!credential) return;
      const record = {
        credentialId: bufferToBase64(credential.rawId),
        userId: userAccount.id,
        userName: userAccount.name,
        userEmail: userAccount.email,
      };
      saveLocal(LOCAL_STORAGE_KEYS.BIOMETRIC_CRED, record);
      setSavedBiometric(record);
      showToast('Face ID / Fingerprint quick sign-in enabled on this device!');
    } catch (err) {
      console.warn('Biometric setup cancelled or unavailable:', err);
      showToast(
        'Could not enable biometrics in this preview frame—works directly on your live HTTPS Vercel site.',
        'error'
      );
    }
  };

  const handleBiometricSignIn = async () => {
    setAuthError('');
    if (!savedBiometric) return;
    const target = accounts.find((a) => a.id === savedBiometric.userId);
    if (!target) {
      setAuthError('Saved biometric profile no longer exists. Please sign in with password.');
      return;
    }
    try {
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              type: 'public-key',
              id: base64ToBuffer(savedBiometric.credentialId),
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      setSessionUserId(target.id);
      setJustSignedUpUserId(null);
      const params = new URLSearchParams(window.location.search);
      setActiveTab(params.get('tab') || 'dashboard');
    } catch {
      setAuthError('Biometric verification cancelled or failed. Please try again or use your password.');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    if (!regName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setAuthError('Please complete your name, email address, and password.');
      return;
    }
    if (regRole === 'instructor') {
      const expectedCode = (schoolSettings.instructorAccessCode || 'LTPWU-ADI').trim();
      if (!regInstructorCode.trim() || regInstructorCode.trim() !== expectedCode) {
        setAuthError('Invalid Instructor Access Code. Please enter the special instructor sign-up code.');
        return;
      }
    }
    const exists = accounts.some(
      (a) => a.email?.trim().toLowerCase() === regEmail.trim().toLowerCase()
    );
    if (exists) {
      setAuthError('An account with that email address already exists.');
      return;
    }

    let assignedPin = '';
    if (regRole === 'pupil') {
      const cleanedCustomPin = regPin.replace(/\D/g, '').slice(0, 4);
      if (cleanedCustomPin) {
        if (cleanedCustomPin.length !== 4) {
          setAuthError('Your chosen pupil PIN must be exactly 4 digits (or leave blank to auto-generate).');
          return;
        }
        const pinTaken = accounts.some(
          (a) => a.role === 'pupil' && String(a.pupilPin || '') === cleanedCustomPin
        );
        if (pinTaken) {
          setAuthError('That 4-digit PIN is already in use. Please choose another or leave blank.');
          return;
        }
        assignedPin = cleanedCustomPin;
      } else {
        assignedPin = generateUniquePupilPin(accounts);
      }
    }

    const newId = `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newAccount = {
      id: newId,
      role: regRole,
      name: regName.trim(),
      email: regEmail.trim(),
      phone: regPhone.trim(),
      password: regPassword,
      pupilPin: assignedPin,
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

  const handleCompleteOnboarding = async ({
    licenceNumber = '',
    licenceExpiry = '',
    glassesRequired = false,
    dvlaCheckCode = '',
  } = {}) => {
    if (!currentUser) return;
    await persistAccountUpdate(currentUser.id, {
      licenceNumber,
      licenceExpiry,
      glassesRequired: Boolean(glassesRequired),
      dvlaCheckCode,
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
    });

    if (licenceNumber || dvlaCheckCode) {
      const instructor = accounts.find((a) => a.role === 'instructor');
      if (instructor) {
        await handleSendMessage({
          fromId: currentUser.id,
          fromName: currentUser.name,
          toId: instructor.id,
          text: `🪪 New Pupil Onboarding Licence Details from ${currentUser.name}:\n• Driver Number: ${
            licenceNumber || 'Not entered'
          }\n• Expiry Date: ${
            licenceExpiry ? formatDisplayDate(licenceExpiry) : 'Not entered'
          }\n• DVLA Check Code: ${
            dvlaCheckCode || 'Not entered'
          }\n• Glasses/Lenses: ${glassesRequired ? 'Yes' : 'No'}`,
        });
      }
    }

    setJustSignedUpUserId(null);
    setActiveTab('dashboard');
    showToast('Setup complete! You can now book your driving lessons below.');
  };

  // Instant lesson booking (single, repeat, or 10-lesson block) with Online vs Cash choice
  const handleCreateBookingRequest = async (bookingItems, paymentMethod = 'cash') => {
    const items = Array.isArray(bookingItems) ? bookingItems : [bookingItems];
    if (items.length === 0) return;

    const pupil = accounts.find((a) => a.id === items[0].pupilId) || currentUser;
    const pupilRates = getPupilEffectiveRates(pupil, schoolSettings);
    let totalAddedHours = 0;
    let totalPricePounds = 0;
    const createdLessons = [];

    for (const item of items) {
      const lessonId = `les_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const durMins = Number(item.durationMinutes) || 60;
      totalAddedHours += durMins / 60;
      const itemPrice = calculateLessonPrice(
        { durationMinutes: durMins, isBlock10: Boolean(item.isBlock10) },
        pupilRates
      );
      totalPricePounds += itemPrice;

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
        price: itemPrice,
        paymentMethod: paymentMethod === 'online' ? 'online' : 'cash',
        paymentStatus: 'cash_due',
        status: 'confirmed',
        delivered: false,
        instructorNote: '',
        createdAt: new Date().toISOString(),
      };

      createdLessons.push(newLesson);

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

    if (paymentMethod === 'online') {
      const isBlock = Boolean(items[0].isBlock10);
      const dur = Number(items[0].durationMinutes) || 60;
      const staticLink = isBlock
        ? schoolSettings.stripePaymentLinkBlock10
        : dur === 90
        ? schoolSettings.stripePaymentLink1_5hr
        : dur === 120
        ? schoolSettings.stripePaymentLink2hr
        : schoolSettings.stripePaymentLink1hr;

      try {
        const res = await fetch('/api/create-checkout-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lessonIds: createdLessons.map((l) => l.id).join(','),
            pupilName: pupil?.name || 'Pupil',
            pupilEmail: pupil?.email || '',
            description: isBlock
              ? `10-Lesson Block — ${schoolSettings.schoolName}`
              : items.length > 1
              ? `${items.length}x Driving Lessons — ${schoolSettings.schoolName}`
              : `Driving Lesson (${dur} mins) — ${schoolSettings.schoolName}`,
            amountPence: Math.round(totalPricePounds * 100),
            originUrl: window.location.origin,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.url) {
          window.location.href = data.url;
          return;
        }
        if (data?.error) {
          console.error('Stripe Checkout API error:', res.status, data.error);
          if (!staticLink) {
            showToast(`Lesson booked! Stripe error: ${data.error}`, 'error');
            return;
          }
        }
      } catch (err) {
        console.warn('Stripe Checkout API unavailable, checking static Payment Link:', err);
      }

      if (staticLink) {
        window.open(staticLink, '_blank', 'noopener,noreferrer');
        showToast('Lesson reserved! Complete your online payment in the opened Stripe tab.');
        return;
      }

      showToast(
        'Lesson booked! Stripe Checkout endpoint (/api/create-checkout-session) was not reached—ensure api/create-checkout-session.js is deployed on Vercel.',
        'error'
      );
      return;
    }

    showToast(
      items.length === 1
        ? `Lesson booked for ${formatDisplayDate(items[0].date)} at ${items[0].startTime} (Cash due at start of lesson).`
        : `${items.length} lessons booked (Cash due at the start of each lesson).`
    );
  };

  // Custom slot request when no standard slot is available
  const handleRequestCustomSlot = async ({
    date,
    startTime,
    durationMinutes,
    pickupAddress,
    pickupArea,
    dropoffAddress,
    dropoffArea,
    note,
  }) => {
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
      paymentMethod: 'cash',
      paymentStatus: 'cash_due',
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
    const pupil = accounts.find((a) => a.id === lesson.pupilId);
    const pupilRates = getPupilEffectiveRates(pupil || {}, schoolSettings);
    const lessonPrice = Number(lesson.price ?? calculateLessonPrice(lesson, pupilRates));
    const hoursUntil = getHoursUntilLesson(lesson);
    const isWithin48Hrs = cancelledByRole === 'pupil' && hoursUntil < 48;

    let nextPaymentStatus = lesson.paymentStatus || 'cash_due';
    if (isWithin48Hrs) {
      nextPaymentStatus =
        lesson.paymentStatus === 'paid_online' || lesson.paymentStatus === 'paid_cash'
          ? 'late_cancel_retained'
          : 'late_cancel_cash_owed';
    } else if (lesson.paymentStatus === 'cash_due') {
      nextPaymentStatus = 'cancelled_no_fee';
    }

    const cancelUpdates = {
      status: 'cancelled',
      cancelledBy: cancelledByRole,
      cancelledAt: new Date().toISOString(),
      lateCancellation: isWithin48Hrs,
      lateCancellationFee: isWithin48Hrs ? lessonPrice : 0,
      paymentStatus: nextPaymentStatus,
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lesson.id), cancelUpdates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, ...cancelUpdates } : l))
      );
    }

    if (pupil) {
      const hrs = (Number(lesson.durationMinutes) || 60) / 60;
      const nextBooked = Math.max(0, Number(((pupil.hoursBooked || 0) - hrs).toFixed(2)));
      const nextCancelled = Number(((pupil.hoursCancelled || 0) + hrs).toFixed(2));
      await persistAccountUpdate(pupil.id, {
        hoursBooked: nextBooked,
        hoursCancelled: nextCancelled,
      });

      if (isWithin48Hrs && nextPaymentStatus === 'late_cancel_cash_owed') {
        const instructor = accounts.find((a) => a.role === 'instructor');
        if (instructor) {
          await handleSendMessage({
            fromId: pupil.id,
            fromName: pupil.name,
            toId: instructor.id,
            text: `⚠️ Late Cancellation (<48 hrs): ${pupil.name} cancelled their cash lesson on ${formatDisplayDate(
              lesson.date
            )} at ${lesson.startTime}. £${lessonPrice.toFixed(
              2
            )} is due at the start of their next lesson alongside that lesson's fee.`,
          });
        }
      }
    }

    if (isWithin48Hrs && nextPaymentStatus === 'late_cancel_cash_owed') {
      showToast(
        `Cancelled within 48 hrs: £${lessonPrice.toFixed(
          2
        )} will be due at the start of your next lesson (effectively 2 lessons).`,
        'error'
      );
    } else if (isWithin48Hrs && nextPaymentStatus === 'late_cancel_retained') {
      showToast(
        'Cancelled within 48 hrs: Your online payment has been retained per the 48-hour cancellation policy.',
        'error'
      );
    } else {
      showToast('Lesson cancelled and slot reopened.');
    }
  };

  const handleUpdateLessonPaymentStatus = async (lesson, newPaymentStatus) => {
    const updates = {
      paymentStatus: newPaymentStatus,
      paidAt:
        newPaymentStatus === 'paid_cash' || newPaymentStatus === 'paid_online'
          ? new Date().toISOString()
          : lesson.paidAt || '',
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lesson.id), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lesson.id ? { ...l, ...updates } : l))
      );
    }
    showToast(
      newPaymentStatus === 'waived'
        ? 'Late cancellation fee waived.'
        : 'Lesson payment marked as paid!'
    );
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
  const fetchRotaTextWithFallback = async (rawInput) => {
    let targetUrl = String(rawInput || '').trim();
    if (!targetUrl) return '';
    if (!targetUrl.startsWith('http') && targetUrl.includes('@')) {
      targetUrl = `https://calendar.google.com/calendar/ical/${encodeURIComponent(
        targetUrl
      )}/public/basic.ics`;
    }

    const candidates = [
      targetUrl,
      `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
    ];

    for (const candidateUrl of candidates) {
      try {
        const res = await fetch(candidateUrl);
        if (!res.ok) continue;
        const text = await res.text();
        if (text && text.includes('BEGIN:VCALENDAR')) {
          return text;
        }
      } catch {
        // Try next proxy candidate
      }
    }
    throw new Error('Could not fetch calendar feed');
  };

  const handleSyncRotaFromText = async (icsContent, sourceUrl = '', silent = false) => {
    const parsed = parseIcsTextToEvents(icsContent);
    if (parsed.length === 0) {
      if (!silent) {
        showToast('No calendar shifts were found in that feed/file.', 'error');
      }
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

    if (!silent) {
      showToast(`Synced ${parsed.length} rota shifts (+1hr pre/post buffers applied)!`);
    }
    return true;
  };

  // ============================================================================
  // 6. AUTHENTICATION SCREEN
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
            <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl mb-5 gap-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  authMode === 'login' || authMode === 'forgot'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('pin');
                  setPinInput('');
                  setAuthError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  authMode === 'pin'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                4-Digit PIN
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition ${
                  authMode === 'register'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            {authNotice && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{authNotice}</span>
              </div>
            )}

            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authMode === 'login' && (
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
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(loginEmail);
                        setForgotPhone('');
                        setForgotStep(1);
                        setAuthError('');
                        setAuthNotice('');
                        setAuthMode('forgot');
                      }}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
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

                {savedBiometric && (
                  <button
                    type="button"
                    onClick={handleBiometricSignIn}
                    className="w-full py-3 rounded-xl border-2 border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-900 font-bold text-xs flex items-center justify-center gap-2 transition"
                  >
                    <Fingerprint className="w-5 h-5 text-indigo-600" />
                    <span>Sign In with Face ID / Touch ID ({savedBiometric.userName})</span>
                  </button>
                )}
              </form>
            )}

            {authMode === 'pin' && (
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Pupil Quick PIN Sign-In
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Enter your unique 4-digit pupil PIN
                  </p>
                  <div className="flex justify-center gap-3 my-4">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-2xl font-extrabold ${
                          pinInput[idx]
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-slate-50 text-slate-300'
                        }`}
                      >
                        {pinInput[idx] ? '•' : ''}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', '⌫'].map(
                    (keyLabel) => (
                      <button
                        key={keyLabel}
                        type="button"
                        onClick={() => {
                          if (keyLabel === 'Clear') {
                            setPinInput('');
                            setAuthError('');
                            return;
                          }
                          if (keyLabel === '⌫') {
                            setPinInput((p) => p.slice(0, -1));
                            return;
                          }
                          if (pinInput.length < 4) {
                            const next = pinInput + keyLabel;
                            setPinInput(next);
                            if (next.length === 4) {
                              handlePinLogin(next);
                            }
                          }
                        }}
                        className="py-3.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 active:bg-blue-50 text-base font-extrabold text-slate-800 shadow-sm transition"
                      >
                        {keyLabel}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {authMode === 'forgot' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900">Reset Forgotten Password</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setAuthNotice('');
                    }}
                    className="text-xs font-bold text-slate-500 hover:underline"
                  >
                    ← Back to Sign In
                  </button>
                </div>

                {forgotStep === 1 ? (
                  <form onSubmit={handleStartForgotPassword} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        Registered Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    {!schoolSettings.emailjsServiceId && (
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          Registered Phone Number (Identity Check)
                        </label>
                        <input
                          type="tel"
                          required
                          value={forgotPhone}
                          onChange={(e) => setForgotPhone(e.target.value)}
                          placeholder="07700 900000"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold"
                    >
                      {schoolSettings.emailjsServiceId
                        ? 'Email Me a 6-Digit Reset Code'
                        : 'Verify Account & Reset Password'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleCompleteForgotPassword} className="space-y-3.5">
                    {forgotCodeSent && (
                      <div>
                        <label className="block text-xs font-bold text-slate-600 mb-1">
                          6-Digit Reset Code (from Email)
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={forgotCodeEntered}
                          onChange={(e) => setForgotCodeEntered(e.target.value)}
                          placeholder="123456"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">
                        New Password
                      </label>
                      <input
                        type="password"
                        required
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Choose a new password"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                    >
                      Save New Password
                    </button>
                  </form>
                )}
              </div>
            )}

            {authMode === 'register' && (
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
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="07700 900000"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {regRole === 'instructor' && (
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Instructor Access Code
                    </label>
                    <input
                      type="password"
                      required
                      value={regInstructorCode}
                      onChange={(e) => setRegInstructorCode(e.target.value)}
                      placeholder="Enter special instructor sign-up code"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                {regRole === 'pupil' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Quick Sign-In 4-Digit PIN (Optional — Auto-Generated if Blank)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={regPin}
                        onChange={(e) => setRegPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="e.g. 4829"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono outline-none focus:border-blue-500"
                      />
                    </div>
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
  const showPupilOnboarding =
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
      {showPupilOnboarding && (
        <PupilOnboardingModal
          termsText={schoolSettings.termsAndConditions}
          pupil={currentUser}
          onCompleteOnboarding={handleCompleteOnboarding}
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
            settings={schoolSettings}
            onMarkLessonDelivered={handleMarkLessonDelivered}
            onUpdateLessonPaymentStatus={handleUpdateLessonPaymentStatus}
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
            onUpdateLessonPaymentStatus={handleUpdateLessonPaymentStatus}
            onDeleteAccount={handleDeleteAccount}
            onAddManualLesson={async (newLesson) => {
              const lessonId = `les_man_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              const record = {
                id: lessonId,
                ...newLesson,
                createdAt: new Date().toISOString(),
              };
              if (hasRealFirebaseConfig && dbInstance) {
                await setDoc(doc(dbInstance, 'lessons', lessonId), record);
              } else {
                setLessons((prev) => [...prev, record]);
              }
              const targetPupil = accounts.find((a) => a.id === newLesson.pupilId);
              if (targetPupil) {
                const hrs = (Number(newLesson.durationMinutes) || 60) / 60;
                const updates = {};
                if (newLesson.delivered) {
                  updates.hoursDelivered = Number(((targetPupil.hoursDelivered || 0) + hrs).toFixed(2));
                } else if (newLesson.status === 'cancelled') {
                  updates.hoursCancelled = Number(((targetPupil.hoursCancelled || 0) + hrs).toFixed(2));
                } else {
                  updates.hoursBooked = Number(((targetPupil.hoursBooked || 0) + hrs).toFixed(2));
                }
                await persistAccountUpdate(targetPupil.id, updates);
              }
              showToast(`Manual lesson added for ${newLesson.pupilName}!`);
            }}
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
            savedBiometric={savedBiometric}
            onRegisterBiometric={() => handleRegisterBiometric(currentUser)}
            onRemoveBiometric={() => {
              saveLocal(LOCAL_STORAGE_KEYS.BIOMETRIC_CRED, null);
              setSavedBiometric(null);
              showToast('Biometric quick sign-in removed from this device.');
            }}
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
              const datesToBlock = expandDateRangeStrs(
                block.startDate || block.date,
                block.endDate || block.startDate || block.date
              );
              if (datesToBlock.length === 0) return;

              const createdItems = datesToBlock.map((dStr, idx) => ({
                id: `unav_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
                date: dStr,
                allDay: Boolean(block.allDay),
                startTime: block.startTime || '09:00',
                endTime: block.endTime || '17:00',
                reason: block.reason || 'Unavailable',
              }));

              if (hasRealFirebaseConfig && dbInstance) {
                for (const item of createdItems) {
                  await setDoc(doc(dbInstance, 'unavailability', item.id), item);
                }
              } else {
                setUnavailability((prev) => [...prev, ...createdItems]);
              }
              showToast(
                createdItems.length === 1
                  ? 'Diary unavailability added (+1hr pre/post buffer applied).'
                  : `Blocked out ${createdItems.length} days in your diary.`
              );
            }}
            onRemoveUnavailability={async (id) => {
              if (hasRealFirebaseConfig && dbInstance) {
                await deleteDoc(doc(dbInstance, 'unavailability', id));
              } else {
                setUnavailability((prev) => prev.filter((u) => u.id !== id));
              }
              showToast('Diary unavailability removed.');
            }}
            onFetchRotaUrl={fetchRotaTextWithFallback}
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
  settings,
  onMarkLessonDelivered,
  onUpdateLessonPaymentStatus,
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

  const unpaidLateFees = useMemo(
    () =>
      activeLessons.filter(
        (l) => l.status === 'cancelled' && l.paymentStatus === 'late_cancel_cash_owed'
      ),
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

      {/* Unpaid <48hr Late Cancellation Cash Fees Owed */}
      {unpaidLateFees.length > 0 && (
        <div className="bg-red-50 rounded-2xl border border-red-200 p-5 space-y-3">
          <div className="flex items-center gap-2 text-red-900 font-extrabold text-base">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <span>Late Cancellation Fees Due at Next Lesson ({unpaidLateFees.length})</span>
          </div>
          <div className="space-y-2.5">
            {unpaidLateFees.map((feeLesson) => {
              const pupilObj = accounts.find((a) => a.id === feeLesson.pupilId) || {};
              const feeAmt = Number(
                feeLesson.lateCancellationFee ??
                  calculateLessonPrice(
                    feeLesson,
                    getPupilEffectiveRates(pupilObj, settings)
                  )
              );
              return (
                <div
                  key={feeLesson.id}
                  className="bg-white rounded-xl border border-red-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="text-xs">
                    <span className="font-extrabold text-slate-900 text-sm">
                      {feeLesson.pupilName}
                    </span>{' '}
                    — Cancelled {formatDisplayDate(feeLesson.date)} ({feeLesson.startTime}) within 48 hrs •{' '}
                    <strong className="text-red-700">£{feeAmt.toFixed(2)} Cash Due</strong>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateLessonPaymentStatus(feeLesson, 'paid_cash')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      Mark Cash Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateLessonPaymentStatus(feeLesson, 'waived')}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold"
                    >
                      Waive Fee
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
            {upcomingBooked.map((lesson) => {
              const pupilObj = accounts.find((a) => a.id === lesson.pupilId) || {};
              const priceAmt = Number(
                lesson.price ??
                  calculateLessonPrice(
                    lesson,
                    getPupilEffectiveRates(pupilObj, settings)
                  )
              );
              const isPaid =
                lesson.paymentStatus === 'paid_online' ||
                lesson.paymentStatus === 'paid_cash';
              return (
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
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {lesson.paymentStatus === 'paid_online'
                          ? `Paid Online (£${priceAmt.toFixed(2)})`
                          : lesson.paymentStatus === 'paid_cash'
                          ? `Cash Paid (£${priceAmt.toFixed(2)})`
                          : `Cash Due (£${priceAmt.toFixed(2)})`}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong>Pick-up:</strong> {lesson.pickupAddress} ({lesson.pickupArea}) •{' '}
                      <strong>Drop-off:</strong> {lesson.dropoffAddress} ({lesson.dropoffArea})
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    {!isPaid && (
                      <button
                        type="button"
                        onClick={() => onUpdateLessonPaymentStatus(lesson, 'paid_cash')}
                        className="px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold whitespace-nowrap"
                      >
                        Mark Cash Paid
                      </button>
                    )}
                    <input
                      type="text"
                      value={noteDrafts[lesson.id] || ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [lesson.id]: e.target.value }))
                      }
                      placeholder="Optional lesson notes for pupil..."
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-blue-500 min-w-[180px]"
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 9. PUPIL LESSONS BOOKING DASHBOARD (ONLINE CARD VS CASH, 48HR CANCELLATION)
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
  const [bookingMode, setBookingMode] = useState('single');
  const [paymentChoice, setPaymentChoice] = useState('online');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [selectedTime, setSelectedTime] = useState('');
  const [repeatIntervalWeeks, setRepeatIntervalWeeks] = useState(0);
  const [repeatCount, setRepeatCount] = useState(4);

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
  const [blockDaysOfWeek, setBlockDaysOfWeek] = useState([6]);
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

  const lateCancellationBalanceOwed = useMemo(
    () =>
      Number(
        lessons
          .filter(
            (l) =>
              l.pupilId === currentUser.id &&
              l.status === 'cancelled' &&
              l.paymentStatus === 'late_cancel_cash_owed'
          )
          .reduce(
            (sum, l) =>
              sum + Number(l.lateCancellationFee ?? calculateLessonPrice(l, rates)),
            0
          )
          .toFixed(2)
      ),
    [lessons, currentUser.id, rates]
  );

  const singleLessonPrice = calculateLessonPrice({ durationMinutes }, rates);
  const validRepeatCount = repeatPreview.filter((o) => o.available).length;
  const totalSingleOrRepeatPrice =
    repeatIntervalWeeks > 0
      ? Number((singleLessonPrice * validRepeatCount).toFixed(2))
      : singleLessonPrice;

  const cancelPromptIsWithin48Hrs = cancelPromptLesson
    ? getHoursUntilLesson(cancelPromptLesson) < 48
    : false;
  const cancelPromptFee = cancelPromptLesson
    ? Number(
        cancelPromptLesson.price ?? calculateLessonPrice(cancelPromptLesson, rates)
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Outstanding <48hr Late Cancellation Balance Warning */}
      {lateCancellationBalanceOwed > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs text-red-900">
            <div className="text-sm font-extrabold text-red-950">
              Late Cancellation Balance Due at Next Lesson: £{lateCancellationBalanceOwed.toFixed(2)}
            </div>
            <p className="mt-0.5">
              Per our Terms & Conditions, a cash lesson cancelled within 48 hours remains chargeable. Please bring{' '}
              <strong>£{lateCancellationBalanceOwed.toFixed(2)}</strong> in addition to your next lesson’s fee (effectively paying for 2 lessons) at the start of your next lesson.
            </p>
          </div>
        </div>
      )}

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

      {/* Cancel vs Reschedule Prompt Modal with <48hr Warning */}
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

            {cancelPromptIsWithin48Hrs && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                <div className="font-extrabold text-red-800">
                  ⚠️ Within 48 Hours of Lesson Start Time
                </div>
                <p>
                  {cancelPromptLesson.paymentStatus === 'paid_online' ||
                  cancelPromptLesson.paymentStatus === 'paid_cash'
                    ? `Because this lesson starts in less than 48 hours, cancelling permanently means the £${cancelPromptFee.toFixed(
                        2
                      )} lesson fee is retained per our Terms & Conditions.`
                    : `Because this lesson was booked to pay by cash and starts in less than 48 hours, the £${cancelPromptFee.toFixed(
                        2
                      )} fee will be expected at the start of your next lesson alongside that lesson's fee (effectively paying for 2 lessons).`}
                </p>
              </div>
            )}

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
                {cancelPromptIsWithin48Hrs ? 'Cancel (Fee Applies)' : 'Cancel Permanently'}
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
              Pay online now or pay cash on the day • 48-hour cancellation policy applies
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

            {/* Payment Method Choice (Online Card vs Pay Cash on Lesson) */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Payment Method
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentChoice('online')}
                  className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 ${
                    paymentChoice === 'online'
                      ? 'bg-blue-50 border-blue-600 text-blue-950 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-extrabold">
                      Pay Online Now (£{totalSingleOrRepeatPrice.toFixed(2)})
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Card, Apple Pay, or Google Pay via Stripe Checkout
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentChoice('cash')}
                  className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 ${
                    paymentChoice === 'cash'
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-950 shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                  }`}
                >
                  <Banknote className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-extrabold">
                      Pay Cash on Lesson (£{totalSingleOrRepeatPrice.toFixed(2)})
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Paid at start of lesson • If cancelled within 48 hrs, due at next lesson
                    </div>
                  </div>
                </button>
              </div>
            </div>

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
                  onCreateBookingRequest(validOccurrences, paymentChoice);
                } else {
                  onCreateBookingRequest(
                    {
                      pupilId: currentUser.id,
                      pupilName: currentUser.name,
                      date: selectedDate,
                      startTime: selectedTime,
                      durationMinutes,
                      pickupAddress: pickupOption.address,
                      pickupArea: pickupOption.area,
                      dropoffAddress: dropoffOption.address,
                      dropoffArea: dropoffOption.area,
                    },
                    paymentChoice
                  );
                }
                setSelectedTime('');
              }}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm shadow-lg shadow-blue-600/20 transition"
            >
              {!selectedTime
                ? 'Select an Available Start Time Above'
                : paymentChoice === 'online'
                ? `Continue to Online Payment (£${totalSingleOrRepeatPrice.toFixed(2)})`
                : repeatIntervalWeeks > 0
                ? `Confirm ${validRepeatCount} Repeat Lessons (Pay Cash on Lesson)`
                : `Confirm Booking — ${formatDisplayDate(selectedDate)} at ${selectedTime} (Cash on Lesson)`}
            </button>
          </div>
        ) : (
          /* 10-Lesson Block Booking Builder */
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Block Start Date
                </label>
                <CalendarDateInput
                  value={blockStartDate}
                  minDate={getTodayDateStr()}
                  onChange={setBlockStartDate}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Default Lesson Start Time
                </label>
                <input
                  type="time"
                  value={blockDefaultTime}
                  onChange={(e) => setBlockDefaultTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Preferred Days of the Week (Auto-fills 10 Lessons)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { d: 1, label: 'Mon' },
                  { d: 2, label: 'Tue' },
                  { d: 3, label: 'Wed' },
                  { d: 4, label: 'Thu' },
                  { d: 5, label: 'Fri' },
                  { d: 6, label: 'Sat' },
                  { d: 0, label: 'Sun' },
                ].map((dayObj) => {
                  const active = blockDaysOfWeek.includes(dayObj.d);
                  return (
                    <button
                      key={dayObj.d}
                      type="button"
                      onClick={() =>
                        setBlockDaysOfWeek((prev) =>
                          prev.includes(dayObj.d)
                            ? prev.filter((x) => x !== dayObj.d)
                            : [...prev, dayObj.d]
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                      }`}
                    >
                      {dayObj.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {evaluatedBlockRows.map((row, idx) => (
                <div
                  key={row.index}
                  className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    row.available
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-red-50/50 border-red-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-700 w-16">
                      Lesson {row.index}
                    </span>
                    <div className="w-44">
                      <CalendarDateInput
                        value={row.date}
                        minDate={getTodayDateStr()}
                        onChange={(newD) =>
                          setBlockRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, date: newD } : r))
                          )
                        }
                      />
                    </div>
                    <input
                      type="time"
                      value={row.startTime}
                      onChange={(e) =>
                        setBlockRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, startTime: e.target.value } : r
                          )
                        )
                      }
                      className="px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                  <span
                    className={`text-xs font-extrabold ${
                      row.available ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {row.available ? '✓ Slot Free' : `✕ ${row.conflictReason}`}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentChoice('online')}
                className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 ${
                  paymentChoice === 'online'
                    ? 'bg-blue-50 border-blue-600 text-blue-950 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <CreditCard className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-extrabold">
                    Pay Online Now (£{rates.rateBlock10})
                  </div>
                  <div className="text-[11px] text-slate-500">Card / Apple Pay / Google Pay</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentChoice('cash')}
                className={`p-3.5 rounded-2xl border text-left transition flex items-start gap-3 ${
                  paymentChoice === 'cash'
                    ? 'bg-emerald-50 border-emerald-600 text-emerald-950 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <Banknote className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-extrabold">
                    Pay Cash (£{rates.rateBlock10})
                  </div>
                  <div className="text-[11px] text-slate-500">Paid at start of 1st block lesson</div>
                </div>
              </button>
            </div>

            <button
              type="button"
              disabled={evaluatedBlockRows.some((r) => !r.available) || evaluatedBlockRows.length < 10}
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
                onCreateBookingRequest(payload, paymentChoice);
              }}
              className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm shadow-lg shadow-blue-600/20 transition"
            >
              {evaluatedBlockRows.some((r) => !r.available)
                ? 'Adjust Conflicting Dates/Times Above to Book All 10 Lessons'
                : paymentChoice === 'online'
                ? `Pay Online for 10-Lesson Block (£${rates.rateBlock10})`
                : `Confirm 10-Lesson Block Booking (Pay Cash £${rates.rateBlock10})`}
            </button>
          </div>
        )}
      </div>

      {/* Upcoming Booked Lessons Quick List with Reschedule & Cancel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
        <h3 className="text-base font-extrabold text-slate-900">
          My Upcoming Booked Lessons ({myUpcomingLessons.length})
        </h3>
        {myUpcomingLessons.length === 0 ? (
          <p className="text-xs text-slate-400">You have no upcoming lessons booked.</p>
        ) : (
          <div className="space-y-2.5">
            {myUpcomingLessons.map((lesson) => {
              const priceAmt = Number(lesson.price ?? calculateLessonPrice(lesson, rates));
              const isPaid =
                lesson.paymentStatus === 'paid_online' ||
                lesson.paymentStatus === 'paid_cash';
              return (
                <div
                  key={lesson.id}
                  className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-slate-900">
                      <span>
                        {formatDisplayDate(lesson.date)} at {lesson.startTime} ({lesson.durationMinutes} mins)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isPaid
                          ? `Paid (£${priceAmt.toFixed(2)})`
                          : `Cash Due (£${priceAmt.toFixed(2)})`}
                      </span>
                      {lesson.status === 'pending' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-800">
                          Pending Approval
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      Pick-up: {lesson.pickupAddress} • Drop-off: {lesson.dropoffAddress}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadLessonIcs(lesson, 'PUBLISH')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 text-xs font-bold"
                    >
                      📅 Add / Update Calendar
                    </button>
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 10. PUPIL DIARY & LESSON COSTS VIEW (WITH UPCOMING AGENDA VIEW)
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
  const [subTab, setSubTab] = useState('agenda');
  const [cancelPromptLesson, setCancelPromptLesson] = useState(null);
  const [rescheduleLesson, setRescheduleLesson] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTodayDateStr());
  const [rescheduleTime, setRescheduleTime] = useState('');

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

  const groupedBookedAgenda = useMemo(() => {
    const groups = [];
    const map = new Map();
    bookedLessons.forEach((l) => {
      const d = normalizeDateStr(l.date);
      if (!map.has(d)) {
        const entry = { date: d, items: [] };
        map.set(d, entry);
        groups.push(entry);
      }
      map.get(d).items.push(l);
    });
    return groups;
  }, [bookedLessons]);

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

  const rates = getPupilEffectiveRates(currentUser, settings);

  const completedHours = Number(
    previousLessons.reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0).toFixed(2)
  );
  const bookedHours = Number(
    bookedLessons.reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0).toFixed(2)
  );

  const completedCost = Number(
    previousLessons.reduce((sum, l) => sum + calculateLessonPrice(l, rates), 0).toFixed(2)
  );
  const upcomingCost = Number(
    bookedLessons.reduce((sum, l) => sum + calculateLessonPrice(l, rates), 0).toFixed(2)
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
              <strong>{cancelPromptLesson.startTime}</strong>, or cancel it permanently?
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
                className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:bg-slate-300"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hours & Lesson Costs Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hours Completed
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            {completedHours} hrs
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hours Booked
          </div>
          <div className="text-2xl font-extrabold text-blue-600 mt-1">
            {bookedHours} hrs
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Completed Lessons Cost
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            £{completedCost.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Upcoming Booked Cost
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 mt-1">
            £{upcomingCost.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Segmented Toggle Buttons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 bg-slate-100 p-1.5 rounded-2xl gap-1">
          <button
            type="button"
            onClick={() => setSubTab('agenda')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'agenda'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Upcoming Agenda ({bookedLessons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('booked')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'booked'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Lessons Booked ({bookedLessons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('previous')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'previous'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Previous ({previousLessons.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('cancelled')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition ${
              subTab === 'cancelled'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <XCircle className="w-4 h-4" />
            <span>Cancelled ({cancelledLessons.length})</span>
          </button>
        </div>

        {subTab === 'agenda' && (
          <div className="space-y-4">
            {groupedBookedAgenda.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No upcoming lessons in your agenda.
              </div>
            ) : (
              groupedBookedAgenda.map((group) => (
                <div
                  key={group.date}
                  className="rounded-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="bg-slate-100 px-4 py-2 text-xs font-extrabold text-slate-800 flex items-center justify-between">
                    <span>{formatDisplayDate(group.date)}</span>
                    <span className="text-slate-500">
                      {group.items.length} {group.items.length === 1 ? 'lesson' : 'lessons'}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 bg-white">
                    {group.items.map((lesson) => {
                      const endMins =
                        timeToMinutes(lesson.startTime) + (Number(lesson.durationMinutes) || 60);
                      return (
                        <div
                          key={lesson.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-extrabold whitespace-nowrap">
                              {lesson.startTime} – {minutesToTime(endMins)}
                            </span>
                            <div>
                              <div className="text-sm font-extrabold text-slate-900">
                                Driving Lesson ({lesson.durationMinutes} mins) — £
                                {calculateLessonPrice(lesson, rates).toFixed(2)}
                              </div>
                              <div className="text-xs text-slate-500">
                                Pick-up: {lesson.pickupAddress} • Drop-off: {lesson.dropoffAddress}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => downloadLessonIcs(lesson, 'PUBLISH')}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 text-xs font-bold"
                            >
                              📅 Add / Update Calendar
                            </button>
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
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {subTab === 'booked' && (
          <div className="space-y-3">
            {bookedLessons.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No upcoming lessons booked.
              </div>
            ) : (
              bookedLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {formatDisplayDate(lesson.date)} at {lesson.startTime} ({lesson.durationMinutes} mins) — £
                      {calculateLessonPrice(lesson, rates).toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-500">
                      Pick-up: {lesson.pickupAddress} • Drop-off: {lesson.dropoffAddress}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadLessonIcs(lesson, 'PUBLISH')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 text-xs font-bold"
                    >
                      📅 Add / Update Calendar
                    </button>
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

        {subTab === 'previous' && (
          <div className="space-y-3">
            {previousLessons.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No completed lessons yet.
              </div>
            ) : (
              previousLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-900">
                      {formatDisplayDate(lesson.date)} at {lesson.startTime} ({lesson.durationMinutes} mins) — £
                      {calculateLessonPrice(lesson, rates).toFixed(2)}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-600">Delivered</span>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-700">
                    <span className="font-bold text-slate-500 block mb-0.5">
                      Instructor Lesson Notes:
                    </span>
                    {lesson.instructorNote || 'No additional notes recorded for this lesson.'}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {subTab === 'cancelled' && (
          <div className="space-y-3">
            {cancelledLessons.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                No cancelled lessons.
              </div>
            ) : (
              cancelledLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="p-4 rounded-xl border border-red-200 bg-red-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {formatDisplayDate(lesson.date)} at {lesson.startTime} ({lesson.durationMinutes} mins)
                    </div>
                    <div className="text-xs text-slate-500">
                      Pick-up: {lesson.pickupAddress}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadLessonIcs(lesson, 'CANCEL')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 text-xs font-bold"
                    >
                      📅 Remove from Calendar
                    </button>
                    <span className="text-xs font-extrabold text-red-600">Cancelled</span>
                  </div>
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
// 11. INSTRUCTOR DIARY VIEW (AGENDA VIEW + SINGLE DAY VIEW)
// ============================================================================
function GoogleStyleDiaryView({ accounts, lessons, unavailability, rotaEvents }) {
  const [diaryMode, setDiaryMode] = useState('agenda');
  const [agendaFilter, setAgendaFilter] = useState('all');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const todayStr = getTodayDateStr();

  const activePupilIds = useMemo(
    () => new Set(accounts.filter((a) => a.role === 'pupil').map((a) => a.id)),
    [accounts]
  );

  const dayLessons = useMemo(
    () =>
      lessons
        .filter(
          (l) =>
            normalizeDateStr(l.date) === normalizeDateStr(selectedDate) &&
            l.status !== 'cancelled' &&
            l.status !== 'declined' &&
            activePupilIds.has(l.pupilId)
        )
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [lessons, selectedDate, activePupilIds]
  );

  const dayUnavailability = useMemo(
    () => unavailability.filter((u) => normalizeDateStr(u.date) === normalizeDateStr(selectedDate)),
    [unavailability, selectedDate]
  );

  const dayRota = useMemo(
    () =>
      rotaEvents.filter(
        (r) =>
          normalizeDateStr(r.date) === normalizeDateStr(selectedDate) &&
          !/\brest\s*day\b/i.test(String(r.title || ''))
      ),
    [rotaEvents, selectedDate]
  );

  const agendaGroups = useMemo(() => {
    const items = [];

    if (agendaFilter === 'all' || agendaFilter === 'lessons') {
      lessons
        .filter(
          (l) =>
            normalizeDateStr(l.date) >= todayStr &&
            l.status !== 'cancelled' &&
            l.status !== 'declined' &&
            activePupilIds.has(l.pupilId)
        )
        .forEach((l) => {
          const startMins = timeToMinutes(l.startTime);
          const endMins = startMins + (Number(l.durationMinutes) || 60);
          items.push({
            id: `les_${l.id}`,
            kind: 'lesson',
            date: normalizeDateStr(l.date),
            startMinutes: startMins,
            timeLabel: `${l.startTime} – ${minutesToTime(endMins)}`,
            title: `Driving Lesson: ${l.pupilName} (${l.durationMinutes} mins)`,
            subtitle: `Pick-up: ${l.pickupAddress} • Drop-off: ${l.dropoffAddress}`,
            badge: l.delivered ? 'COMPLETED' : l.status === 'pending' ? 'PENDING' : 'LESSON',
            rawLesson: l,
          });
        });
    }

    if (agendaFilter === 'all' || agendaFilter === 'work') {
      rotaEvents
        .filter(
          (r) =>
            normalizeDateStr(r.date) >= todayStr &&
            !/\brest\s*day\b/i.test(String(r.title || ''))
        )
        .forEach((r) => {
          const startMins = r.allDay ? 0 : Number(r.startMinutes) || 0;
          const endMins = r.allDay ? 23 * 60 + 59 : Number(r.endMinutes) || startMins + 60;
          const bufStart = r.allDay ? 0 : Math.max(0, startMins - 60);
          const bufEnd = r.allDay ? 24 * 60 : Math.min(24 * 60, endMins + 60);
          items.push({
            id: `rota_${r.id}`,
            kind: 'rota',
            date: normalizeDateStr(r.date),
            startMinutes: startMins,
            timeLabel: r.allDay
              ? 'All Day'
              : `${minutesToTime(startMins)} – ${minutesToTime(endMins)}`,
            title: r.title || 'Connecteam Work Shift',
            subtitle: r.allDay
              ? 'Blocked all day for work'
              : `Diary blocked ${minutesToTime(bufStart)} – ${minutesToTime(bufEnd)} (+1hr buffer)`,
            badge: 'CONNECTEAM WORK',
          });
        });
    }

    if (agendaFilter === 'all') {
      unavailability
        .filter((u) => normalizeDateStr(u.date) >= todayStr)
        .forEach((u) => {
          const startMins = u.allDay ? 0 : timeToMinutes(u.startTime || '09:00');
          const endMins = u.allDay ? 23 * 60 + 59 : timeToMinutes(u.endTime || '17:00');
          const bufStart = u.allDay ? 0 : Math.max(0, startMins - 60);
          const bufEnd = u.allDay ? 24 * 60 : Math.min(24 * 60, endMins + 60);
          items.push({
            id: `unav_${u.id}`,
            kind: 'unavailable',
            date: normalizeDateStr(u.date),
            startMinutes: startMins,
            timeLabel: u.allDay
              ? 'All Day'
              : `${u.startTime || '09:00'} – ${u.endTime || '17:00'}`,
            title: u.reason || 'Personal Time Off',
            subtitle: u.allDay
              ? 'Blocked out all day in Settings'
              : `Diary blocked ${minutesToTime(bufStart)} – ${minutesToTime(bufEnd)} (+1hr buffer)`,
            badge: 'UNAVAILABLE',
          });
        });
    }

    items.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.startMinutes - b.startMinutes;
    });

    const groups = [];
    const byDate = new Map();
    items.forEach((item) => {
      if (!byDate.has(item.date)) {
        const grp = { date: item.date, entries: [] };
        byDate.set(item.date, grp);
        groups.push(grp);
      }
      byDate.get(item.date).entries.push(item);
    });

    return groups;
  }, [lessons, rotaEvents, unavailability, activePupilIds, todayStr, agendaFilter]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Instructor Diary</h2>
          <p className="text-xs text-slate-500">
            Combined schedule of Connecteam work shifts, driving lessons, and personal unavailability
          </p>
        </div>

        <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setDiaryMode('agenda')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
              diaryMode === 'agenda'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Agenda View
          </button>
          <button
            type="button"
            onClick={() => setDiaryMode('day')}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold transition ${
              diaryMode === 'day'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Single Day View
          </button>
        </div>
      </div>

      {diaryMode === 'agenda' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All Calendar Entries' },
              { id: 'lessons', label: 'Driving Lessons Only' },
              { id: 'work', label: 'Connecteam Work Only' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAgendaFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  agendaFilter === f.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {agendaGroups.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
              No upcoming Connecteam shifts or driving lessons found in your diary.
            </div>
          ) : (
            <div className="space-y-4">
              {agendaGroups.map((group) => (
                <div
                  key={group.date}
                  className="rounded-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="bg-slate-100 px-4 py-2.5 text-xs font-extrabold text-slate-800 flex items-center justify-between">
                    <span>
                      {group.date === todayStr
                        ? `Today — ${formatDisplayDate(group.date)}`
                        : formatDisplayDate(group.date)}
                    </span>
                    <span className="text-slate-500">
                      {group.entries.length}{' '}
                      {group.entries.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 bg-white">
                    {group.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          entry.kind === 'rota'
                            ? 'bg-purple-50/40'
                            : entry.kind === 'unavailable'
                            ? 'bg-amber-50/40'
                            : 'bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold whitespace-nowrap border ${
                              entry.kind === 'rota'
                                ? 'bg-purple-100 text-purple-900 border-purple-200'
                                : entry.kind === 'unavailable'
                                ? 'bg-amber-100 text-amber-900 border-amber-200'
                                : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}
                          >
                            {entry.timeLabel}
                          </span>
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              {entry.title}
                            </div>
                            <div className="text-xs text-slate-600">{entry.subtitle}</div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                          {entry.rawLesson && (
                            <button
                              type="button"
                              onClick={() => downloadLessonIcs(entry.rawLesson, 'PUBLISH')}
                              className="px-3 py-1 rounded-xl border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 text-xs font-bold"
                            >
                              📅 Add / Update Calendar
                            </button>
                          )}
                          <span
                            className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                              entry.kind === 'rota'
                                ? 'bg-purple-100 text-purple-800'
                                : entry.kind === 'unavailable'
                                ? 'bg-amber-100 text-amber-800'
                                : entry.badge === 'COMPLETED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {entry.badge}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, -1))}
              className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="w-48">
              <CalendarDateInput value={selectedDate} onChange={setSelectedDate} />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysToDateStr(selectedDate, 1))}
              className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {dayRota.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-purple-600">
                Synced Work Rota Shifts (+1hr Pre/Post Buffer)
              </div>
              {dayRota.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-bold text-purple-900"
                >
                  {r.title} —{' '}
                  {r.allDay
                    ? 'All Day'
                    : `${minutesToTime(r.startMinutes)} – ${minutesToTime(r.endMinutes)}`}{' '}
                  (Blocked:{' '}
                  {r.allDay
                    ? 'All Day'
                    : `${minutesToTime(Math.max(0, r.startMinutes - 60))} – ${minutesToTime(
                        Math.min(24 * 60, r.endMinutes + 60)
                      )}`}
                  )
                </div>
              ))}
            </div>
          )}

          {dayUnavailability.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-600">
                Personal Unavailability (+1hr Pre/Post Buffer)
              </div>
              {dayUnavailability.map((u) => {
                const startMins = u.allDay ? 0 : timeToMinutes(u.startTime || '09:00');
                const endMins = u.allDay ? 24 * 60 : timeToMinutes(u.endTime || '17:00');
                return (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900"
                  >
                    {u.reason} — {u.allDay ? 'All Day' : `${u.startTime} – ${u.endTime}`} (Blocked:{' '}
                    {u.allDay
                      ? 'All Day'
                      : `${minutesToTime(Math.max(0, startMins - 60))} – ${minutesToTime(
                          Math.min(24 * 60, endMins + 60)
                        )}`}
                    )
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Scheduled Lessons ({dayLessons.length})
            </div>
            {dayLessons.length === 0 ? (
              <div className="text-center py-10 text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                No lessons scheduled on {formatDisplayDate(selectedDate)}.
              </div>
            ) : (
              dayLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    lesson.delivered
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-blue-50/50 border-blue-200'
                  }`}
                >
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {lesson.startTime} ({lesson.durationMinutes} mins) — {lesson.pupilName}
                    </div>
                    <div className="text-xs text-slate-600">
                      Pick-up: {lesson.pickupAddress} • Drop-off: {lesson.dropoffAddress}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => downloadLessonIcs(lesson, 'PUBLISH')}
                      className="px-3 py-1 rounded-xl border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 text-xs font-bold"
                    >
                      📅 Add / Update Calendar
                    </button>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                        lesson.delivered
                          ? 'bg-emerald-100 text-emerald-800'
                          : lesson.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {lesson.delivered
                        ? 'COMPLETED'
                        : lesson.status === 'pending'
                        ? 'PENDING'
                        : 'BOOKED'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 12. INSTRUCTOR PUPILS DIRECTORY VIEW (INCLUDES THEORY & PRACTICAL TESTS)
// ============================================================================
function InstructorPupilsDirectoryView({
  accounts,
  lessons,
  settings,
  onUpdateAccount,
  onUpdateLessonPaymentStatus,
  onDeleteAccount,
  onAddManualLesson,
  showToast,
}) {
  const pupils = useMemo(() => accounts.filter((a) => a.role === 'pupil'), [accounts]);
  const [selectedPupilId, setSelectedPupilId] = useState(pupils[0]?.id || '');
  const [lessonFilter, setLessonFilter] = useState('future');
  const [confirmDeletePupil, setConfirmDeletePupil] = useState(null);

  const [showManualLessonForm, setShowManualLessonForm] = useState(false);
  const [manualDate, setManualDate] = useState(getTodayDateStr());
  const [manualStartTime, setManualStartTime] = useState('10:00');
  const [manualDuration, setManualDuration] = useState(60);
  const [manualStatus, setManualStatus] = useState('confirmed');
  const [manualNote, setManualNote] = useState('');

  useEffect(() => {
    if (!pupils.some((p) => p.id === selectedPupilId)) {
      setSelectedPupilId(pupils[0]?.id || '');
    }
  }, [pupils, selectedPupilId]);

  const selectedPupil = pupils.find((p) => p.id === selectedPupilId) || null;

  const [customRateDraft, setCustomRateDraft] = useState({
    rate1hr: '',
    rate1_5hr: '',
    rate2hr: '',
    rateBlock10: '',
  });
  const [pupilPinDraft, setPupilPinDraft] = useState('');
  const [pupilPasswordResetDraft, setPupilPasswordResetDraft] = useState('');

  // Theory & Practical Test draft states for selected pupil
  const [theoryDateDraft, setTheoryDateDraft] = useState('');
  const [theoryPassedDraft, setTheoryPassedDraft] = useState(false);
  const [practicalDateDraft, setPracticalDateDraft] = useState('');
  const [practicalTimeDraft, setPracticalTimeDraft] = useState('10:00');
  const [practicalCentreDraft, setPracticalCentreDraft] = useState(TEST_CENTRES[0].name);
  const [practicalPassedDraft, setPracticalPassedDraft] = useState(false);

  useEffect(() => {
    if (selectedPupil) {
      const cr = selectedPupil.customRates || {};
      setCustomRateDraft({
        rate1hr: cr.rate1hr ?? '',
        rate1_5hr: cr.rate1_5hr ?? '',
        rate2hr: cr.rate2hr ?? '',
        rateBlock10: cr.rateBlock10 ?? '',
      });
      setPupilPinDraft(selectedPupil.pupilPin || '');
      setPupilPasswordResetDraft('');
      setTheoryDateDraft(selectedPupil.theoryTestDate || '');
      setTheoryPassedDraft(Boolean(selectedPupil.theoryTestPassed));
      setPracticalDateDraft(selectedPupil.practicalTestDate || '');
      setPracticalTimeDraft(selectedPupil.practicalTestTime || '10:00');
      setPracticalCentreDraft(selectedPupil.practicalTestCentre || TEST_CENTRES[0].name);
      setPracticalPassedDraft(Boolean(selectedPupil.practicalTestPassed));
    }
  }, [
    selectedPupil?.id,
    selectedPupil?.theoryTestDate,
    selectedPupil?.theoryTestPassed,
    selectedPupil?.practicalTestDate,
    selectedPupil?.practicalTestTime,
    selectedPupil?.practicalTestCentre,
    selectedPupil?.practicalTestPassed,
  ]);

  if (pupils.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-sm">
        No learner pupils have registered yet.
      </div>
    );
  }

  const pupilLessons = selectedPupil
    ? lessons.filter((l) => l.pupilId === selectedPupil.id)
    : [];

  const futureLessons = pupilLessons
    .filter((l) => !l.delivered && (l.status === 'confirmed' || l.status === 'pending'))
    .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));

  const pastLessons = pupilLessons
    .filter((l) => l.delivered || l.status === 'cancelled' || l.status === 'declined')
    .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));

  const deliveredHours = Number(
    pupilLessons
      .filter((l) => l.delivered)
      .reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0)
      .toFixed(2)
  );
  const bookedHours = Number(
    futureLessons
      .reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0)
      .toFixed(2)
  );
  const cancelledHours = Number(
    pupilLessons
      .filter((l) => l.status === 'cancelled' || l.status === 'declined')
      .reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0)
      .toFixed(2)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Confirm Pupil Account Deletion Modal */}
      {confirmDeletePupil && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Delete {confirmDeletePupil.name}’s Account?
            </h3>
            <p className="text-sm text-slate-600">
              Deleting this pupil account will permanently remove their profile and all of their
              lessons (booked, completed, and cancelled), freeing up every slot in your diary.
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
                Confirm Delete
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
            className={`w-full p-3.5 rounded-xl border text-left transition ${
              p.id === selectedPupil?.id
                ? 'bg-blue-50 border-blue-600 text-blue-950'
                : 'bg-white border-slate-200 hover:border-blue-300'
            }`}
          >
            <div className="font-extrabold text-sm">{p.name}</div>
            <div className="text-xs text-slate-500">
              {p.postcodeArea} • PIN: {p.pupilPin || '—'}
            </div>
          </button>
        ))}
      </div>

      {/* Selected Pupil Detail Profile */}
      {selectedPupil && (
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">{selectedPupil.name}</h2>
                <p className="text-xs text-slate-500">
                  {selectedPupil.email} • {selectedPupil.phone}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPupil.address} ({selectedPupil.postcodeArea})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeletePupil(selectedPupil)}
                className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Account
              </button>
            </div>

            {/* Hours Delivered / Booked / Cancelled */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-700">Hours Delivered</div>
                <div className="text-xl font-extrabold text-emerald-900">{deliveredHours} hrs</div>
              </div>
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                <div className="text-[11px] font-bold text-blue-700">Hours Booked</div>
                <div className="text-xl font-extrabold text-blue-900">{bookedHours} hrs</div>
              </div>
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                <div className="text-[11px] font-bold text-red-700">Hours Cancelled</div>
                <div className="text-xl font-extrabold text-red-900">{cancelledHours} hrs</div>
              </div>
            </div>

            {/* Future Lessons vs Past Lessons Toggle + Add Manual Lesson Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-2xl flex-1">
                <button
                  type="button"
                  onClick={() => setLessonFilter('future')}
                  className={`py-2 rounded-xl text-xs font-extrabold transition ${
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
                  className={`py-2 rounded-xl text-xs font-extrabold transition ${
                    lessonFilter === 'past'
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Past Lessons ({pastLessons.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowManualLessonForm((v) => !v)}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>{showManualLessonForm ? 'Close Manual Lesson' : 'Add Lesson Manually'}</span>
              </button>
            </div>

            {/* Manual Lesson Entry Form */}
            {showManualLessonForm && (
              <div className="p-4 rounded-2xl border border-blue-200 bg-white text-slate-900 space-y-3 shadow-sm">
                <div className="text-sm font-extrabold text-slate-900">
                  Add Manual Lesson for {selectedPupil.name}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Lesson Date
                    </label>
                    <CalendarDateInput value={manualDate} onChange={setManualDate} />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={manualStartTime}
                      onChange={(e) => setManualStartTime(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Duration
                    </label>
                    <select
                      value={manualDuration}
                      onChange={(e) => setManualDuration(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    >
                      <option value={60}>1 Hour (60 mins)</option>
                      <option value={90}>1.5 Hours (90 mins)</option>
                      <option value={120}>2 Hours (120 mins)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Lesson Status
                    </label>
                    <select
                      value={manualStatus}
                      onChange={(e) => setManualStatus(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    >
                      <option value="confirmed">Booked (Upcoming)</option>
                      <option value="delivered">Delivered (Completed)</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Instructor Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="Optional notes about this lesson..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowManualLessonForm(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onAddManualLesson({
                        pupilId: selectedPupil.id,
                        pupilName: selectedPupil.name,
                        date: normalizeDateStr(manualDate),
                        startTime: manualStartTime,
                        durationMinutes: manualDuration,
                        pickupAddress: selectedPupil.address || 'Home Address',
                        pickupArea: selectedPupil.postcodeArea || 'PO19',
                        dropoffAddress: selectedPupil.address || 'Home Address',
                        dropoffArea: selectedPupil.postcodeArea || 'PO19',
                        status: manualStatus === 'cancelled' ? 'cancelled' : 'confirmed',
                        delivered: manualStatus === 'delivered',
                        instructorNote: manualNote.trim(),
                      });
                      setManualNote('');
                      setShowManualLessonForm(false);
                    }}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                  >
                    Save Manual Lesson
                  </button>
                </div>
              </div>
            )}

            {lessonFilter === 'future' ? (
              <div className="space-y-2">
                {futureLessons.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">
                    No future lessons booked for {selectedPupil.name}.
                  </p>
                ) : (
                  futureLessons.map((l) => {
                    const isPaid =
                      l.paymentStatus === 'paid_online' || l.paymentStatus === 'paid_cash';
                    return (
                      <div
                        key={l.id}
                        className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-extrabold text-slate-900">
                          {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold ${
                              isPaid
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isPaid ? 'Paid' : 'Cash Due'}
                          </span>
                          {!isPaid && (
                            <button
                              type="button"
                              onClick={() => onUpdateLessonPaymentStatus(l, 'paid_cash')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {pastLessons.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">
                    No previous lessons recorded yet.
                  </p>
                ) : (
                  pastLessons.map((l) => {
                    const isLateOwed = l.paymentStatus === 'late_cancel_cash_owed';
                    return (
                      <div
                        key={l.id}
                        className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-extrabold text-slate-900">
                          {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                        </span>
                        <div className="flex items-center gap-2">
                          {isLateOwed && (
                            <>
                              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-bold">
                                Late Cancel Fee Owed
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateLessonPaymentStatus(l, 'paid_cash')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                              >
                                Mark Paid
                              </button>
                            </>
                          )}
                          {l.delivered ? (
                            <span className="font-extrabold text-emerald-600">Delivered</span>
                          ) : (
                            <span className="font-extrabold text-red-600">Cancelled</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Driving Licence & Physical Verification Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Driving Licence & DVLA Check Code
              </h3>
              <button
                type="button"
                onClick={async () => {
                  const nextVal = !selectedPupil.licenceVerified;
                  await onUpdateAccount(selectedPupil.id, { licenceVerified: nextVal });
                  showToast(
                    nextVal ? 'Marked driving licence as verified!' : 'Verification status cleared.'
                  );
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  selectedPupil.licenceVerified
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {selectedPupil.licenceVerified
                  ? '✓ Licence Verified'
                  : 'Mark Licence Verified'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-400 block">Driver Number</span>
                <span className="font-mono font-bold text-slate-800">
                  {selectedPupil.licenceNumber || 'Not entered'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Expiry Date</span>
                <span className="font-bold text-slate-800">
                  {selectedPupil.licenceExpiry
                    ? formatDisplayDate(selectedPupil.licenceExpiry)
                    : 'Not entered'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">DVLA Check Code</span>
                <span className="font-mono font-bold text-slate-800">
                  {selectedPupil.dvlaCheckCode || 'Not entered'}
                </span>
              </div>
            </div>
          </div>

          {/* DVSA Theory & Practical Driving Tests Card (Moved directly under Driving Licence Details) */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                DVSA Theory & Practical Driving Tests
              </h3>
              <p className="text-xs text-slate-500">
                Record {selectedPupil.name}’s Theory Test pass date and Practical Driving Test booking details.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Theory Test Box */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="text-xs font-extrabold text-slate-900">1. DVSA Theory Test</div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Theory Test Date
                  </label>
                  <CalendarDateInput
                    value={theoryDateDraft}
                    onChange={setTheoryDateDraft}
                    placeholder="Select theory test date"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!theoryDateDraft}
                    checked={theoryPassedDraft}
                    onChange={(e) => setTheoryPassedDraft(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600"
                  />
                  <span>Passed on this date</span>
                </label>
              </div>

              {/* Practical Driving Test Box */}
              <div
                className={`p-4 rounded-2xl border space-y-3 transition ${
                  theoryPassedDraft
                    ? 'border-blue-200 bg-blue-50/40'
                    : 'border-slate-200 bg-slate-100/80 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900">
                    2. DVSA Practical Driving Test
                  </span>
                  {!theoryPassedDraft && (
                    <span className="text-[11px] font-bold text-slate-500">
                      Tick Theory Passed first
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Driving Test Date
                    </label>
                    <CalendarDateInput
                      value={practicalDateDraft}
                      disabled={!theoryPassedDraft}
                      onChange={setPracticalDateDraft}
                      placeholder="Select test date"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Test Time
                    </label>
                    <input
                      type="time"
                      disabled={!theoryPassedDraft}
                      value={practicalTimeDraft}
                      onChange={(e) => setPracticalTimeDraft(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm disabled:bg-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    DVSA Test Centre
                  </label>
                  <select
                    disabled={!theoryPassedDraft}
                    value={practicalCentreDraft}
                    onChange={(e) => setPracticalCentreDraft(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm disabled:bg-slate-100"
                  >
                    {TEST_CENTRES.map((tc) => (
                      <option key={tc.id} value={tc.name}>
                        {tc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!theoryPassedDraft}
                    checked={practicalPassedDraft}
                    onChange={(e) => setPracticalPassedDraft(e.target.checked)}
                    className="w-4 h-4 rounded text-emerald-600"
                  />
                  <span>Practical Driving Test Passed</span>
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await onUpdateAccount(selectedPupil.id, {
                  theoryTestDate: normalizeDateStr(theoryDateDraft),
                  theoryTestPassed: theoryPassedDraft,
                  practicalTestDate: theoryPassedDraft
                    ? normalizeDateStr(practicalDateDraft)
                    : '',
                  practicalTestTime: theoryPassedDraft ? practicalTimeDraft : '',
                  practicalTestCentre: theoryPassedDraft ? practicalCentreDraft : '',
                  practicalTestPassed: theoryPassedDraft ? practicalPassedDraft : false,
                });
                showToast(`Saved test details for ${selectedPupil.name}!`);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Save Pupil Test Dates
            </button>
          </div>

          {/* Custom Lesson Rates for This Pupil */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Custom Lesson Rates for {selectedPupil.name}
                </h3>
                <p className="text-xs text-slate-600">
                  Leave blank to use default school rates (£{settings.rate1hr} / £{settings.rate1_5hr} / £{settings.rate2hr} / £{settings.rateBlock10}).
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const emptyRates = {
                    rate1hr: '',
                    rate1_5hr: '',
                    rate2hr: '',
                    rateBlock10: '',
                  };
                  setCustomRateDraft(emptyRates);
                  await onUpdateAccount(selectedPupil.id, { customRates: emptyRates });
                  showToast('Reset to default school rates.');
                }}
                className="text-xs font-bold text-blue-600 hover:underline"
              >
                Reset to Defaults
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">1 Hr (£)</label>
                <input
                  type="number"
                  placeholder={String(settings.rate1hr)}
                  value={customRateDraft.rate1hr}
                  onChange={(e) =>
                    setCustomRateDraft((r) => ({ ...r, rate1hr: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">1.5 Hrs (£)</label>
                <input
                  type="number"
                  placeholder={String(settings.rate1_5hr)}
                  value={customRateDraft.rate1_5hr}
                  onChange={(e) =>
                    setCustomRateDraft((r) => ({ ...r, rate1_5hr: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">2 Hrs (£)</label>
                <input
                  type="number"
                  placeholder={String(settings.rate2hr)}
                  value={customRateDraft.rate2hr}
                  onChange={(e) =>
                    setCustomRateDraft((r) => ({ ...r, rate2hr: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">10-Block (£)</label>
                <input
                  type="number"
                  placeholder={String(settings.rateBlock10)}
                  value={customRateDraft.rateBlock10}
                  onChange={(e) =>
                    setCustomRateDraft((r) => ({ ...r, rateBlock10: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await onUpdateAccount(selectedPupil.id, { customRates: customRateDraft });
                showToast(`Saved custom rates for ${selectedPupil.name}!`);
              }}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Save Pupil Rates
            </button>
          </div>

          {/* Pupil 4-Digit PIN & Password Reset Card */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Pupil 4-Digit Quick PIN & Password Reset
              </h3>
              <p className="text-xs text-slate-600">
                View or update {selectedPupil.name}’s unique 4-digit sign-in PIN, or set a temporary password if they forgot theirs.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Unique 4-Digit Sign-In PIN
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={pupilPinDraft}
                    onChange={(e) =>
                      setPupilPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="4 digits"
                    className="w-28 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono font-bold text-center"
                  />
                  <button
                    type="button"
                    onClick={() => setPupilPinDraft(generateUniquePupilPin(accounts))}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
                  >
                    New Random PIN
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (pupilPinDraft.length !== 4) {
                        showToast('PIN must be 4 digits.', 'error');
                        return;
                      }
                      const taken = accounts.some(
                        (a) =>
                          a.id !== selectedPupil.id &&
                          a.role === 'pupil' &&
                          String(a.pupilPin || '') === pupilPinDraft
                      );
                      if (taken) {
                        showToast('That PIN is already used by another pupil.', 'error');
                        return;
                      }
                      await onUpdateAccount(selectedPupil.id, { pupilPin: pupilPinDraft });
                      showToast(`Updated ${selectedPupil.name}'s PIN to ${pupilPinDraft}!`);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold"
                  >
                    Save PIN
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Reset Pupil Password
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={pupilPasswordResetDraft}
                    onChange={(e) => setPupilPasswordResetDraft(e.target.value)}
                    placeholder="New password"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (pupilPasswordResetDraft.trim().length < 4) {
                        showToast('Enter at least 4 characters.', 'error');
                        return;
                      }
                      await onUpdateAccount(selectedPupil.id, {
                        password: pupilPasswordResetDraft.trim(),
                      });
                      setPupilPasswordResetDraft('');
                      showToast(`Password reset for ${selectedPupil.name}!`);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 13. DVSA PROGRESS SYLLABUS VIEW (TESTS SHOWN FOR PUPILS ONLY; MOVED FOR INSTRUCTOR)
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
    if (isInstructor && !pupils.some((p) => p.id === selectedPupilId)) {
      setSelectedPupilId(pupils[0]?.id || '');
    }
  }, [isInstructor, pupils, selectedPupilId]);

  const targetPupil = isInstructor
    ? pupils.find((p) => p.id === selectedPupilId) || null
    : currentUser;

  const [theoryDate, setTheoryDate] = useState(targetPupil?.theoryTestDate || '');
  const [theoryPassed, setTheoryPassed] = useState(Boolean(targetPupil?.theoryTestPassed));
  const [practicalDate, setPracticalDate] = useState(targetPupil?.practicalTestDate || '');
  const [practicalTime, setPracticalTime] = useState(targetPupil?.practicalTestTime || '10:00');
  const [practicalCentre, setPracticalCentre] = useState(
    targetPupil?.practicalTestCentre || TEST_CENTRES[0].name
  );
  const [practicalPassed, setPracticalPassed] = useState(
    Boolean(targetPupil?.practicalTestPassed)
  );

  useEffect(() => {
    if (targetPupil) {
      setTheoryDate(targetPupil.theoryTestDate || '');
      setTheoryPassed(Boolean(targetPupil.theoryTestPassed));
      setPracticalDate(targetPupil.practicalTestDate || '');
      setPracticalTime(targetPupil.practicalTestTime || '10:00');
      setPracticalCentre(targetPupil.practicalTestCentre || TEST_CENTRES[0].name);
      setPracticalPassed(Boolean(targetPupil.practicalTestPassed));
    }
  }, [
    targetPupil?.id,
    targetPupil?.theoryTestDate,
    targetPupil?.theoryTestPassed,
    targetPupil?.practicalTestDate,
    targetPupil?.practicalTestTime,
    targetPupil?.practicalTestCentre,
    targetPupil?.practicalTestPassed,
  ]);

  if (!targetPupil) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-400 text-sm">
        No pupils registered yet.
      </div>
    );
  }

  const progressMap = targetPupil.progress || {};
  const theoryLockedForPupil = !isInstructor && Boolean(targetPupil.theoryTestPassed);

  return (
    <div className="space-y-6">
      {isInstructor && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Select Pupil:
          </span>
          <select
            value={selectedPupilId}
            onChange={(e) => setSelectedPupilId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold bg-white"
          >
            {pupils.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Pupil Theory & Practical Test Self-Service Card */}
      {!isInstructor && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              DVSA Theory & Practical Driving Tests
            </h2>
            <p className="text-xs text-slate-500">
              Enter your Theory Test date and tick Passed once completed to unlock Practical Driving Test booking.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Theory Test Box */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-slate-900">1. DVSA Theory Test</span>
                {theoryLockedForPupil && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                    <Lock className="w-3 h-3" /> Passed & Locked
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Theory Test Date
                </label>
                <CalendarDateInput
                  value={theoryDate}
                  disabled={theoryLockedForPupil}
                  onChange={setTheoryDate}
                  placeholder="Select theory test date"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  disabled={theoryLockedForPupil || !theoryDate}
                  checked={theoryPassed}
                  onChange={(e) => setTheoryPassed(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600"
                />
                <span>Passed on this date</span>
              </label>
            </div>

            {/* Practical Driving Test Box */}
            <div
              className={`p-4 rounded-2xl border space-y-3 transition ${
                theoryPassed
                  ? 'border-blue-200 bg-blue-50/40'
                  : 'border-slate-200 bg-slate-100/80 opacity-65'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold text-slate-900">
                  2. DVSA Practical Driving Test
                </span>
                {!theoryPassed && (
                  <span className="text-[11px] font-bold text-slate-500">
                    Pass Theory Test first to unlock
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
                    placeholder="Select driving test date"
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
              await onSaveTestsAndAutoBook({
                theoryTestDate: theoryDate,
                theoryTestPassed: theoryPassed,
                practicalTestDate: practicalDate,
                practicalTestTime: practicalTime,
                practicalTestCentre: practicalCentre,
                practicalTestPassed: practicalPassed,
              });
            }}
            className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-sm"
          >
            Save Test Details & Check Diary Availability
          </button>
        </div>
      )}

      {/* DVSA Syllabus Topics */}
      <div className="space-y-4">
        {DVSA_SYLLABUS.map((section) => (
          <div
            key={section.category}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <h3 className="text-sm font-extrabold text-slate-900">{section.category}</h3>
            <div className="divide-y divide-slate-100">
              {section.topics.map((topic) => {
                const rawLevel = Number(progressMap[topic.id]) || 0;
                const currentLevel = Math.max(0, Math.min(5, rawLevel));
                const activeMeta = PROGRESS_LEVELS[currentLevel] || PROGRESS_LEVELS[0];
                const fillPercent = currentLevel <= 1 ? 0 : ((currentLevel - 1) / 4) * 100;

                const handleSelectDot = async (dotValue) => {
                  if (!isInstructor) return;
                  const nextVal = currentLevel === dotValue ? 0 : dotValue;
                  const nextMeta = PROGRESS_LEVELS[nextVal] || PROGRESS_LEVELS[0];
                  const nextProgress = {
                    ...progressMap,
                    [topic.id]: nextVal,
                  };
                  await onUpdateAccount(targetPupil.id, { progress: nextProgress });
                  showToast(`Updated "${topic.title}" to ${nextMeta.label}`);
                };

                return (
                  <div
                    key={topic.id}
                    className="py-4 first:pt-1 last:pb-1 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{topic.title}</div>
                        <div className={`text-xs font-semibold mt-0.5 ${activeMeta.textColor}`}>
                          {activeMeta.label}
                        </div>
                      </div>
                      {isInstructor && currentLevel > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSelectDot(0)}
                          className="text-[11px] font-bold text-slate-400 hover:text-slate-600"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    {/* 5-Dot Horizontal Progress Scale */}
                    <div className="relative flex items-center justify-between pt-1 pb-2 px-1">
                      <div className="absolute left-3 right-3 h-1.5 bg-slate-200 rounded-full" />

                      {currentLevel >= 2 && (
                        <div
                          style={{ width: `calc(${fillPercent}% - 6px)` }}
                          className={`absolute left-3 h-1.5 rounded-full transition-all duration-200 ${activeMeta.lineColor}`}
                        />
                      )}

                      {[1, 2, 3, 4, 5].map((dotNum) => {
                        const isFilled = currentLevel >= dotNum;
                        const dotStage = PROGRESS_LEVELS[dotNum];
                        return (
                          <button
                            key={dotNum}
                            type="button"
                            disabled={!isInstructor}
                            title={`${dotStage.label}${isInstructor ? ' (click again to reset to Not Started)' : ''}`}
                            onClick={() => handleSelectDot(dotNum)}
                            className={`relative z-10 w-5 h-5 rounded-full transition-transform duration-150 focus:outline-none ${
                              isFilled ? activeMeta.dotColor : 'bg-slate-300'
                            } ${
                              currentLevel === dotNum
                                ? 'ring-4 ring-white shadow-md scale-110'
                                : ''
                            } ${
                              isInstructor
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
          className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${activeContact?.name || ''}...`}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm outline-none focus:border-blue-500"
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
  accounts = [],
  settings = DEFAULT_SCHOOL_SETTINGS,
  unavailability = [],
  rotaEvents = [],
  savedBiometric,
  onRegisterBiometric,
  onRemoveBiometric,
  onUpdateAccount,
  onDeleteAccount,
  onSendMessage,
  onUpdateSettings,
  onAddUnavailability,
  onRemoveUnavailability,
  onFetchRotaUrl,
  onSyncRotaFromText,
  showToast,
}) {
  const safeSettings = { ...DEFAULT_SCHOOL_SETTINGS, ...(settings || {}) };
  const safeUser = currentUser || {};

  // Pupil Driving Licence & Saved Locations State
  const [licenceNumber, setLicenceNumber] = useState(safeUser.licenceNumber || '');
  const [licenceExpiry, setLicenceExpiry] = useState(safeUser.licenceExpiry || '');
  const [dvlaCheckCode, setDvlaCheckCode] = useState(safeUser.dvlaCheckCode || '');
  const [glassesRequired, setGlassesRequired] = useState(Boolean(safeUser.glassesRequired));
  const [myPinDraft, setMyPinDraft] = useState(safeUser.pupilPin || '');
  const [myNewPasswordDraft, setMyNewPasswordDraft] = useState('');
  const [newLocLabel, setNewLocLabel] = useState('');
  const [newLocAddress, setNewLocAddress] = useState('');
  const [newLocArea, setNewLocArea] = useState(safeUser.postcodeArea || 'PO19');

  // Instructor Settings Draft
  const [localSettings, setLocalSettings] = useState(safeSettings);
  const [termsDraft, setTermsDraft] = useState(safeSettings.termsAndConditions || DEFAULT_TERMS_TEXT);
  const [rotaUrl, setRotaUrl] = useState(safeSettings.rotaUrl || '');
  const [showAppsScriptHelper, setShowAppsScriptHelper] = useState(false);

  // Multiple EmailJS Services Draft State
  const [emailServicesDraft, setEmailServicesDraft] = useState(() => {
    const existing = Array.isArray(safeSettings.emailjsServices) ? [...safeSettings.emailjsServices] : [];
    if (
      safeSettings.emailjsServiceId &&
      safeSettings.emailjsTemplateId &&
      safeSettings.emailjsPublicKey &&
      !existing.some((s) => s && s.serviceId === safeSettings.emailjsServiceId)
    ) {
      existing.unshift({
        id: 'primary_legacy',
        label: 'Primary EmailJS Service',
        serviceId: safeSettings.emailjsServiceId,
        templateId: safeSettings.emailjsTemplateId,
        publicKey: safeSettings.emailjsPublicKey,
      });
    }
    return existing;
  });
  const [newEmailLabel, setNewEmailLabel] = useState('');
  const [newEmailServiceId, setNewEmailServiceId] = useState('');
  const [newEmailTemplateId, setNewEmailTemplateId] = useState('');
  const [newEmailPublicKey, setNewEmailPublicKey] = useState('');
  const [editingEmailIdx, setEditingEmailIdx] = useState(null);
  const [editEmailDraft, setEditEmailDraft] = useState({
    label: '',
    serviceId: '',
    templateId: '',
    publicKey: '',
  });

  // Manual Diary Unavailability State (Start Date -> End Date Range)
  const [unavStartDate, setUnavStartDate] = useState(getTodayDateStr());
  const [unavEndDate, setUnavEndDate] = useState(getTodayDateStr());
  const [unavAllDay, setUnavAllDay] = useState(false);
  const [unavStart, setUnavStart] = useState('09:00');
  const [unavEnd, setUnavEnd] = useState('17:00');
  const [unavReason, setUnavReason] = useState('');

  // Sorted Unavailability List (Closest date to furthest date)
  const sortedUnavailability = useMemo(
    () =>
      (Array.isArray(unavailability) ? unavailability : [])
        .filter((u) => u && typeof u === 'object')
        .sort((a, b) => {
          const dateCmp = normalizeDateStr(a.date).localeCompare(normalizeDateStr(b.date));
          if (dateCmp !== 0) return dateCmp;
          return String(a.startTime || '00:00').localeCompare(String(b.startTime || '00:00'));
        }),
    [unavailability]
  );

  // Confirm account deletion modal
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    setLicenceNumber(safeUser.licenceNumber || '');
    setLicenceExpiry(safeUser.licenceExpiry || '');
    setDvlaCheckCode(safeUser.dvlaCheckCode || '');
    setGlassesRequired(Boolean(safeUser.glassesRequired));
    setMyPinDraft(safeUser.pupilPin || '');
  }, [safeUser.id]);

  useEffect(() => {
    setLocalSettings(safeSettings);
    setTermsDraft(safeSettings.termsAndConditions || DEFAULT_TERMS_TEXT);
    setRotaUrl(safeSettings.rotaUrl || '');
    const existing = Array.isArray(safeSettings.emailjsServices) ? [...safeSettings.emailjsServices] : [];
    if (
      safeSettings.emailjsServiceId &&
      safeSettings.emailjsTemplateId &&
      safeSettings.emailjsPublicKey &&
      !existing.some((s) => s && s.serviceId === safeSettings.emailjsServiceId)
    ) {
      existing.unshift({
        id: 'primary_legacy',
        label: 'Primary EmailJS Service',
        serviceId: safeSettings.emailjsServiceId,
        templateId: safeSettings.emailjsTemplateId,
        publicKey: safeSettings.emailjsPublicKey,
      });
    }
    setEmailServicesDraft(existing);
  }, [settings]);

  if (!currentUser) {
    return null;
  }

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
  var slotIdx = 0;
  events.forEach(function(ev) {
    var title = (ev.getTitle() || "Work Shift").trim();
    if (/\\brest\\s*day\\b/i.test(title)) {
      return; // Ignore REST DAY events so ADI lessons remain bookable
    }
    var start = ev.getStartTime();
    var end = ev.getEndTime();
    var dateStr = Utilities.formatDate(start, Session.getScriptTimeZone(), "yyyy-MM-dd");
    var startMins = start.getHours() * 60 + start.getMinutes();
    var endMins = end.getHours() * 60 + end.getMinutes();
    var docId = "gcal_" + dateStr + "_" + slotIdx++;
    var url = "https://firestore.googleapis.com/v1/projects/" + projectId + "/databases/(default)/documents/rotaEvents/" + docId;
    var payload = {
      fields: {
        id: { stringValue: docId },
        title: { stringValue: title },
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

  const lessonFeedUrl = `${window.location.origin}/api/lessons.ics`;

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
          {/* Quick Sign-In Security: Unique 4-Digit PIN, Biometrics & Password */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Quick Sign-In PIN, Biometrics & Password
              </h2>
              <p className="text-xs text-slate-500">
                Use your unique 4-digit PIN or Face ID / Fingerprint on this device for fast sign-in.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Unique 4-Digit PIN */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  <span>My Unique 4-Digit Sign-In PIN</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={myPinDraft}
                    onChange={(e) =>
                      setMyPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="4 digits"
                    className="w-28 px-3 py-2 rounded-xl border border-slate-300 bg-white text-base font-mono font-extrabold text-center tracking-widest"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (myPinDraft.length !== 4) {
                        showToast('Please enter a 4-digit PIN.', 'error');
                        return;
                      }
                      const taken = (Array.isArray(accounts) ? accounts : []).some(
                        (a) =>
                          a &&
                          a.id !== currentUser.id &&
                          a.role === 'pupil' &&
                          String(a.pupilPin || '') === myPinDraft
                      );
                      if (taken) {
                        showToast('That PIN is already taken—please choose another 4 digits.', 'error');
                        return;
                      }
                      await onUpdateAccount(currentUser.id, { pupilPin: myPinDraft });
                      showToast(`Your 4-digit sign-in PIN (${myPinDraft}) is saved!`);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    Save PIN
                  </button>
                </div>
              </div>

              {/* Biometric Face ID / Touch ID */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Fingerprint className="w-4 h-4 text-indigo-600" />
                  <span>Face ID / Touch ID / Fingerprint</span>
                </div>
                {savedBiometric && savedBiometric.userId === currentUser.id ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-700">
                      ✓ Enabled on this device
                    </span>
                    <button
                      type="button"
                      onClick={onRemoveBiometric}
                      className="px-3 py-1.5 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
                    >
                      Disable
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onRegisterBiometric}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Enable Face ID / Fingerprint Sign-In
                  </button>
                )}
              </div>
            </div>

            {/* Change Password */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
              <input
                type="password"
                value={myNewPasswordDraft}
                onChange={(e) => setMyNewPasswordDraft(e.target.value)}
                placeholder="Enter new password to update..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  if (myNewPasswordDraft.trim().length < 4) {
                    showToast('Please enter at least 4 characters.', 'error');
                    return;
                  }
                  await onUpdateAccount(currentUser.id, {
                    password: myNewPasswordDraft.trim(),
                  });
                  setMyNewPasswordDraft('');
                  showToast('Password updated!');
                }}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
              >
                Update Password
              </button>
            </div>
          </div>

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
                  const instructor = (Array.isArray(accounts) ? accounts : []).find(
                    (a) => a && a.role === 'instructor'
                  );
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
          {/* Biometric Sign-In for Instructor */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  Instructor Face ID / Touch ID Quick Sign-In
                </div>
                <div className="text-xs text-slate-500">
                  Enable device biometrics so you can unlock your instructor portal with one tap.
                </div>
              </div>
            </div>
            {savedBiometric && savedBiometric.userId === currentUser.id ? (
              <button
                type="button"
                onClick={onRemoveBiometric}
                className="px-4 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50"
              >
                Disable Biometrics
              </button>
            ) : (
              <button
                type="button"
                onClick={onRegisterBiometric}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Enable Face ID / Fingerprint
              </button>
            )}
          </div>

          {/* 1. Price Per Lesson */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Default Lesson Pricing & Working Hours
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">1 Hour (£)</label>
                <input
                  type="number"
                  value={localSettings.rate1hr}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rate1hr: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">1.5 Hours (£)</label>
                <input
                  type="number"
                  value={localSettings.rate1_5hr}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rate1_5hr: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">2 Hours (£)</label>
                <input
                  type="number"
                  value={localSettings.rate2hr}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rate2hr: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  10-Lesson Block (£)
                </label>
                <input
                  type="number"
                  value={localSettings.rateBlock10}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, rateBlock10: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  First Lesson Start Time
                </label>
                <input
                  type="time"
                  value={localSettings.workStart}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, workStart: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Last Lesson Start Time
                </label>
                <input
                  type="time"
                  value={localSettings.workEnd}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, workEnd: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Instructor Sign-Up Code
                </label>
                <input
                  type="text"
                  value={localSettings.instructorAccessCode ?? 'LTPWU-ADI'}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, instructorAccessCode: e.target.value }))
                  }
                  placeholder="LTPWU-ADI"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono"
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

          {/* 1a. Stripe Online Payments Setup */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Stripe Online Payments (Card / Apple Pay / Google Pay)
              </h2>
              <p className="text-xs text-slate-600">
                When <code>STRIPE_SECRET_KEY</code> is added in Vercel Environment Variables, pupils are automatically sent to Stripe Checkout for the exact lesson price. Optionally paste static Stripe Payment Links below as a backup.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1-Hour Payment Link (Optional)
                </label>
                <input
                  type="url"
                  value={localSettings.stripePaymentLink1hr || ''}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, stripePaymentLink1hr: e.target.value }))
                  }
                  placeholder="https://buy.stripe.com/..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1.5-Hour Payment Link (Optional)
                </label>
                <input
                  type="url"
                  value={localSettings.stripePaymentLink1_5hr || ''}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, stripePaymentLink1_5hr: e.target.value }))
                  }
                  placeholder="https://buy.stripe.com/..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  2-Hour Payment Link (Optional)
                </label>
                <input
                  type="url"
                  value={localSettings.stripePaymentLink2hr || ''}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, stripePaymentLink2hr: e.target.value }))
                  }
                  placeholder="https://buy.stripe.com/..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  10-Lesson Block Payment Link (Optional)
                </label>
                <input
                  type="url"
                  value={localSettings.stripePaymentLinkBlock10 || ''}
                  onChange={(e) =>
                    setLocalSettings((s) => ({ ...s, stripePaymentLinkBlock10: e.target.value }))
                  }
                  placeholder="https://buy.stripe.com/..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings(localSettings)}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Save Stripe Payment Settings
            </button>
          </div>

          {/* 1b. Live Google Calendar Sync Feed for Booked Lessons */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Sync Lessons to Your Google Calendar
              </h2>
              <p className="text-xs text-slate-600">
                Copy this live calendar feed link and add it to Google Calendar (
                <strong>Other calendars + → From URL</strong>). Booked, rescheduled, and cancelled lessons update automatically.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={lessonFeedUrl}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(lessonFeedUrl);
                  showToast('Calendar feed URL copied to clipboard!');
                }}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap"
              >
                Copy Link
              </button>
            </div>
          </div>

          {/* 2. Work Rota & External Calendar Sync (.ics + Google Apps Script Auto-Sync) */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Work Rota & External Calendar Sync (.ics)
              </h2>
              <p className="text-xs text-slate-600">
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
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!rotaUrl.trim()) return;
                  try {
                    const text = await onFetchRotaUrl(rotaUrl.trim());
                    await onSyncRotaFromText(text, rotaUrl.trim());
                  } catch {
                    showToast(
                      'Could not fetch that calendar URL. Make sure "Make the calendar publicly accessible" is enabled, or upload the .ics file below.',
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
              <label className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold cursor-pointer inline-flex items-center gap-2">
                <Upload className="w-4 h-4 text-blue-600" />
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
              <div className="rounded-2xl border border-blue-200 bg-white p-4 space-y-3 text-xs text-slate-900">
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
                <pre className="p-3.5 rounded-xl bg-white border border-slate-300 text-slate-900 text-[11px] overflow-x-auto">
                  {appsScriptSnippet}
                </pre>
              </div>
            )}
          </div>

          {/* 3. Manual Diary Unavailability (Start Date -> End Date Range + 1hr Buffer) */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Block Out Holidays / Appointments
              </h2>
              <p className="text-xs text-slate-600">
                Choose a Start Date and End Date to block out a single day or an entire holiday range. Timed appointments automatically block <strong>1 hour before</strong> and <strong>1 hour after</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
                <CalendarDateInput
                  value={unavStartDate}
                  onChange={(newStart) => {
                    setUnavStartDate(newStart);
                    if (!unavEndDate || unavEndDate < newStart) {
                      setUnavEndDate(newStart);
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">End Date</label>
                <CalendarDateInput
                  value={unavEndDate}
                  minDate={unavStartDate}
                  onChange={setUnavEndDate}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason</label>
                <input
                  type="text"
                  value={unavReason}
                  onChange={(e) => setUnavReason(e.target.value)}
                  placeholder="e.g. Holiday / Dentist"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!unavAllDay && (
                  <>
                    <input
                      type="time"
                      value={unavStart}
                      onChange={(e) => setUnavStart(e.target.value)}
                      className="px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                    />
                    <input
                      type="time"
                      value={unavEnd}
                      onChange={(e) => setUnavEnd(e.target.value)}
                      className="px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                    />
                  </>
                )}
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={unavAllDay}
                    onChange={(e) => setUnavAllDay(e.target.checked)}
                  />
                  All Day
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await onAddUnavailability({
                  startDate: unavStartDate,
                  endDate: unavEndDate || unavStartDate,
                  allDay: unavAllDay,
                  startTime: unavStart,
                  endTime: unavEnd,
                  reason: unavReason || 'Unavailable',
                });
                setUnavReason('');
              }}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Block Time Off
            </button>

            {sortedUnavailability.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Scheduled Time Off (Closest to Furthest • +1hr Buffer on Timed Blocks)
                </div>
                {sortedUnavailability.map((u) => {
                  const sMins = u.allDay ? 0 : timeToMinutes(u.startTime || '09:00');
                  const eMins = u.allDay ? 24 * 60 : timeToMinutes(u.endTime || '17:00');
                  return (
                    <div
                      key={u.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white text-slate-900 flex items-center justify-between text-xs"
                    >
                      <span>
                        <strong>{formatDisplayDate(u.date)}:</strong> {u.reason} (
                        {u.allDay
                          ? 'All Day'
                          : `${u.startTime} – ${u.endTime} • Blocked ${minutesToTime(
                              Math.max(0, sMins - 60)
                            )} – ${minutesToTime(Math.min(24 * 60, eMins + 60))}`}
                        )
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveUnavailability(u.id)}
                        className="text-red-600 font-bold hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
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
                  Shown to new pupils during onboarding. Edit anytime below.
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
              className="w-full p-4 rounded-2xl border border-slate-300 bg-white text-slate-900 text-xs leading-relaxed outline-none focus:border-blue-500"
            />

            <button
              type="button"
              onClick={() => onUpdateSettings({ termsAndConditions: termsDraft })}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              Save Terms & Conditions
            </button>
          </div>

          {/* 5. Multiple EmailJS Notifications Configuration */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                EmailJS Message & Password Reset Services (Multiple Supported)
              </h2>
              <p className="text-xs text-slate-500">
                Add one or more EmailJS services. The portal automatically rotates and fails over between all active services.
              </p>
            </div>

            {emailServicesDraft.length > 0 && (
              <div className="space-y-2">
                {emailServicesDraft.map((svc, idx) => (
                  <div
                    key={svc.id || idx}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs"
                  >
                    {editingEmailIdx === idx ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          <input
                            type="text"
                            value={editEmailDraft.label}
                            onChange={(e) =>
                              setEditEmailDraft((d) => ({ ...d, label: e.target.value }))
                            }
                            placeholder="Label"
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                          />
                          <input
                            type="text"
                            value={editEmailDraft.serviceId}
                            onChange={(e) =>
                              setEditEmailDraft((d) => ({ ...d, serviceId: e.target.value }))
                            }
                            placeholder="Service ID"
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={editEmailDraft.templateId}
                            onChange={(e) =>
                              setEditEmailDraft((d) => ({ ...d, templateId: e.target.value }))
                            }
                            placeholder="Template ID"
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
                          />
                          <input
                            type="text"
                            value={editEmailDraft.publicKey}
                            onChange={(e) =>
                              setEditEmailDraft((d) => ({ ...d, publicKey: e.target.value }))
                            }
                            placeholder="Public Key"
                            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingEmailIdx(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !editEmailDraft.serviceId.trim() ||
                                !editEmailDraft.templateId.trim() ||
                                !editEmailDraft.publicKey.trim()
                              ) {
                                showToast(
                                  'Service ID, Template ID, and Public Key are required.',
                                  'error'
                                );
                                return;
                              }
                              const updated = emailServicesDraft.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      label:
                                        editEmailDraft.label.trim() ||
                                        `EmailJS Service #${idx + 1}`,
                                      serviceId: editEmailDraft.serviceId.trim(),
                                      templateId: editEmailDraft.templateId.trim(),
                                      publicKey: editEmailDraft.publicKey.trim(),
                                    }
                                  : item
                              );
                              setEmailServicesDraft(updated);
                              setEditingEmailIdx(null);
                              const first = updated[0] || {};
                              await onUpdateSettings({
                                emailjsServices: updated,
                                emailjsServiceId: first.serviceId || '',
                                emailjsTemplateId: first.templateId || '',
                                emailjsPublicKey: first.publicKey || '',
                              });
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                          >
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-slate-900">
                            {svc.label || `EmailJS Service #${idx + 1}`}
                          </div>
                          <div className="text-slate-600 font-mono mt-0.5">
                            Service: {svc.serviceId} • Template: {svc.templateId} • Key: {svc.publicKey}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 self-start sm:self-center">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEmailIdx(idx);
                              setEditEmailDraft({
                                label: svc.label || `EmailJS Service #${idx + 1}`,
                                serviceId: svc.serviceId || '',
                                templateId: svc.templateId || '',
                                publicKey: svc.publicKey || '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 font-bold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = emailServicesDraft.filter((_, i) => i !== idx);
                              setEmailServicesDraft(updated);
                              if (editingEmailIdx === idx) setEditingEmailIdx(null);
                              const first = updated[0] || {};
                              await onUpdateSettings({
                                emailjsServices: updated,
                                emailjsServiceId: first.serviceId || '',
                                emailjsTemplateId: first.templateId || '',
                                emailjsPublicKey: first.publicKey || '',
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-bold"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={newEmailLabel}
                onChange={(e) => setNewEmailLabel(e.target.value)}
                placeholder="Label (e.g. Gmail Backup 2)"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <input
                type="text"
                value={newEmailServiceId}
                onChange={(e) => setNewEmailServiceId(e.target.value)}
                placeholder="EmailJS Service ID"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <input
                type="text"
                value={newEmailTemplateId}
                onChange={(e) => setNewEmailTemplateId(e.target.value)}
                placeholder="EmailJS Template ID"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <input
                type="text"
                value={newEmailPublicKey}
                onChange={(e) => setNewEmailPublicKey(e.target.value)}
                placeholder="EmailJS Public Key"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={async () => {
                if (
                  !newEmailServiceId.trim() ||
                  !newEmailTemplateId.trim() ||
                  !newEmailPublicKey.trim()
                ) {
                  showToast('Please fill in Service ID, Template ID, and Public Key.', 'error');
                  return;
                }
                const nextList = [
                  ...emailServicesDraft,
                  {
                    id: `ejs_${Date.now()}`,
                    label: newEmailLabel.trim() || `EmailJS Service #${emailServicesDraft.length + 1}`,
                    serviceId: newEmailServiceId.trim(),
                    templateId: newEmailTemplateId.trim(),
                    publicKey: newEmailPublicKey.trim(),
                  },
                ];
                setEmailServicesDraft(nextList);
                setNewEmailLabel('');
                setNewEmailServiceId('');
                setNewEmailTemplateId('');
                setNewEmailPublicKey('');
                const first = nextList[0];
                await onUpdateSettings({
                  emailjsServices: nextList,
                  emailjsServiceId: first.serviceId,
                  emailjsTemplateId: first.templateId,
                  emailjsPublicKey: first.publicKey,
                });
              }}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              + Add & Save EmailJS Service
            </button>
          </div>

          {/* 6. Manage Instructor Accounts */}
          <div className="bg-white text-slate-900 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-extrabold text-slate-900">
              Instructor Accounts Management
            </h2>
            <div className="space-y-2">
              {(Array.isArray(accounts) ? accounts : [])
                .filter((a) => a && a.role === 'instructor')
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