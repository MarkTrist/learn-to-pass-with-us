import React, { useState, useEffect, useMemo } from 'react';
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
  addDoc,
} from 'firebase/firestore';

// ---------------------------------------------------------------------------
// 1. SAFE ENVIRONMENT & FIREBASE INITIALIZATION
// ---------------------------------------------------------------------------
const getEnvVar = (key, fallback = '') => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
      return import.meta.env[key];
    }
  } catch (_) {}
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      return process.env[key];
    }
  } catch (_) {}
  return fallback;
};

const firebaseConfig = {
  apiKey: getEnvVar('VITE_FIREBASE_API_KEY', 'AIzaSyDummyKeyForLearnToPassWithUs'),
  authDomain: getEnvVar('VITE_FIREBASE_AUTH_DOMAIN', 'learn-2-pass-with-us.firebaseapp.com'),
  projectId: getEnvVar('VITE_FIREBASE_PROJECT_ID', 'learn-2-pass-with-us'),
  storageBucket: getEnvVar('VITE_FIREBASE_STORAGE_BUCKET', 'learn-2-pass-with-us.appspot.com'),
  messagingSenderId: getEnvVar('VITE_FIREBASE_MESSAGING_SENDER_ID', '123456789012'),
  appId: getEnvVar('VITE_FIREBASE_APP_ID', '1:123456789012:web:abcdef123456'),
};

const hasRealFirebaseConfig =
  Boolean(firebaseConfig.apiKey) &&
  firebaseConfig.apiKey !== 'AIzaSyDummyKeyForLearnToPassWithUs';

let appInstance = null;
let authInstance = null;
let dbInstance = null;

if (hasRealFirebaseConfig) {
  try {
    appInstance = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
  } catch (err) {
    console.warn('Firebase initialization warning:', err);
  }
}

const INSTRUCTOR_ACCESS_CODE = 'EN56WXA';
const SCHOOL_NAME = 'Learn To Pass With Us';
const CAR_DETAILS = 'Black Volkswagen Golf Mk5 GTI (Manual 6-Speed • EN56 WXA)';

const DEFAULT_TERMS_AND_CONDITIONS = `LEARN TO PASS WITH US — PUPIL TERMS & CONDITIONS

1. PROVISIONAL LICENCE & EYESIGHT
• You must hold a valid UK Provisional (or Full) Driving Licence and present it for inspection at your first lesson, along with a DVLA check code if requested.
• You must be able to read a standard UK number plate from 20 metres (with glasses or contact lenses if worn).

2. LESSON CANCELLATIONS & RESCHEDULING
• A minimum of 48 hours' notice is required to cancel or reschedule a booked lesson without charge.
• Lessons cancelled with less than 48 hours' notice may still be charged at the standard lesson rate unless exceptional circumstances apply.

3. PUNCTUALITY & PICK-UP / DROP-OFF
• Please be ready at your confirmed pick-up location 5 minutes before your lesson start time.
• The instructor will wait up to 15 minutes from the scheduled start time; after 15 minutes, the lesson may be treated as a late cancellation.

4. FITNESS TO DRIVE
• You must not drive under the influence of alcohol, illegal substances, or any medication that impairs your ability to drive safely.

5. PRACTICAL DRIVING TESTS
• Use of the school vehicle (Black VW Golf Mk5 GTI • EN56 WXA) for a DVSA Practical Driving Test is subject to instructor approval and reaching a safe, test-ready standard.

6. DATA & CALENDAR SYNC
• Your contact details, pick-up/drop-off addresses, and DVSA syllabus progress are stored securely to manage your lessons and send 24-hour reminders.`;

// ---------------------------------------------------------------------------
// 2. WEST SUSSEX POSTCODE AREAS, TEST CENTRES & TRAVEL MATRIX
// ---------------------------------------------------------------------------
const POSTCODE_AREAS = [
  { code: 'PO19', label: 'PO19 — Chichester North / City Centre', driveMinutesFromBase: 5 },
  { code: 'PO20', label: 'PO20 — Chichester South / Selsey / Witterings', driveMinutesFromBase: 15 },
  { code: 'PO18', label: 'PO18 — Bosham / Lavant / Boxgrove', driveMinutesFromBase: 10 },
  { code: 'PO21', label: 'PO21 — Bognor Regis West / Aldwick / Pagham', driveMinutesFromBase: 15 },
  { code: 'PO22', label: 'PO22 — Bognor Regis East / Felpham / Barnham', driveMinutesFromBase: 20 },
  { code: 'BN18', label: 'BN18 — Arundel / Yapton / Walberton', driveMinutesFromBase: 20 },
  { code: 'BN17', label: 'BN17 — Littlehampton / Wick / Rustington', driveMinutesFromBase: 25 },
  { code: 'PO10', label: 'PO10 — Emsworth / Southbourne / Westbourne', driveMinutesFromBase: 15 },
  { code: 'PO9', label: 'PO9 — Havant / Rowland’s Castle', driveMinutesFromBase: 20 },
  { code: 'PO1-PO6', label: 'PO1–PO6 — Portsmouth / Cosham / Hilsea Test Centre', driveMinutesFromBase: 30 },
];

const DVSA_TEST_CENTRES = [
  { id: 'chichester', name: 'Chichester Driving Test Centre', areaCode: 'PO19' },
  { id: 'portsmouth', name: 'Portsmouth (Hilsea) Driving Test Centre', areaCode: 'PO1-PO6' },
  { id: 'worthing', name: 'Worthing (Lancing) Driving Test Centre', areaCode: 'BN17' },
  { id: 'burgess_hill', name: 'Burgess Hill Driving Test Centre', areaCode: 'BN18' },
];

const estimateTravelMinutes = (areaA, areaB) => {
  if (!areaA || !areaB || areaA === areaB) return 10;
  const infoA = POSTCODE_AREAS.find((p) => p.code === areaA);
  const infoB = POSTCODE_AREAS.find((p) => p.code === areaB);
  if (!infoA || !infoB) return 15;
  return Math.min(
    45,
    Math.max(10, Math.abs(infoA.driveMinutesFromBase - infoB.driveMinutesFromBase) + 10)
  );
};

// ---------------------------------------------------------------------------
// 3. DVSA 27-TOPIC SYLLABUS
// ---------------------------------------------------------------------------
const DVSA_SYLLABUS_TOPICS = [
  { id: 't1', category: '1. Basics & Controls', title: 'Cockpit Drill & Controls' },
  { id: 't2', category: '1. Basics & Controls', title: 'Moving Off & Stopping Safely' },
  { id: 't3', category: '1. Basics & Controls', title: 'Clutch Control & Gear Changing' },
  { id: 't4', category: '1. Basics & Controls', title: 'Steering & Road Positioning' },
  { id: 't5', category: '1. Basics & Controls', title: 'Mirrors — Signal — Manoeuvre (MSM)' },
  { id: 't6', category: '2. Junctions & Roundabouts', title: 'Approaching & Emerging at T-Junctions' },
  { id: 't7', category: '2. Junctions & Roundabouts', title: 'Crossroads & Box Junctions' },
  { id: 't8', category: '2. Junctions & Roundabouts', title: 'Mini Roundabouts' },
  { id: 't9', category: '2. Junctions & Roundabouts', title: 'Multi-Lane & Spiral Roundabouts' },
  { id: 't10', category: '2. Junctions & Roundabouts', title: 'Pedestrian Crossings & Traffic Lights' },
  { id: 't11', category: '3. Manoeuvres', title: 'Parallel Parking (Reverse)' },
  { id: 't12', category: '3. Manoeuvres', title: 'Forward Bay Parking' },
  { id: 't13', category: '3. Manoeuvres', title: 'Reverse Bay Parking' },
  { id: 't14', category: '3. Manoeuvres', title: 'Pulling Up on the Right & Reversing' },
  { id: 't15', category: '3. Manoeuvres', title: 'Emergency Stop Procedure' },
  { id: 't16', category: '4. Road Types & Speed', title: 'Meeting Traffic & Clearance' },
  { id: 't17', category: '4. Road Types & Speed', title: 'Anticipation & Hazard Perception' },
  { id: 't18', category: '4. Road Types & Speed', title: 'Country Roads & Bends' },
  { id: 't19', category: '4. Road Types & Speed', title: 'Dual Carriageways (A27) & Slip Roads' },
  { id: 't20', category: '4. Road Types & Speed', title: 'One-Way Streets & Bus Lanes' },
  { id: 't21', category: '5. Test Readiness', title: 'Night & All-Weather Driving' },
  { id: 't22', category: '5. Test Readiness', title: 'Independent Driving (Sat-Nav)' },
  { id: 't23', category: '5. Test Readiness', title: 'Independent Driving (Traffic Signs)' },
  { id: 't24', category: '5. Test Readiness', title: 'Show Me, Tell Me Safety Questions' },
  { id: 't25', category: '5. Test Readiness', title: 'Chichester / Portsmouth Test Routes' },
  { id: 't26', category: '5. Test Readiness', title: 'Mock Driving Test 1' },
  { id: 't27', category: '5. Test Readiness', title: 'Mock Driving Test 2 (Test Ready)' },
];

const STATUS_CYCLE = ['not_started', 'introduced', 'prompted', 'independent'];
const STATUS_META = {
  not_started: { label: 'Not Started', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
  introduced: { label: 'Introduced', badge: 'bg-amber-100 text-amber-800 border-amber-300' },
  prompted: { label: 'Prompted', badge: 'bg-sky-100 text-sky-800 border-sky-300' },
  independent: { label: 'Independent', badge: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
};

// ---------------------------------------------------------------------------
// 4. DATE, TIME, PRICING, ICS PARSER & SLOT AVAILABILITY HELPERS
// ---------------------------------------------------------------------------
const normalizeDateStr = (raw) => {
  if (!raw) return '';
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getTodayDateStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
};

const addDaysToDateStr = (dateStr, daysToAdd) => {
  const norm = normalizeDateStr(dateStr);
  if (!norm) return '';
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(y, m - 1, d + daysToAdd);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
};

const timeToMinutes = (hhmm) => {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
};

const minutesToTime = (totalMins) => {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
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

const formatShortUKDate = (dateStr) => {
  const norm = normalizeDateStr(dateStr);
  if (!norm) return '';
  const [y, m, d] = norm.split('-').map(Number);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
};

const formatHoursLabel = (hrs) => {
  const rounded = Math.round((Number(hrs) || 0) * 10) / 10;
  return `${rounded} hr${rounded === 1 ? '' : 's'}`;
};

const getEffectiveRatesForPupil = (pupil, settings = {}) => {
  const custom = pupil?.customRates || {};
  return {
    rate1h:
      custom.rate1h !== undefined && custom.rate1h !== ''
        ? Number(custom.rate1h)
        : Number(settings.rate1h ?? 38),
    rate1_5h:
      custom.rate1_5h !== undefined && custom.rate1_5h !== ''
        ? Number(custom.rate1_5h)
        : Number(settings.rate1_5h ?? 57),
    rate2h:
      custom.rate2h !== undefined && custom.rate2h !== ''
        ? Number(custom.rate2h)
        : Number(settings.rate2h ?? 75),
    rateBlock10:
      custom.rateBlock10 !== undefined && custom.rateBlock10 !== ''
        ? Number(custom.rateBlock10)
        : Number(settings.rateBlock10 ?? 360),
  };
};

const getLessonPrice = (lesson, settings = {}, pupil = null) => {
  if (typeof lesson.price === 'number' && !Number.isNaN(lesson.price)) {
    return lesson.price;
  }
  const rates = getEffectiveRatesForPupil(pupil, settings);
  const dur = Number(lesson.durationMinutes) || 60;
  if (lesson.isBlockBooking && dur === 60) {
    return rates.rateBlock10 / 10;
  }
  if (dur === 60) return rates.rate1h;
  if (dur === 90) return rates.rate1_5h;
  if (dur === 120) return rates.rate2h;
  return Math.round((dur / 60) * rates.rate1h * 100) / 100;
};

// ---------------------------------------------------------------------------
// 5. CUSTOM CALENDAR DATE INPUT COMPONENT (WITH POPUP MINI CALENDAR)
// ---------------------------------------------------------------------------
function CalendarDateInput({ value, onChange, minDate, placeholder = 'Select date...', allowClear = false }) {
  const [open, setOpen] = useState(false);
  const normVal = normalizeDateStr(value);
  const [viewMonth, setViewMonth] = useState(() => {
    const base = normVal || normalizeDateStr(minDate) || getTodayDateStr();
    const [y, m] = base.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1);
  });

  useEffect(() => {
    if (normVal) {
      const [y, m] = normVal.split('-').map(Number);
      setViewMonth(new Date(y, m - 1, 1));
    }
  }, [normVal]);

  const daysGrid = useMemo(() => {
    const y = viewMonth.getFullYear();
    const m = viewMonth.getMonth();
    const first = new Date(y, m, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(y, m, 1 - offset);
    const arr = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      arr.push({
        dObj: d,
        dStr,
        inMonth: d.getMonth() === m,
        disabled: Boolean(minDate && dStr < normalizeDateStr(minDate)),
      });
    }
    return arr;
  }, [viewMonth, minDate]);

  return (
    <div className="relative">
      <div className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex-1 text-left font-medium truncate"
        >
          {normVal ? (
            formatShortUKDate(normVal)
          ) : (
            <span className="text-slate-400">{placeholder}</span>
          )}
        </button>

        <div className="flex items-center gap-1.5 ml-2">
          {allowClear && normVal && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              title="Clear date"
              className="text-xs text-slate-400 hover:text-red-600 font-bold px-1"
            >
              ×
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            title="Open Calendar"
            className="text-slate-600 hover:text-emerald-600 p-0.5"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute left-0 mt-1.5 z-40 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
              }
              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-xs font-bold"
            >
              ‹
            </button>
            <span className="text-xs font-extrabold text-slate-900">
              {viewMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
              }
              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-xs font-bold"
            >
              ›
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {daysGrid.map(({ dObj, dStr, inMonth, disabled }) => {
              const isSelected = dStr === normVal;
              return (
                <button
                  key={dStr}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(dStr);
                    setOpen(false);
                  }}
                  className={`h-7 rounded-lg text-xs font-semibold transition-colors ${
                    disabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : isSelected
                      ? 'bg-emerald-600 text-white font-bold'
                      : inMonth
                      ? 'text-slate-800 hover:bg-emerald-50'
                      : 'text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  {dObj.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. ICS PARSER & SLOT AVAILABILITY ENGINE (30-MIN DRIVE + 10-MIN NOTES BUFFER)
// ---------------------------------------------------------------------------
const parseICSTimestamp = (val) => {
  if (!val) return null;
  const clean = val.trim();
  if (/^\d{8}$/.test(clean)) {
    const y = parseInt(clean.slice(0, 4), 10);
    const m = parseInt(clean.slice(4, 6), 10) - 1;
    const d = parseInt(clean.slice(6, 8), 10);
    return { date: new Date(y, m, d, 0, 0, 0), isAllDay: true };
  }
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (match) {
    const [, ys, ms, ds, hs, mins, secs, z] = match;
    if (z === 'Z') {
      return {
        date: new Date(Date.UTC(+ys, +ms - 1, +ds, +hs, +mins, +secs)),
        isAllDay: false,
      };
    }
    return {
      date: new Date(+ys, +ms - 1, +ds, +hs, +mins, +secs),
      isAllDay: false,
    };
  }
  return null;
};

const parseICSFeedEvents = (icsText) => {
  if (!icsText || typeof icsText !== 'string') return [];
  const unfolded = icsText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const rawEvents = [];
  let current = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {};
    } else if (line === 'END:VEVENT' && current) {
      rawEvents.push(current);
      current = null;
    } else if (current) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > -1) {
        const keyPart = line.slice(0, colonIdx).split(';')[0].toUpperCase();
        const valuePart = line.slice(colonIdx + 1).trim();
        current[keyPart] = valuePart;
      }
    }
  }

  const expanded = [];
  rawEvents.forEach((ev, idx) => {
    const startParsed = parseICSTimestamp(ev.DTSTART);
    if (!startParsed) return;
    const endParsed = parseICSTimestamp(ev.DTEND);
    const summary = (ev.SUMMARY || 'Work Rota Shift').replace(/\\,/g, ',').replace(/\\n/g, ' ');

    if (startParsed.isAllDay) {
      const sDate = startParsed.date;
      const eDate = endParsed ? endParsed.date : new Date(sDate.getTime() + 86400000);
      const cursor = new Date(sDate);
      let guard = 0;
      while (cursor < eDate && guard < 60) {
        const dStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
          cursor.getDate()
        ).padStart(2, '0')}`;
        expanded.push({
          id: `ics-${idx}-${dStr}`,
          date: dStr,
          startTime: '00:00',
          endTime: '23:59',
          allDay: true,
          title: summary,
        });
        cursor.setDate(cursor.getDate() + 1);
        guard++;
      }
      if (guard === 0) {
        const dStr = `${sDate.getFullYear()}-${String(sDate.getMonth() + 1).padStart(2, '0')}-${String(
          sDate.getDate()
        ).padStart(2, '0')}`;
        expanded.push({
          id: `ics-${idx}-${dStr}`,
          date: dStr,
          startTime: '00:00',
          endTime: '23:59',
          allDay: true,
          title: summary,
        });
      }
      return;
    }

    const startDt = startParsed.date;
    const endDt =
      endParsed && endParsed.date > startDt
        ? endParsed.date
        : new Date(startDt.getTime() + 60 * 60000);

    let cursor = new Date(startDt);
    let safety = 0;
    while (cursor < endDt && safety < 14) {
      const dayStart = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate(), 0, 0, 0);
      const nextDayStart = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1, 0, 0, 0);
      const segStart = cursor > dayStart ? cursor : dayStart;
      const segEnd = endDt < nextDayStart ? endDt : nextDayStart;

      const dStr = `${dayStart.getFullYear()}-${String(dayStart.getMonth() + 1).padStart(2, '0')}-${String(
        dayStart.getDate()
      ).padStart(2, '0')}`;
      const stStr = `${String(segStart.getHours()).padStart(2, '0')}:${String(
        segStart.getMinutes()
      ).padStart(2, '0')}`;
      const etMins =
        segEnd.getTime() === nextDayStart.getTime()
          ? 24 * 60
          : segEnd.getHours() * 60 + segEnd.getMinutes();

      if (etMins > timeToMinutes(stStr)) {
        expanded.push({
          id: `ics-${idx}-${dStr}-${safety}`,
          date: dStr,
          startTime: stStr,
          endTime: minutesToTime(etMins),
          allDay: false,
          title: summary,
        });
      }
      cursor = nextDayStart;
      safety++;
    }
  });

  return expanded;
};

const computeSlotAvailability = ({
  date,
  durationMinutes = 60,
  pickupArea = 'PO19',
  dropoffArea = 'PO19',
  lessons = [],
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

  const blockedIntervals = [];

  // 1. Existing confirmed & pending lessons (10 mins post-lesson notes + travel between drop-off and next pick-up)
  const sameDayLessons = lessons.filter(
    (l) =>
      normalizeDateStr(l.date) === targetDate &&
      l.id !== ignoreLessonId &&
      l.status !== 'cancelled' &&
      l.status !== 'declined'
  );

  sameDayLessons.forEach((lesson) => {
    const lStart = timeToMinutes(lesson.startTime);
    const lEnd = lStart + (Number(lesson.durationMinutes) || 60);
    const prevDropoff = lesson.dropoffArea || lesson.pickupArea || 'PO19';
    const nextPickup = lesson.pickupArea || 'PO19';

    const driveFromNewDropoffToExistingPickup = estimateTravelMinutes(dropoffArea, nextPickup);
    const driveFromExistingDropoffToNewPickup = estimateTravelMinutes(prevDropoff, pickupArea);

    blockedIntervals.push({
      start: Math.max(0, lStart - (NOTES_WRAPUP_MINUTES + driveFromNewDropoffToExistingPickup)),
      end: Math.min(24 * 60, lEnd + NOTES_WRAPUP_MINUTES + driveFromExistingDropoffToNewPickup),
      reason: 'Booked Lesson + 10m Notes & Travel',
    });
  });

  // 2. Manual Unavailability blocks
  unavailability.forEach((block) => {
    if (normalizeDateStr(block.date) !== targetDate) return;
    if (block.allDay) {
      blockedIntervals.push({ start: 0, end: 24 * 60, reason: block.reason || 'Unavailable' });
    } else {
      blockedIntervals.push({
        start: timeToMinutes(block.startTime || '00:00'),
        end: timeToMinutes(block.endTime || '23:59'),
        reason: block.reason || 'Unavailable',
      });
    }
  });

  // 3. Imported Work Rota shifts (1h before & 1h after)
  rotaEvents.forEach((ev) => {
    if (normalizeDateStr(ev.date) !== targetDate) return;
    if (ev.allDay) {
      blockedIntervals.push({ start: 0, end: 24 * 60, reason: ev.title || 'Work Shift' });
    } else {
      const s = timeToMinutes(ev.startTime || '00:00');
      const e = timeToMinutes(ev.endTime || '23:59');
      blockedIntervals.push({
        start: Math.max(0, s - 60),
        end: Math.min(24 * 60, e + 60),
        reason: ev.title || 'Work Shift (+1h buffer)',
      });
    }
  });

  const [yy, mm, dd] = targetDate.split('-').map(Number);
  const prevDt = new Date(yy, mm - 1, dd - 1);
  const prevDateStr = `${prevDt.getFullYear()}-${String(prevDt.getMonth() + 1).padStart(2, '0')}-${String(
    prevDt.getDate()
  ).padStart(2, '0')}`;
  rotaEvents.forEach((ev) => {
    if (normalizeDateStr(ev.date) !== prevDateStr || ev.allDay) return;
    const e = timeToMinutes(ev.endTime || '00:00');
    if (e > 23 * 60) {
      const spillover = e + 60 - 24 * 60;
      if (spillover > 0) {
        blockedIntervals.push({ start: 0, end: spillover, reason: 'Post-shift buffer' });
      }
    }
  });

  const slots = [];
  const now = new Date();
  const todayStr = getTodayDateStr();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  for (let startMin = firstStart; startMin <= lastStart; startMin += 30) {
    const endMin = startMin + durationMinutes;
    const startTime = minutesToTime(startMin);
    const endTime = minutesToTime(endMin);

    let available = true;
    let conflictReason = '';

    if (targetDate === todayStr && startMin <= nowMinutes + 30) {
      available = false;
      conflictReason = 'Time passed';
    }

    // Check 30-minute drive radius from immediately preceding lesson's drop-off point
    if (available && sameDayLessons.length > 0) {
      const priorLessons = sameDayLessons
        .filter((l) => timeToMinutes(l.startTime) + (Number(l.durationMinutes) || 60) <= startMin)
        .sort((a, b) => timeToMinutes(b.startTime) - timeToMinutes(a.startTime));
      if (priorLessons.length > 0) {
        const lastDropoff = priorLessons[0].dropoffArea || priorLessons[0].pickupArea || 'PO19';
        const driveMins = estimateTravelMinutes(lastDropoff, pickupArea);
        if (driveMins > 30) {
          available = false;
          conflictReason = `Pick-up is ${driveMins} mins from previous drop-off (max 30 mins)`;
        }
      }
    }

    if (available) {
      for (const blk of blockedIntervals) {
        if (startMin < blk.end && endMin > blk.start) {
          available = false;
          conflictReason = blk.reason;
          break;
        }
      }
    }

    slots.push({
      startTime,
      endTime,
      available,
      conflictReason,
    });
  }

  return slots;
};

const buildGoogleCalendarUrl = (lesson) => {
  const dateCompact = normalizeDateStr(lesson.date).replace(/-/g, '');
  const startMin = timeToMinutes(lesson.startTime);
  const endMin = startMin + (Number(lesson.durationMinutes) || 60);
  const startCompact = minutesToTime(startMin).replace(':', '') + '00';
  const endCompact = minutesToTime(endMin).replace(':', '') + '00';

  const title = encodeURIComponent(`Driving Lesson: ${lesson.pupilName || 'Pupil'} (${SCHOOL_NAME})`);
  const location = encodeURIComponent(lesson.pickupLocation || lesson.pickupArea || 'Chichester');
  const details = encodeURIComponent(
    `Instructor: Mark (${CAR_DETAILS})\nPick-up: ${lesson.pickupLocation || lesson.pickupArea}\nDrop-off: ${
      lesson.dropoffLocation || lesson.dropoffArea || lesson.pickupLocation
    }\nFocus: ${lesson.focusTopic || 'General Driving'}`
  );

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dateCompact}T${startCompact}/${dateCompact}T${endCompact}&details=${details}&location=${location}`;
};

const downloadLessonsICS = (lessonsList, filename = 'learn-to-pass-lessons.ics') => {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Learn To Pass With Us//Driving School Portal//EN',
    'CALSCALE:GREGORIAN',
  ];

  lessonsList.forEach((l) => {
    const dCompact = normalizeDateStr(l.date).replace(/-/g, '');
    const sMin = timeToMinutes(l.startTime);
    const eMin = sMin + (Number(l.durationMinutes) || 60);
    const sStr = minutesToTime(sMin).replace(':', '') + '00';
    const eStr = minutesToTime(eMin).replace(':', '') + '00';
    const pickup = l.pickupLocation || l.pickupArea || 'Chichester';
    const dropoff = l.dropoffLocation || l.dropoffArea || pickup;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${l.id || Date.now()}@learntopasswithus.co.uk`);
    lines.push(`DTSTART:${dCompact}T${sStr}`);
    lines.push(`DTEND:${dCompact}T${eStr}`);
    lines.push(`SUMMARY:Driving Lesson - ${l.pupilName || 'Pupil'} (${SCHOOL_NAME})`);
    lines.push(`LOCATION:${pickup.replace(/,/g, '\\,')}`);
    lines.push(
      `DESCRIPTION:Pick-up: ${pickup.replace(/,/g, '\\,')}\\nDrop-off: ${dropoff.replace(
        /,/g,
        '\\,'
      )}\\nFocus: ${(l.focusTopic || 'Driving Lesson').replace(/,/g, '\\,')}`
    );
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// ---------------------------------------------------------------------------
// 7. VEHICLE BADGE & POST-SIGNUP TERMS SPLASH MODAL
// ---------------------------------------------------------------------------
function VWGolfGTIBadge() {
  return (
    <div className="rounded-2xl bg-slate-900 text-white p-5 border border-slate-800 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-red-500/20 text-red-300 border border-red-500/30">
          Dual-Control Training Car
        </span>
        <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 font-mono font-extrabold text-xs tracking-wider">
          EN56 WXA
        </span>
      </div>
      <h3 className="text-lg font-bold mt-3 text-white">Black Volkswagen Golf Mk5 GTI</h3>
      <p className="text-xs text-slate-300 mt-1">
        Manual 6-Speed • He-Man Dual Controls • Chichester &amp; West Sussex
      </p>
    </div>
  );
}

function TermsSplashModal({ pupilName, termsText, onAccept }) {
  const [agreed, setAgreed] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-3xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-5">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600">
            Welcome to {SCHOOL_NAME}, {pupilName}
          </span>
          <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
            Pupil Terms &amp; Conditions
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Please read and accept our driving school terms before booking your first lesson.
          </p>
        </div>

        <div className="max-h-72 overflow-y-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed">
          {termsText || DEFAULT_TERMS_AND_CONDITIONS}
        </div>

        <label className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5"
          />
          <span className="text-xs sm:text-sm font-semibold text-slate-800">
            I have read, understood, and agree to the {SCHOOL_NAME} Terms &amp; Conditions.
          </span>
        </label>

        <button
          type="button"
          disabled={!agreed}
          onClick={onAccept}
          className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm disabled:opacity-40"
        >
          Accept &amp; Continue to Pupil Portal
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 8. MAIN APPLICATION COMPONENT
// ---------------------------------------------------------------------------
export default function App() {
  const [firebaseReady, setFirebaseReady] = useState(false);

  const [accounts, setAccounts] = useState(() => {
    if (hasRealFirebaseConfig) return [];
    try {
      const saved = localStorage.getItem('ltpwu_local_accounts');
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const [lessons, setLessons] = useState(() => {
    if (hasRealFirebaseConfig) return [];
    try {
      const saved = localStorage.getItem('ltpwu_local_lessons');
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const [messages, setMessages] = useState(() => {
    if (hasRealFirebaseConfig) return [];
    try {
      const saved = localStorage.getItem('ltpwu_local_messages');
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const [unavailability, setUnavailability] = useState(() => {
    if (hasRealFirebaseConfig) return [];
    try {
      const saved = localStorage.getItem('ltpwu_local_unavailability');
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const [rotaEvents, setRotaEvents] = useState(() => {
    if (hasRealFirebaseConfig) return [];
    try {
      const saved = localStorage.getItem('ltpwu_local_rota');
      return saved ? JSON.parse(saved) : [];
    } catch (_) {
      return [];
    }
  });

  const [schoolSettings, setSchoolSettings] = useState(() => {
    const defaults = {
      workStart: '07:00',
      workEnd: '18:00',
      rate1h: 38,
      rate1_5h: 57,
      rate2h: 75,
      rateBlock10: 360,
      termsAndConditions: DEFAULT_TERMS_AND_CONDITIONS,
      rotaFeedUrl: '',
      lastRotaSync: '',
      autoReminderEnabled: true,
      emailjsServiceId: '',
      emailjsTemplateId: '',
      emailjsPublicKey: '',
    };
    if (hasRealFirebaseConfig) return defaults;
    try {
      const saved = localStorage.getItem('ltpwu_local_settings');
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    } catch (_) {
      return defaults;
    }
  });

  // Persist local preview state automatically when running without Firebase keys
  useEffect(() => {
    if (hasRealFirebaseConfig) return;
    try {
      localStorage.setItem('ltpwu_local_accounts', JSON.stringify(accounts));
      localStorage.setItem('ltpwu_local_lessons', JSON.stringify(lessons));
      localStorage.setItem('ltpwu_local_messages', JSON.stringify(messages));
      localStorage.setItem('ltpwu_local_unavailability', JSON.stringify(unavailability));
      localStorage.setItem('ltpwu_local_rota', JSON.stringify(rotaEvents));
      localStorage.setItem('ltpwu_local_settings', JSON.stringify(schoolSettings));
    } catch (_) {}
  }, [accounts, lessons, messages, unavailability, rotaEvents, schoolSettings]);

  const [currentUserId, setCurrentUserId] = useState(() => {
    try {
      return localStorage.getItem('ltpwu_user_id') || null;
    } catch (_) {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'messages') return 'messages';
    } catch (_) {}
    return 'dashboard';
  });

  const [selectedChatPupilId, setSelectedChatPupilId] = useState(null);
  const [justSignedUpPupilId, setJustSignedUpPupilId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Support automatic Google Apps Script push via URL query (?rotaPush=base64Json)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const pushedPayload = params.get('rotaPush');
      if (pushedPayload) {
        const decoded = JSON.parse(atob(pushedPayload));
        if (Array.isArray(decoded)) {
          handleImportRotaEvents(decoded, schoolSettings.rotaFeedUrl || 'Google Calendar Auto-Sync');
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    } catch (err) {
      console.warn('Auto rota push parse warning:', err);
    }
  }, []);

  // Firebase Auth & Real-Time Firestore Listeners
  useEffect(() => {
    if (!hasRealFirebaseConfig || !authInstance || !dbInstance) return;

    signInAnonymously(authInstance).catch((err) =>
      console.warn('Anonymous auth warning:', err)
    );

    const unsubAuth = onAuthStateChanged(authInstance, (user) => {
      if (user) setFirebaseReady(true);
    });

    const unsubAccounts = onSnapshot(collection(dbInstance, 'accounts'), (snap) => {
      setAccounts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubLessons = onSnapshot(collection(dbInstance, 'lessons'), (snap) => {
      setLessons(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubMessages = onSnapshot(collection(dbInstance, 'messages'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
      setMessages(list);
    });

    const unsubUnavail = onSnapshot(collection(dbInstance, 'unavailability'), (snap) => {
      setUnavailability(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubRota = onSnapshot(collection(dbInstance, 'rotaEvents'), (snap) => {
      setRotaEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubSettings = onSnapshot(doc(dbInstance, 'settings', 'general'), (snap) => {
      if (snap.exists()) {
        setSchoolSettings((prev) => ({ ...prev, ...snap.data() }));
      }
    });

    return () => {
      unsubAuth();
      unsubAccounts();
      unsubLessons();
      unsubMessages();
      unsubUnavail();
      unsubRota();
      unsubSettings();
    };
  }, []);

  const currentUser = useMemo(
    () => accounts.find((a) => a.id === currentUserId) || null,
    [accounts, currentUserId]
  );

  // Unread messages count (kept above early return to preserve React hook order!)
  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    return messages.filter((m) => m.recipientId === currentUser.id && m.read === false).length;
  }, [messages, currentUser]);

  // EmailJS helper for messages with direct clickable link
  const sendMessageEmailNotification = async ({
    recipientAccount,
    senderName,
    messageText,
  }) => {
    if (
      !recipientAccount?.email ||
      !schoolSettings.emailjsServiceId ||
      !schoolSettings.emailjsTemplateId ||
      !schoolSettings.emailjsPublicKey
    ) {
      return;
    }

    const baseUrl =
      typeof window !== 'undefined' ? window.location.origin : 'https://learn-to-pass-with-us.vercel.app';
    const messagesLink = `${baseUrl}/?tab=messages`;

    try {
      await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: schoolSettings.emailjsServiceId,
          template_id: schoolSettings.emailjsTemplateId,
          user_id: schoolSettings.emailjsPublicKey,
          template_params: {
            to_email: recipientAccount.email,
            to_name: recipientAccount.name,
            school_name: SCHOOL_NAME,
            sender_name: senderName,
            message_text: `${messageText}\n\nOpen your Messages directly: ${messagesLink}`,
            messages_link: messagesLink,
          },
        }),
      });
    } catch (err) {
      console.warn('EmailJS notification warning:', err);
    }
  };

  // Auth Handlers
  const handleLogin = (email, password) => {
    const match = accounts.find(
      (a) =>
        (a.email || '').trim().toLowerCase() === email.trim().toLowerCase() &&
        a.password === password
    );
    if (!match) {
      return 'No matching account found. Check your email/password or sign up for a new account.';
    }
    setCurrentUserId(match.id);
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'messages') {
        setActiveTab('messages');
      } else {
        setActiveTab('dashboard');
      }
      localStorage.setItem('ltpwu_user_id', match.id);
    } catch (_) {
      setActiveTab('dashboard');
    }
    return '';
  };

  const handleRegister = async (formData) => {
    const emailClean = formData.email.trim().toLowerCase();
    if (accounts.some((a) => (a.email || '').toLowerCase() === emailClean)) {
      return 'An account with this email already exists. Please Sign In instead.';
    }
    if (
      formData.role === 'instructor' &&
      formData.accessCode.trim().toUpperCase() !== INSTRUCTOR_ACCESS_CODE
    ) {
      return 'Invalid Instructor Access Code.';
    }

    const newAccount = {
      name: formData.name.trim(),
      email: emailClean,
      phone: formData.phone.trim(),
      password: formData.password,
      role: formData.role,
      postcodeArea: formData.postcodeArea || 'PO19',
      homeAddress: formData.homeAddress || '',
      savedLocations: [],
      syllabusProgress: {},
      instructorNotes: '',
      termsAccepted: formData.role === 'instructor',
      hoursDeliveredManual: 0,
      hoursCancelledManual: 0,
      hoursBookedManual: 0,
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      const docRef = await addDoc(collection(dbInstance, 'accounts'), newAccount);
      setCurrentUserId(docRef.id);
      if (formData.role === 'pupil') setJustSignedUpPupilId(docRef.id);
      try {
        localStorage.setItem('ltpwu_user_id', docRef.id);
      } catch (_) {}
    } else {
      const localId = `acc-${Date.now()}`;
      setAccounts((prev) => [...prev, { id: localId, ...newAccount }]);
      setCurrentUserId(localId);
      if (formData.role === 'pupil') setJustSignedUpPupilId(localId);
      try {
        localStorage.setItem('ltpwu_user_id', localId);
      } catch (_) {}
    }

    setActiveTab('dashboard');
    showToast(`Welcome to ${SCHOOL_NAME}, ${newAccount.name}!`);
    return '';
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    setActiveTab('dashboard');
    try {
      localStorage.removeItem('ltpwu_user_id');
    } catch (_) {}
  };

  const handleAcceptTerms = async () => {
    if (!currentUser) return;
    const updates = {
      termsAccepted: true,
      termsAcceptedAt: new Date().toISOString(),
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', currentUser.id), updates);
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === currentUser.id ? { ...a, ...updates } : a))
      );
    }
    setJustSignedUpPupilId(null);
    showToast('Terms & Conditions accepted!');
  };

  // Messaging Handlers
  const handleSendMessage = async (recipientId, text, customSender = null) => {
    if (!text.trim()) return;
    const sender = customSender || currentUser;
    if (!sender) return;

    const payload = {
      senderId: sender.id,
      senderName: sender.name,
      recipientId,
      text: text.trim(),
      read: false,
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await addDoc(collection(dbInstance, 'messages'), payload);
    } else {
      setMessages((prev) => [...prev, { id: `msg-${Date.now()}-${Math.random()}`, ...payload }]);
    }

    const recipientAcc = accounts.find((a) => a.id === recipientId);
    if (recipientAcc) {
      await sendMessageEmailNotification({
        recipientAccount: recipientAcc,
        senderName: sender.name,
        messageText: text.trim(),
      });
    }
  };

  const handleMarkThreadRead = async (otherUserId) => {
    if (!currentUser) return;
    const unreadInThread = messages.filter(
      (m) =>
        m.recipientId === currentUser.id &&
        m.read === false &&
        (m.senderId === otherUserId || (otherUserId === 'system' && m.senderId === 'system'))
    );
    if (unreadInThread.length === 0) return;

    if (hasRealFirebaseConfig && dbInstance) {
      for (const msg of unreadInThread) {
        await updateDoc(doc(dbInstance, 'messages', msg.id), { read: true });
      }
    } else {
      const ids = new Set(unreadInThread.map((m) => m.id));
      setMessages((prev) => prev.map((m) => (ids.has(m.id) ? { ...m, read: true } : m)));
    }
  };

  // Instant Lesson Booking (Single, Repeat, or 10-Lesson Block)
  const handleCreateBookingRequest = async (sessionsList, isBlockBooking = false) => {
    if (!currentUser || !Array.isArray(sessionsList) || sessionsList.length === 0) return;
    const rates = getEffectiveRatesForPupil(currentUser, schoolSettings);

    for (const item of sessionsList) {
      const dur = Number(item.durationMinutes) || 60;
      const unitPrice = isBlockBooking
        ? rates.rateBlock10 / 10
        : dur === 60
        ? rates.rate1h
        : dur === 90
        ? rates.rate1_5h
        : dur === 120
        ? rates.rate2h
        : Math.round((dur / 60) * rates.rate1h * 100) / 100;

      const newLesson = {
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        pupilPhone: currentUser.phone || '',
        date: normalizeDateStr(item.date),
        startTime: item.startTime,
        durationMinutes: dur,
        pickupArea: item.pickupArea || currentUser.postcodeArea || 'PO19',
        pickupLocation: item.pickupLocation || currentUser.homeAddress || item.pickupArea,
        dropoffArea: item.dropoffArea || item.pickupArea || 'PO19',
        dropoffLocation: item.dropoffLocation || item.pickupLocation || item.pickupArea,
        focusTopic: item.focusTopic || 'General Driving & Junctions',
        status: 'confirmed',
        delivered: false,
        isBlockBooking: Boolean(isBlockBooking),
        price: unitPrice,
        instructorNote: '',
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await addDoc(collection(dbInstance, 'lessons'), newLesson);
      } else {
        setLessons((prev) => [
          ...prev,
          { id: `les-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...newLesson },
        ]);
      }
    }

    showToast(
      sessionsList.length === 1
        ? 'Lesson confirmed and added to your diary!'
        : `${sessionsList.length} lessons confirmed and added to your diary!`
    );
  };

  // Custom Slot Request when no slots are available on a chosen date
  const handleRequestCustomSlot = async ({
    date,
    startTime,
    durationMinutes,
    pickupArea,
    pickupLocation,
    dropoffArea,
    dropoffLocation,
    focusTopic,
    note,
  }) => {
    if (!currentUser) return;
    const dur = Number(durationMinutes) || 60;
    const requestedLesson = {
      pupilId: currentUser.id,
      pupilName: currentUser.name,
      pupilPhone: currentUser.phone || '',
      date: normalizeDateStr(date),
      startTime,
      durationMinutes: dur,
      pickupArea: pickupArea || currentUser.postcodeArea || 'PO19',
      pickupLocation: pickupLocation || currentUser.homeAddress || pickupArea,
      dropoffArea: dropoffArea || pickupArea || 'PO19',
      dropoffLocation: dropoffLocation || pickupLocation || pickupArea,
      focusTopic: focusTopic || 'General Driving',
      status: 'pending',
      isCustomSlotRequest: true,
      requestNote: (note || '').trim(),
      delivered: false,
      price: getLessonPrice({ durationMinutes: dur }, schoolSettings, currentUser),
      instructorNote: '',
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await addDoc(collection(dbInstance, 'lessons'), requestedLesson);
    } else {
      setLessons((prev) => [
        ...prev,
        { id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...requestedLesson },
      ]);
    }

    const instructor = accounts.find((a) => a.role === 'instructor');
    if (instructor) {
      await handleSendMessage(
        instructor.id,
        `Custom Slot Request from ${currentUser.name}: Requested ${dur} mins on ${formatDisplayDate(
          date
        )} at ${startTime} (Pick-up: ${requestedLesson.pickupLocation}).${
          note ? ` Note: "${note.trim()}"` : ''
        } Review and approve or decline on your Home dashboard.`
      );
    }

    showToast('Custom slot request sent to Mark for review!');
  };

  // Practical Driving Test Booking with Diary Cross-Reference
  const handleScheduleDrivingTestBooking = async ({
    testDate,
    testTime,
    testCentreId,
  }) => {
    if (!currentUser) return;
    const centre =
      DVSA_TEST_CENTRES.find((c) => c.id === testCentreId) || DVSA_TEST_CENTRES[0];
    const pupilHomeArea = currentUser.postcodeArea || 'PO19';
    const pupilHomeLoc = currentUser.homeAddress || pupilHomeArea;

    // 1 hour before test, rounded down to nearest 30-min slot
    const rawTestMins = timeToMinutes(testTime);
    const rawPickupMins = Math.max(7 * 60, rawTestMins - 60);
    const roundedPickupMins = Math.floor(rawPickupMins / 30) * 30;
    const pickupTimeStr = minutesToTime(roundedPickupMins);

    // 1 hour before + 1 hour for test + drive time from test centre back to pupil home
    const returnDriveMins = estimateTravelMinutes(centre.areaCode, pupilHomeArea);
    const totalDurationMins = rawTestMins - roundedPickupMins + 60 + returnDriveMins;

    // Cross-reference instructor availability for that exact window
    const daySlots = computeSlotAvailability({
      date: testDate,
      durationMinutes: totalDurationMins,
      pickupArea: pupilHomeArea,
      dropoffArea: pupilHomeArea,
      lessons,
      unavailability,
      rotaEvents,
      settings: schoolSettings,
    });

    const matchingSlot = daySlots.find((s) => s.startTime === pickupTimeStr);
    const isAvailable = Boolean(matchingSlot && matchingSlot.available);
    const instructor = accounts.find((a) => a.role === 'instructor');

    // Save Driving Test details onto pupil account
    const testUpdates = {
      drivingTestScheduledDate: normalizeDateStr(testDate),
      drivingTestTime: testTime,
      drivingTestCentre: centre.name,
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', currentUser.id), testUpdates);
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === currentUser.id ? { ...a, ...testUpdates } : a))
      );
    }

    if (isAvailable) {
      const pendingTestLesson = {
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        pupilPhone: currentUser.phone || '',
        date: normalizeDateStr(testDate),
        startTime: pickupTimeStr,
        durationMinutes: totalDurationMins,
        pickupArea: pupilHomeArea,
        pickupLocation: pupilHomeLoc,
        dropoffArea: pupilHomeArea,
        dropoffLocation: pupilHomeLoc,
        focusTopic: `DVSA Practical Driving Test (${centre.name} at ${testTime})`,
        status: 'pending',
        isDrivingTest: true,
        testTime,
        testCentre: centre.name,
        delivered: false,
        price: getLessonPrice({ durationMinutes: totalDurationMins }, schoolSettings, currentUser),
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await addDoc(collection(dbInstance, 'lessons'), pendingTestLesson);
      } else {
        setLessons((prev) => [
          ...prev,
          { id: `test-${Date.now()}`, ...pendingTestLesson },
        ]);
      }

      if (instructor) {
        await handleSendMessage(
          instructor.id,
          `Practical Driving Test Booked: ${currentUser.name} has booked their driving test on ${formatDisplayDate(
            testDate
          )} at ${testTime} (${centre.name}). A test booking slot (${pickupTimeStr} for ${totalDurationMins} mins) has been placed in your diary awaiting your approval.`
        );
      }
      showToast('Driving test saved! Test booking slot sent to Mark for approval.');
    } else {
      // Unavailable: send message to pupil letting them know instructor will look into it
      await handleSendMessage(
        currentUser.id,
        `Driving Test Diary Notice: You entered a Practical Driving Test on ${formatDisplayDate(
          testDate
        )} at ${testTime} (${centre.name}). That exact window currently clashes with Mark's diary, so Mark will look into it and be in touch with you shortly.`,
        instructor || { id: 'system', name: SCHOOL_NAME }
      );
      if (instructor) {
        await handleSendMessage(
          instructor.id,
          `Driving Test Clash Alert: ${currentUser.name} booked a driving test on ${formatDisplayDate(
            testDate
          )} at ${testTime} (${centre.name}), but your diary had a conflict during ${pickupTimeStr} (${totalDurationMins} mins). Please review and message ${currentUser.name}.`
        );
      }
      showToast('Test date saved. That slot was busy—Mark has been notified and will be in touch.');
    }
  };

  const handleDecidePendingTestLesson = async (lessonId, decision) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson) return;

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), { status: decision });
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, status: decision } : l))
      );
    }

    const isCustomReq = Boolean(lesson.isCustomSlotRequest);
    await handleSendMessage(
      lesson.pupilId,
      decision === 'confirmed'
        ? isCustomReq
          ? `Slot Request Approved: Mark has approved and booked your requested lesson on ${formatDisplayDate(
              lesson.date
            )} at ${lesson.startTime} (${lesson.durationMinutes} mins).`
          : `Driving Test Approved: Mark has approved your Practical Driving Test booking on ${formatDisplayDate(
              lesson.date
            )} (pick-up at ${lesson.startTime} for ${lesson.testCentre || 'your test'}).`
        : isCustomReq
        ? `Slot Request Update: Mark could not fit in the requested slot on ${formatDisplayDate(
            lesson.date
          )} at ${lesson.startTime}. Please message Mark to arrange another time.`
        : `Driving Test Slot Update: Mark could not confirm the requested test slot on ${formatDisplayDate(
            lesson.date
          )} at ${lesson.startTime}. Please message Mark to arrange alternative cover.`
    );
    showToast(isCustomReq ? `Slot request ${decision}.` : `Test booking ${decision}.`);
  };

  const handleMarkLessonDelivered = async (lessonId, instructorNote = '') => {
    const updates = {
      status: 'confirmed',
      delivered: true,
      deliveredAt: new Date().toISOString(),
      instructorNote: instructorNote.trim(),
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...updates } : l))
      );
    }
    showToast('Lesson marked as delivered!');
  };

  const handleCancelLesson = async (lessonId) => {
    const updates = { status: 'cancelled' };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...updates } : l))
      );
    }
    showToast('Lesson cancelled and slot reopened.');
  };

  const handleRescheduleLesson = async (lessonId, newDate, newStartTime) => {
    const updates = {
      date: normalizeDateStr(newDate),
      startTime: newStartTime,
      status: 'confirmed',
    };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...updates } : l))
      );
    }
    showToast(`Lesson rescheduled to ${formatDisplayDate(newDate)} at ${newStartTime}.`);
  };

  // Account, Address & Syllabus Handlers
  const handleUpdateAccount = async (accountId, updates) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', accountId), updates);
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === accountId ? { ...a, ...updates } : a))
      );
    }
    showToast('Account & address details saved.');
  };

  const handleDeleteAccount = async (accountId) => {
    const targetAccount = accounts.find((a) => a.id === accountId);
    if (!targetAccount) return;

    const isDeletingSelf = currentUser && currentUser.id === accountId;
    const instructorAccount = accounts.find((a) => a.role === 'instructor');

    // 1. If a pupil account is deleted: remove ALL their lessons (booked, completed, cancelled) & notify remaining pupils
    if (targetAccount.role === 'pupil') {
      const allPupilLessons = lessons.filter((l) => l.pupilId === accountId);
      const freedUpcomingLessons = allPupilLessons.filter(
        (l) => !l.delivered && (l.status === 'confirmed' || l.status === 'pending')
      );

      if (allPupilLessons.length > 0) {
        if (hasRealFirebaseConfig && dbInstance) {
          for (const lesson of allPupilLessons) {
            await deleteDoc(doc(dbInstance, 'lessons', lesson.id));
          }
        } else {
          setLessons((prev) => prev.filter((l) => l.pupilId !== accountId));
        }
      }

      if (freedUpcomingLessons.length > 0) {
        const remainingPupils = accounts.filter(
          (a) => a.role === 'pupil' && a.id !== accountId
        );
        const freedSummary = freedUpcomingLessons
          .slice(0, 5)
          .map((l) => `${formatDisplayDate(l.date)} at ${l.startTime}`)
          .join(', ');
        const availabilityAlert = `New Lesson Availability: Some lesson slots have just become available in the booking diary (${freedSummary}${
          freedUpcomingLessons.length > 5
            ? ` + ${freedUpcomingLessons.length - 5} more`
            : ''
        }). Open your Lessons tab to book one now!`;

        for (const p of remainingPupils) {
          const msgPayload = {
            senderId: instructorAccount?.id || 'system',
            senderName: instructorAccount?.name || SCHOOL_NAME,
            recipientId: p.id,
            text: availabilityAlert,
            read: false,
            createdAt: new Date().toISOString(),
          };
          if (hasRealFirebaseConfig && dbInstance) {
            await addDoc(collection(dbInstance, 'messages'), msgPayload);
          } else {
            setMessages((prev) => [
              ...prev,
              { id: `msg-avail-${Date.now()}-${p.id}`, ...msgPayload },
            ]);
          }
          await sendMessageEmailNotification({
            recipientAccount: p,
            senderName: instructorAccount?.name || SCHOOL_NAME,
            messageText: availabilityAlert,
          });
        }
      }
    }

    // 2. If an instructor account is deleted: check if it is the last remaining instructor
    if (targetAccount.role === 'instructor') {
      const remainingInstructors = accounts.filter(
        (a) => a.role === 'instructor' && a.id !== accountId
      );

      if (remainingInstructors.length === 0) {
        const allPupils = accounts.filter((a) => a.role === 'pupil');
        const closureNotice = `Important Notice from ${SCHOOL_NAME}: Our last remaining driving instructor account has been closed, and ${SCHOOL_NAME} has now closed. Thank you for learning to drive with us.`;

        for (const p of allPupils) {
          const msgPayload = {
            senderId: 'system',
            senderName: SCHOOL_NAME,
            recipientId: p.id,
            text: closureNotice,
            read: false,
            createdAt: new Date().toISOString(),
          };
          if (hasRealFirebaseConfig && dbInstance) {
            await addDoc(collection(dbInstance, 'messages'), msgPayload);
          } else {
            setMessages((prev) => [
              ...prev,
              { id: `msg-closed-${Date.now()}-${p.id}`, ...msgPayload },
            ]);
          }
          await sendMessageEmailNotification({
            recipientAccount: p,
            senderName: SCHOOL_NAME,
            messageText: closureNotice,
          });
        }
      }
    }

    // 3. Delete the account record
    if (hasRealFirebaseConfig && dbInstance) {
      await deleteDoc(doc(dbInstance, 'accounts', accountId));
    } else {
      setAccounts((prev) => prev.filter((a) => a.id !== accountId));
    }

    if (isDeletingSelf) {
      handleLogout();
    } else {
      showToast(`${targetAccount.name}'s account has been deleted.`);
    }
  };

  const handleUpdateTopicStatus = async (pupilId, topicId, nextStatus) => {
    const pupil = accounts.find((a) => a.id === pupilId);
    if (!pupil) return;
    const updatedProgress = { ...(pupil.syllabusProgress || {}), [topicId]: nextStatus };
    await handleUpdateAccount(pupilId, { syllabusProgress: updatedProgress });
  };

  const handleUpdateInstructorNotes = async (pupilId, notes) => {
    await handleUpdateAccount(pupilId, { instructorNotes: notes });
  };

  // Unavailability & Settings Handlers
  const handleAddUnavailabilityRange = async ({
    fromDate,
    toDate,
    allDay,
    startTime,
    endTime,
    reason,
  }) => {
    const startNorm = normalizeDateStr(fromDate);
    const endNorm = normalizeDateStr(toDate || fromDate);
    if (!startNorm) return;

    const [sy, sm, sd] = startNorm.split('-').map(Number);
    const [ey, em, ed] = endNorm.split('-').map(Number);
    const cursor = new Date(sy, sm - 1, sd);
    const endDt = new Date(ey, em - 1, ed);

    let count = 0;
    const newBlocks = [];
    while (cursor <= endDt && count < 90) {
      const dStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
        cursor.getDate()
      ).padStart(2, '0')}`;
      newBlocks.push({
        date: dStr,
        allDay: Boolean(allDay),
        startTime: allDay ? '00:00' : startTime || '07:00',
        endTime: allDay ? '23:59' : endTime || '18:00',
        reason: reason || 'Unavailable',
      });
      cursor.setDate(cursor.getDate() + 1);
      count++;
    }

    if (hasRealFirebaseConfig && dbInstance) {
      for (const blk of newBlocks) {
        await addDoc(collection(dbInstance, 'unavailability'), blk);
      }
    } else {
      setUnavailability((prev) => [
        ...prev,
        ...newBlocks.map((b, i) => ({ id: `unav-${Date.now()}-${i}`, ...b })),
      ]);
    }
    showToast(`Blocked ${count} day(s) on your calendar.`);
  };

  const handleDeleteUnavailability = async (blockId) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await deleteDoc(doc(dbInstance, 'unavailability', blockId));
    } else {
      setUnavailability((prev) => prev.filter((u) => u.id !== blockId));
    }
    showToast('Unavailability block removed.');
  };

  const handleSaveSettings = async (newSettings) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await setDoc(doc(dbInstance, 'settings', 'general'), newSettings, { merge: true });
    } else {
      setSchoolSettings((prev) => ({ ...prev, ...newSettings }));
    }
    showToast('Settings saved.');
  };

  const handleImportRotaEvents = async (parsedList, feedUrl = '') => {
    const syncTimestamp = new Date().toLocaleString('en-GB');
    if (hasRealFirebaseConfig && dbInstance) {
      for (const existing of rotaEvents) {
        await deleteDoc(doc(dbInstance, 'rotaEvents', existing.id));
      }
      for (const ev of parsedList) {
        await addDoc(collection(dbInstance, 'rotaEvents'), ev);
      }
      await setDoc(
        doc(dbInstance, 'settings', 'general'),
        {
          rotaFeedUrl: feedUrl || schoolSettings.rotaFeedUrl,
          lastRotaSync: syncTimestamp,
        },
        { merge: true }
      );
    } else {
      setRotaEvents(parsedList);
      setSchoolSettings((prev) => ({
        ...prev,
        rotaFeedUrl: feedUrl || prev.rotaFeedUrl,
        lastRotaSync: syncTimestamp,
      }));
    }
    showToast(`Synced ${parsedList.length} work rota shift block(s) (with 1h pre/post buffer).`);
  };

  const handleOpenPupilMessages = (pupilId) => {
    setSelectedChatPupilId(pupilId);
    setActiveTab('messages');
  };

  if (!currentUser) {
    return (
      <AuthScreen
        firebaseReady={firebaseReady}
        hasRealFirebaseConfig={hasRealFirebaseConfig}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  const isInstructor = currentUser.role === 'instructor';
  const showTermsModal =
    !isInstructor && justSignedUpPupilId === currentUser.id && !currentUser.termsAccepted;

  const navItems = isInstructor
    ? [
        { id: 'dashboard', label: 'Home' },
        { id: 'diary', label: 'Diary' },
        { id: 'pupils', label: 'Pupils' },
        { id: 'messages', label: 'Messages', badge: unreadMessagesCount },
      ]
    : [
        { id: 'dashboard', label: 'Lessons' },
        { id: 'diary', label: 'Diary' },
        { id: 'progress', label: 'Progress' },
        { id: 'messages', label: 'Messages', badge: unreadMessagesCount },
      ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {showTermsModal && (
        <TermsSplashModal
          pupilName={currentUser.name}
          termsText={schoolSettings.termsAndConditions}
          onAccept={handleAcceptTerms}
        />
      )}

      {/* Top Header Bar */}
      <header className="bg-amber-600 text-white shadow-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-950 text-red-500 font-black text-lg flex items-center justify-center border border-slate-700 shadow-inner">
              L
            </div>
            <div>
              <h1 className="font-black tracking-tight text-sm sm:text-base leading-none uppercase">
                Learn To Pass With Us
              </h1>
              <span className="text-[11px] text-amber-100 font-medium">
                {isInstructor ? 'Instructor Portal • EN56 WXA' : `Pupil Portal • ${currentUser.name}`}
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-extrabold uppercase tracking-wide transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-950 text-white shadow-sm'
                      : 'text-white/95 hover:bg-amber-700/70'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-black leading-tight">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title="Account & Calendar Settings"
              className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xl transition-colors ${
                activeTab === 'settings'
                  ? 'bg-slate-950 text-white'
                  : 'text-white hover:bg-amber-700/70'
              }`}
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              <span className="text-[10px] font-bold leading-none mt-0.5">Settings</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-slate-950/25 hover:bg-slate-950/40 text-white text-xs font-bold transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 text-sm font-medium">
          {toastMsg}
        </div>
      )}

      <main className="max-w-6xl w-full mx-auto px-4 py-6 flex-1">
        {activeTab === 'dashboard' && isInstructor && (
          <InstructorDashboardView
            lessons={lessons}
            accounts={accounts}
            onMarkLessonDelivered={handleMarkLessonDelivered}
            onCancelLesson={handleCancelLesson}
            onDecidePendingTestLesson={handleDecidePendingTestLesson}
          />
        )}

        {activeTab === 'dashboard' && !isInstructor && (
          <PupilDashboardView
            currentUser={currentUser}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
            settings={schoolSettings}
            onCreateBookingRequest={handleCreateBookingRequest}
            onRequestCustomSlot={handleRequestCustomSlot}
            onRescheduleLesson={handleRescheduleLesson}
            onCancelLesson={handleCancelLesson}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'diary' && isInstructor && (
          <GoogleStyleDiaryView
            isInstructor={true}
            currentUser={currentUser}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
          />
        )}

        {activeTab === 'diary' && !isInstructor && (
          <PupilLessonDiaryAndCostsView
            currentUser={currentUser}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
            settings={schoolSettings}
            onRescheduleLesson={handleRescheduleLesson}
            onCancelLesson={handleCancelLesson}
          />
        )}

        {activeTab === 'pupils' && isInstructor && (
          <InstructorPupilsDirectoryView
            accounts={accounts}
            lessons={lessons}
            settings={schoolSettings}
            onUpdateAccount={handleUpdateAccount}
            onUpdateTopicStatus={handleUpdateTopicStatus}
            onUpdateInstructorNotes={handleUpdateInstructorNotes}
            onMessagePupil={handleOpenPupilMessages}
          />
        )}

        {activeTab === 'progress' && !isInstructor && (
          <SyllabusFlowchartView
            currentUser={currentUser}
            accounts={accounts}
            forcedPupilId={currentUser.id}
            onUpdateAccount={handleUpdateAccount}
            onUpdateTopicStatus={handleUpdateTopicStatus}
            onUpdateInstructorNotes={handleUpdateInstructorNotes}
            onScheduleDrivingTestBooking={handleScheduleDrivingTestBooking}
          />
        )}

        {activeTab === 'messages' && (
          <MessagingCenterView
            currentUser={currentUser}
            accounts={accounts}
            messages={messages}
            initialRecipientId={selectedChatPupilId}
            onSendMessage={handleSendMessage}
            onMarkThreadRead={handleMarkThreadRead}
          />
        )}

        {activeTab === 'settings' && (
          <AccountAndCalendarSettingsView
            currentUser={currentUser}
            accounts={accounts}
            lessons={lessons}
            unavailability={unavailability}
            rotaEvents={rotaEvents}
            settings={schoolSettings}
            onUpdateAccount={handleUpdateAccount}
            onDeleteAccount={handleDeleteAccount}
            onSendMessage={handleSendMessage}
            onAddUnavailabilityRange={handleAddUnavailabilityRange}
            onDeleteUnavailability={handleDeleteUnavailability}
            onSaveSettings={handleSaveSettings}
            onImportRotaEvents={handleImportRotaEvents}
          />
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 9. LIGHT-THEME AUTH SCREEN
// ---------------------------------------------------------------------------
function AuthScreen({ firebaseReady, hasRealFirebaseConfig, onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('pupil');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [postcodeArea, setPostcodeArea] = useState('PO19');
  const [homeAddress, setHomeAddress] = useState('');
  const [password, setPassword] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkCapsLock = (e) => {
    if (e && typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const err = onLogin(email, password);
        if (err) setErrorMsg(err);
      } else {
        if (!name.trim() || !email.trim() || !password) {
          setErrorMsg('Please complete all required fields.');
          setSubmitting(false);
          return;
        }
        const err = await onRegister({
          name,
          email,
          phone,
          postcodeArea,
          homeAddress,
          password,
          role,
          accessCode,
        });
        if (err) setErrorMsg(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black text-xl flex items-center justify-center">
              L
            </div>
            <div>
              <h1 className="font-bold text-lg text-slate-900 leading-tight">{SCHOOL_NAME}</h1>
              <p className="text-xs text-slate-500">Chichester &amp; West Sussex Driving School</p>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border ${
              hasRealFirebaseConfig && firebaseReady
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-sky-50 text-sky-700 border-sky-200'
            }`}
          >
            {hasRealFirebaseConfig && firebaseReady
              ? '● Live Booking Portal'
              : '● Local Saved Portal'}
          </span>
        </div>
      </header>

      <div className="max-w-5xl w-full mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
            DVSA Approved Driving Instruction
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Book Lessons, Track Your DVSA Progress &amp; Sync Your Calendar.
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Sign in to your personal pupil portal to book single, repeat, or 10-lesson block
            bookings across Chichester, Bognor Regis, Arundel, and Portsmouth, manage your
            pick-up addresses, and track all 27 DVSA syllabus skills.
          </p>
          <VWGolfGTIBadge />
        </div>

        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8">
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
                mode === 'login'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
              }}
              className={`py-2.5 rounded-xl text-sm font-bold transition-all ${
                mode === 'signup'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              New Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registering As
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium"
                  >
                    <option value="pupil">Learner Pupil</option>
                    <option value="instructor">Driving Instructor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Alex Taylor"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="07700 900123"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Postcode Area
                    </label>
                    <select
                      value={postcodeArea}
                      onChange={(e) => setPostcodeArea(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    >
                      {POSTCODE_AREAS.map((area) => (
                        <option key={area.code} value={area.code}>
                          {area.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {role === 'pupil' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Pick-Up Address (Optional — can also edit in Settings)
                    </label>
                    <input
                      type="text"
                      value={homeAddress}
                      onChange={(e) => setHomeAddress(e.target.value)}
                      placeholder="e.g. 14 Westgate, Chichester, PO19 3EU"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                    />
                  </div>
                )}

                {role === 'instructor' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Instructor Access Code
                    </label>
                    <input
                      type="text"
                      required
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value)}
                      placeholder="Enter access code"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm uppercase"
                    />
                  </div>
                )}
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Password</label>
                {capsLockOn && (
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                    CAPS LOCK IS ON
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onKeyUp={checkCapsLock}
                  onKeyDown={checkCapsLock}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-16 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to My Portal'
                : 'Create Account & Enter Portal'}
            </button>
          </form>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-400 py-4">
        © {new Date().getFullYear()} {SCHOOL_NAME} • Chichester, West Sussex
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 10. INSTRUCTOR HOME DASHBOARD
// ---------------------------------------------------------------------------
function InstructorDashboardView({
  lessons,
  accounts,
  onMarkLessonDelivered,
  onCancelLesson,
  onDecidePendingTestLesson,
}) {
  const [noteDrafts, setNoteDrafts] = useState({});

  const pendingTestLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.status === 'pending')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [lessons]
  );

  const upcomingBooked = useMemo(
    () =>
      lessons
        .filter((l) => l.status === 'confirmed' && !l.delivered)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [lessons]
  );

  const deliveredCount = useMemo(
    () => lessons.filter((l) => l.delivered).length,
    [lessons]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Booked Upcoming
          </p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-1">{upcomingBooked.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Lessons Delivered
          </p>
          <p className="text-3xl font-extrabold text-sky-600 mt-1">{deliveredCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Pupils</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">
            {accounts.filter((a) => a.role === 'pupil').length}
          </p>
        </div>
      </div>

      {/* Pending Practical Driving Test Approval Requests */}
      {pendingTestLessons.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-300 p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-bold text-amber-900">
            Pending Slot &amp; Driving Test Requests Awaiting Approval
          </h2>
          {pendingTestLessons.map((l) => (
            <div
              key={l.id}
              className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">{l.pupilName}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-900 text-white font-bold uppercase">
                    {l.isCustomSlotRequest ? 'Custom Slot Request' : 'Driving Test'}
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 font-bold">
                    {formatDisplayDate(l.date)} • Pick-up {l.startTime} ({l.durationMinutes} mins)
                  </span>
                </div>
                <p className="text-xs text-slate-700">{l.focusTopic}</p>
                {l.requestNote && (
                  <p className="text-xs text-amber-900 italic">Pupil Note: "{l.requestNote}"</p>
                )}
                <p className="text-xs text-slate-600">
                  <strong>Pick-up:</strong> {l.pickupLocation || l.pickupArea} •{' '}
                  <strong>Drop-off:</strong> {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onDecidePendingTestLesson(l.id, 'confirmed')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {l.isCustomSlotRequest ? 'Approve & Book Slot' : 'Approve Test Booking'}
                </button>
                <button
                  type="button"
                  onClick={() => onDecidePendingTestLesson(l.id, 'declined')}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold"
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Booked Upcoming Lessons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Booked Lessons Schedule</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lessons are confirmed instantly when booked by pupils. Add a lesson note and click{' '}
              <strong>✓ Mark Delivered</strong> once completed.
            </p>
          </div>
          {upcomingBooked.length > 0 && (
            <button
              type="button"
              onClick={() => downloadLessonsICS(upcomingBooked, 'instructor-lessons.ics')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
            >
              Export All (.ics)
            </button>
          )}
        </div>

        {upcomingBooked.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming booked lessons scheduled.</p>
        ) : (
          <div className="space-y-3">
            {upcomingBooked.map((l) => (
              <div
                key={l.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">{l.pupilName}</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                      </span>
                      {l.isBlockBooking && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold">
                          10-Lesson Block
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700">
                      <strong>Pick-up:</strong> {l.pickupLocation || l.pickupArea} •{' '}
                      <strong>Drop-off:</strong> {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                    </p>
                    <p className="text-xs text-slate-500">Focus: {l.focusTopic}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onMarkLessonDelivered(l.id, noteDrafts[l.id] || '')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                    >
                      ✓ Mark Delivered
                    </button>
                    <a
                      href={buildGoogleCalendarUrl(l)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold"
                    >
                      + Google Cal
                    </a>
                    <button
                      type="button"
                      onClick={() => onCancelLesson(l.id)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold"
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    value={noteDrafts[l.id] || ''}
                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [l.id]: e.target.value })}
                    placeholder="Optional lesson feedback note for pupil's Previous Lessons diary..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 11. PUPIL LESSONS & BOOKING DASHBOARD (SINGLE, REPEAT & 10-LESSON BLOCK)
// ---------------------------------------------------------------------------
function PupilDashboardView({
  currentUser,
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
  const [repeatIntervalWeeks, setRepeatIntervalWeeks] = useState(0); // 0, 1, 2, 3, 4
  const [repeatCount, setRepeatCount] = useState(4);
  const [focusTopic, setFocusTopic] = useState('Junctions, Roundabouts & Road Positioning');

  // Custom Slot Request Form State (when no slots are available)
  const [showCustomRequestForm, setShowCustomRequestForm] = useState(false);
  const [customRequestTime, setCustomRequestTime] = useState('10:00');
  const [customRequestNote, setCustomRequestNote] = useState('');

  // 10-Lesson Block Builder State
  const [blockDaysOfWeek, setBlockDaysOfWeek] = useState([6]); // Saturday default
  const [blockDefaultTime, setBlockDefaultTime] = useState('10:00');
  const [blockRows, setBlockRows] = useState([]);

  // Reschedule & Cancel/Reschedule Prompt Modals
  const [cancelPromptLesson, setCancelPromptLesson] = useState(null);
  const [rescheduleLesson, setRescheduleLesson] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTodayDateStr());
  const [rescheduleTime, setRescheduleTime] = useState('');

  const rates = useMemo(
    () => getEffectiveRatesForPupil(currentUser, settings),
    [currentUser, settings]
  );

  const locationOptions = useMemo(() => {
    const opts = [];
    if (currentUser.homeAddress && currentUser.homeAddress.trim()) {
      opts.push({
        id: 'home',
        label: `Home: ${currentUser.homeAddress.trim()}`,
        value: currentUser.homeAddress.trim(),
        area: currentUser.postcodeArea || 'PO19',
      });
    }
    if (Array.isArray(currentUser.savedLocations)) {
      currentUser.savedLocations.forEach((loc, idx) => {
        const display = loc.label ? `${loc.label}: ${loc.address}` : loc.address;
        opts.push({
          id: loc.id || `saved-${idx}`,
          label: display,
          value: display,
          area: loc.postcodeArea || currentUser.postcodeArea || 'PO19',
        });
      });
    }
    POSTCODE_AREAS.forEach((p) => {
      opts.push({
        id: `area-${p.code}`,
        label: `Area: ${p.label}`,
        value: p.label,
        area: p.code,
      });
    });
    return opts;
  }, [currentUser]);

  const [pickupChoiceId, setPickupChoiceId] = useState(locationOptions[0]?.id || 'area-PO19');
  const [dropoffChoiceId, setDropoffChoiceId] = useState(locationOptions[0]?.id || 'area-PO19');

  useEffect(() => {
    if (locationOptions.length > 0 && !locationOptions.some((o) => o.id === pickupChoiceId)) {
      setPickupChoiceId(locationOptions[0].id);
    }
    if (locationOptions.length > 0 && !locationOptions.some((o) => o.id === dropoffChoiceId)) {
      setDropoffChoiceId(locationOptions[0].id);
    }
  }, [locationOptions, pickupChoiceId, dropoffChoiceId]);

  const pickupOption =
    locationOptions.find((o) => o.id === pickupChoiceId) || locationOptions[0];
  const dropoffOption =
    locationOptions.find((o) => o.id === dropoffChoiceId) || locationOptions[0];

  const computedSlots = useMemo(
    () =>
      computeSlotAvailability({
        date: selectedDate,
        durationMinutes,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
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
      unavailability,
      rotaEvents,
      settings,
    ]
  );

  // Repeat booking occurrence preview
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
    unavailability,
    rotaEvents,
    settings,
  ]);

  // Generate 10-lesson block dates whenever block start date / preferred weekdays / default time change
  useEffect(() => {
    const activeDays = blockDaysOfWeek.length > 0 ? blockDaysOfWeek : [6];
    const generated = [];
    let cursor = normalizeDateStr(selectedDate) || getTodayDateStr();
    let safety = 0;
    while (generated.length < 10 && safety < 180) {
      const [y, m, d] = cursor.split('-').map(Number);
      const dow = new Date(y, m - 1, d).getDay();
      if (activeDays.includes(dow)) {
        generated.push({ date: cursor, startTime: blockDefaultTime });
      }
      cursor = addDaysToDateStr(cursor, 1);
      safety++;
    }
    setBlockRows(generated);
  }, [selectedDate, blockDaysOfWeek, blockDefaultTime]);

  const evaluatedBlockRows = useMemo(() => {
    return blockRows.map((row) => {
      const daySlots = computeSlotAvailability({
        date: row.date,
        durationMinutes: 60,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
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
  }, [blockRows, pickupOption, dropoffOption, lessons, unavailability, rotaEvents, settings]);

  // Reschedule modal available slots
  const rescheduleSlots = useMemo(() => {
    if (!rescheduleLesson) return [];
    return computeSlotAvailability({
      date: rescheduleDate,
      durationMinutes: Number(rescheduleLesson.durationMinutes) || 60,
      pickupArea: rescheduleLesson.pickupArea || 'PO19',
      dropoffArea: rescheduleLesson.dropoffArea || rescheduleLesson.pickupArea || 'PO19',
      lessons,
      unavailability,
      rotaEvents,
      settings,
      ignoreLessonId: rescheduleLesson.id,
    });
  }, [rescheduleLesson, rescheduleDate, lessons, unavailability, rotaEvents, settings]);

  const myUpcomingLessons = useMemo(
    () =>
      lessons
        .filter(
          (l) =>
            l.pupilId === currentUser.id &&
            (l.status === 'confirmed' || l.status === 'pending') &&
            !l.delivered
        )
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [lessons, currentUser.id]
  );

  const availableSlotCount = useMemo(
    () => computedSlots.filter((s) => s.available).length,
    [computedSlots]
  );

  const handleSingleOrRepeatSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTime) return;

    if (repeatIntervalWeeks === 0) {
      await onCreateBookingRequest(
        [
          {
            date: selectedDate,
            startTime: selectedTime,
            durationMinutes,
            pickupArea: pickupOption?.area || 'PO19',
            pickupLocation: pickupOption?.value || 'Chichester',
            dropoffArea: dropoffOption?.area || 'PO19',
            dropoffLocation: dropoffOption?.value || 'Chichester',
            focusTopic,
          },
        ],
        false
      );
    } else {
      const openOccurrences = repeatPreview
        .filter((r) => r.available)
        .map((r) => ({
          date: r.date,
          startTime: r.startTime,
          durationMinutes,
          pickupArea: pickupOption?.area || 'PO19',
          pickupLocation: pickupOption?.value || 'Chichester',
          dropoffArea: dropoffOption?.area || 'PO19',
          dropoffLocation: dropoffOption?.value || 'Chichester',
          focusTopic,
        }));
      if (openOccurrences.length === 0) return;
      await onCreateBookingRequest(openOccurrences, false);
    }
    setSelectedTime('');
  };

  const handleBlock10Submit = async (e) => {
    e.preventDefault();
    const validRows = evaluatedBlockRows.filter((r) => r.available);
    if (validRows.length !== 10) return;
    await onCreateBookingRequest(
      validRows.map((r, idx) => ({
        date: r.date,
        startTime: r.startTime,
        durationMinutes: 60,
        pickupArea: pickupOption?.area || 'PO19',
        pickupLocation: pickupOption?.value || 'Chichester',
        dropoffArea: dropoffOption?.area || 'PO19',
        dropoffLocation: dropoffOption?.value || 'Chichester',
        focusTopic: `${focusTopic} (Block Session ${idx + 1}/10)`,
      })),
      true
    );
  };

  return (
    <div className="space-y-6">
      {/* Cancel vs Reschedule Prompt Modal */}
      {cancelPromptLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Cancel or Reschedule Lesson?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Your lesson on <strong>{formatDisplayDate(cancelPromptLesson.date)}</strong> at{' '}
              <strong>{cancelPromptLesson.startTime}</strong> is currently booked. Would you like
              to move it to another date/time or cancel it completely?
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
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Reschedule Lesson
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = cancelPromptLesson.id;
                  setCancelPromptLesson(null);
                  await onCancelLesson(id);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Cancel Permanently
              </button>
              <button
                type="button"
                onClick={() => setCancelPromptLesson(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
              >
                Keep
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Lesson Date & Time Modal */}
      {rescheduleLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">Reschedule Lesson</h3>
              <p className="text-xs text-slate-500">
                Choose a new date and available start time for your {rescheduleLesson.durationMinutes}
                -minute lesson.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">New Date</label>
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
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Available Start Times
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto">
                {rescheduleSlots.map((slot) => (
                  <button
                    key={slot.startTime}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setRescheduleTime(slot.startTime)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      !slot.available
                        ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                        : rescheduleTime === slot.startTime
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-800 border-slate-300'
                    }`}
                  >
                    {slot.startTime}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleLesson(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rescheduleTime}
                onClick={async () => {
                  await onRescheduleLesson(rescheduleLesson.id, rescheduleDate, rescheduleTime);
                  setRescheduleLesson(null);
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-40"
              >
                Confirm New Date &amp; Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book a Driving Lesson Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Book a Driving Lesson</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Book single, repeat, or a 10-lesson block within a 30-minute drive of Mark&apos;s
              previous drop-off point.
            </p>
          </div>
          {!currentUser.homeAddress && (
            <button
              type="button"
              onClick={onGoToSettings}
              className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-bold hover:bg-amber-100 self-start sm:self-auto"
            >
              + Add Your Home Street Address in Settings
            </button>
          )}
        </div>

        {/* Booking Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl max-w-md">
          <button
            type="button"
            onClick={() => setBookingMode('single')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
              bookingMode === 'single'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Single / Repeat Lesson
          </button>
          <button
            type="button"
            onClick={() => setBookingMode('block10')}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
              bookingMode === 'block10'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            10-Lesson Block (£{rates.rateBlock10})
          </button>
        </div>

        {/* Shared Pick-Up, Drop-Off & Focus Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Pick-Up Location</label>
            <select
              value={pickupChoiceId}
              onChange={(e) => setPickupChoiceId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            >
              {locationOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Drop-Off Location
            </label>
            <select
              value={dropoffChoiceId}
              onChange={(e) => setDropoffChoiceId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            >
              {locationOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Lesson Focus</label>
            <input
              type="text"
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
          </div>
        </div>

        {/* MODE A: SINGLE OR REPEAT LESSON */}
        {bookingMode === 'single' && (
          <form onSubmit={handleSingleOrRepeatSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Start Lesson Date
                </label>
                <CalendarDateInput
                  value={selectedDate}
                  minDate={getTodayDateStr()}
                  onChange={(newDate) => {
                    setSelectedDate(newDate);
                    setSelectedTime('');
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Lesson Duration
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => {
                    setDurationMinutes(Number(e.target.value));
                    setSelectedTime('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                >
                  <option value={60}>1 Hour (£{rates.rate1h})</option>
                  <option value={90}>1.5 Hours (£{rates.rate1_5h})</option>
                  <option value={120}>2 Hours (£{rates.rate2h})</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Repeat Booking
                </label>
                <select
                  value={repeatIntervalWeeks}
                  onChange={(e) => setRepeatIntervalWeeks(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                >
                  <option value={0}>One-off lesson (no repeat)</option>
                  <option value={1}>Repeat every week</option>
                  <option value={2}>Repeat every 2 weeks</option>
                  <option value={3}>Repeat every 3 weeks</option>
                  <option value={4}>Repeat every 4 weeks</option>
                </select>
              </div>
            </div>

            {repeatIntervalWeeks > 0 && (
              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-sky-800">
                    Repeat Schedule (Every {repeatIntervalWeeks} week
                    {repeatIntervalWeeks > 1 ? 's' : ''})
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-700">Number of lessons:</span>
                    <select
                      value={repeatCount}
                      onChange={(e) => setRepeatCount(Number(e.target.value))}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold"
                    >
                      {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} lessons
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedTime ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {repeatPreview.map((occ) => (
                      <div
                        key={occ.date}
                        className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between ${
                          occ.available
                            ? 'bg-white border-emerald-200 text-slate-800'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        <span className="font-bold">
                          {formatDisplayDate(occ.date)} • {occ.startTime}
                        </span>
                        <span className="font-bold">
                          {occ.available ? '✓ Open' : `✕ ${occ.conflictReason}`}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    Select a start time below to preview all {repeatCount} recurring dates.
                  </p>
                )}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="block text-xs font-bold text-slate-700">
                  Available Start Times on {formatDisplayDate(selectedDate)}
                </label>
                <button
                  type="button"
                  onClick={() => setShowCustomRequestForm((prev) => !prev)}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 underline"
                >
                  {showCustomRequestForm
                    ? 'Hide Custom Slot Request'
                    : "Can't see your preferred time? Request a Slot"}
                </button>
              </div>

              {availableSlotCount === 0 && (
                <div className="mb-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-amber-900">
                      No standard slots are open on {formatDisplayDate(selectedDate)}.
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      You can still submit a slot request with your preferred time and Mark will
                      check if he can fit you in.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCustomRequestForm(true)}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap self-start sm:self-auto"
                  >
                    Request a Slot
                  </button>
                </div>
              )}

              <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {computedSlots.map((slot) => {
                  const isSelected = selectedTime === slot.startTime;
                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      disabled={!slot.available}
                      title={slot.conflictReason || 'Available'}
                      onClick={() => setSelectedTime(slot.startTime)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                        !slot.available
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                          : isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      {slot.startTime}
                    </button>
                  );
                })}
              </div>
            </div>

            {showCustomRequestForm && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-300 space-y-3">
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                    Request a Custom Lesson Slot ({formatDisplayDate(selectedDate)})
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Choose the date and time you would like to book. Mark will receive your request
                    and approve or message you back.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Preferred Time
                    </label>
                    <input
                      type="time"
                      value={customRequestTime}
                      onChange={(e) => setCustomRequestTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Optional Note for Mark
                    </label>
                    <input
                      type="text"
                      value={customRequestNote}
                      onChange={(e) => setCustomRequestNote(e.target.value)}
                      placeholder="e.g. Flexible by 30 mins either side if needed"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!customRequestTime || !onRequestCustomSlot}
                  onClick={async () => {
                    await onRequestCustomSlot({
                      date: selectedDate,
                      startTime: customRequestTime,
                      durationMinutes,
                      pickupArea: pickupOption?.area || 'PO19',
                      pickupLocation: pickupOption?.value || 'Chichester',
                      dropoffArea: dropoffOption?.area || 'PO19',
                      dropoffLocation: dropoffOption?.value || 'Chichester',
                      focusTopic,
                      note: customRequestNote,
                    });
                    setCustomRequestNote('');
                    setShowCustomRequestForm(false);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm disabled:opacity-40"
                >
                  Send Slot Request for {formatDisplayDate(selectedDate)} at {customRequestTime}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedTime}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm disabled:opacity-40"
            >
              {!selectedTime
                ? 'Select an Available Start Time Above'
                : repeatIntervalWeeks === 0
                ? `Confirm ${durationMinutes}min Lesson at ${selectedTime}`
                : `Confirm Available Repeat Lessons (${
                    repeatPreview.filter((r) => r.available).length
                  } of ${repeatCount})`}
            </button>
          </form>
        )}

        {/* MODE B: 10-LESSON BLOCK BOOKING BUILDER */}
        {bookingMode === 'block10' && (
          <form onSubmit={handleBlock10Submit} className="space-y-4">
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-800">
                  10-Lesson Block Builder (£{rates.rateBlock10} total • £
                  {(rates.rateBlock10 / 10).toFixed(2)}/hr)
                </span>
                <span className="text-xs font-bold text-indigo-900">
                  {evaluatedBlockRows.filter((r) => r.available).length} / 10 Slots Available
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Block Start Date
                  </label>
                  <CalendarDateInput
                    value={selectedDate}
                    minDate={getTodayDateStr()}
                    onChange={(d) => setSelectedDate(d)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Default Start Time
                  </label>
                  <select
                    value={blockDefaultTime}
                    onChange={(e) => setBlockDefaultTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {Array.from({ length: 23 }, (_, idx) => minutesToTime(7 * 60 + idx * 30)).map(
                      (t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Preferred Days of Week
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { dow: 1, label: 'Mon' },
                    { dow: 2, label: 'Tue' },
                    { dow: 3, label: 'Wed' },
                    { dow: 4, label: 'Thu' },
                    { dow: 5, label: 'Fri' },
                    { dow: 6, label: 'Sat' },
                    { dow: 0, label: 'Sun' },
                  ].map((d) => {
                    const active = blockDaysOfWeek.includes(d.dow);
                    return (
                      <button
                        key={d.dow}
                        type="button"
                        onClick={() => {
                          setBlockDaysOfWeek((prev) =>
                            prev.includes(d.dow)
                              ? prev.length > 1
                                ? prev.filter((x) => x !== d.dow)
                                : prev
                              : [...prev, d.dow]
                          );
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {evaluatedBlockRows.map((row, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-2 items-center ${
                    row.available
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-red-50/70 border-red-200'
                  }`}
                >
                  <span className="sm:col-span-2 text-xs font-extrabold text-slate-700">
                    Lesson #{idx + 1}
                  </span>
                  <div className="sm:col-span-4">
                    <CalendarDateInput
                      value={row.date}
                      minDate={getTodayDateStr()}
                      onChange={(newD) => {
                        setBlockRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, date: newD } : r))
                        );
                      }}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={row.startTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBlockRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, startTime: val } : r))
                        );
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      {Array.from({ length: 23 }, (_, k) => minutesToTime(7 * 60 + k * 30)).map(
                        (t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div className="sm:col-span-3 text-right">
                    <span
                      className={`text-xs font-bold ${
                        row.available ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {row.available ? '✓ Available' : `✕ ${row.conflictReason}`}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={evaluatedBlockRows.filter((r) => r.available).length !== 10}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm disabled:opacity-40"
            >
              Confirm 10-Lesson Block (£{rates.rateBlock10})
            </button>
          </form>
        )}
      </div>

      {/* Pupil's Upcoming Booked Lessons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900 mb-4">My Upcoming Booked Lessons</h2>
        {myUpcomingLessons.length === 0 ? (
          <p className="text-sm text-slate-500">You have no upcoming booked lessons.</p>
        ) : (
          <div className="space-y-3">
            {myUpcomingLessons.map((l) => (
              <div
                key={l.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {formatDisplayDate(l.date)} at {l.startTime} ({l.durationMinutes} mins)
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${
                        l.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {l.status === 'pending' ? 'Requested (Awaiting Approval)' : 'Confirmed'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    <strong>Pick-up:</strong> {l.pickupLocation || l.pickupArea} •{' '}
                    <strong>Drop-off:</strong> {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRescheduleLesson(l);
                      setRescheduleDate(l.date);
                      setRescheduleTime('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold"
                  >
                    Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelPromptLesson(l)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <a
                    href={buildGoogleCalendarUrl(l)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold"
                  >
                    + Google Cal
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 12. PUPIL DIARY & LESSON COSTS VIEW (BOOKED / PREVIOUS / CANCELLED)
// ---------------------------------------------------------------------------
function PupilLessonDiaryAndCostsView({
  currentUser,
  lessons,
  unavailability,
  rotaEvents,
  settings,
  onRescheduleLesson,
  onCancelLesson,
}) {
  const [subTab, setSubTab] = useState('booked'); // 'booked' | 'previous' | 'cancelled'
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
        .filter((l) => (l.status === 'confirmed' || l.status === 'pending') && !l.delivered)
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

  const hoursCompleted = useMemo(
    () =>
      previousLessons.reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0),
    [previousLessons]
  );

  const hoursBooked = useMemo(
    () =>
      bookedLessons.reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0),
    [bookedLessons]
  );

  const spentTotal = useMemo(
    () =>
      previousLessons.reduce(
        (sum, l) => sum + getLessonPrice(l, settings, currentUser),
        0
      ),
    [previousLessons, settings, currentUser]
  );

  const upcomingTotalCost = useMemo(
    () =>
      bookedLessons.reduce(
        (sum, l) => sum + getLessonPrice(l, settings, currentUser),
        0
      ),
    [bookedLessons, settings, currentUser]
  );

  const rescheduleSlots = useMemo(() => {
    if (!rescheduleLesson) return [];
    return computeSlotAvailability({
      date: rescheduleDate,
      durationMinutes: Number(rescheduleLesson.durationMinutes) || 60,
      pickupArea: rescheduleLesson.pickupArea || 'PO19',
      dropoffArea: rescheduleLesson.dropoffArea || rescheduleLesson.pickupArea || 'PO19',
      lessons,
      unavailability,
      rotaEvents,
      settings,
      ignoreLessonId: rescheduleLesson.id,
    });
  }, [rescheduleLesson, rescheduleDate, lessons, unavailability, rotaEvents, settings]);

  return (
    <div className="space-y-6">
      {/* Cancel vs Reschedule Prompt */}
      {cancelPromptLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Cancel or Reschedule Lesson?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Would you like to reschedule your lesson on{' '}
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
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Reschedule Lesson
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = cancelPromptLesson.id;
                  setCancelPromptLesson(null);
                  await onCancelLesson(id);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Cancel Permanently
              </button>
              <button
                type="button"
                onClick={() => setCancelPromptLesson(null)}
                className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
              >
                Keep
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">Reschedule Lesson</h3>
            <CalendarDateInput
              value={rescheduleDate}
              minDate={getTodayDateStr()}
              onChange={(d) => {
                setRescheduleDate(d);
                setRescheduleTime('');
              }}
            />
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto">
              {rescheduleSlots.map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  disabled={!slot.available}
                  onClick={() => setRescheduleTime(slot.startTime)}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    !slot.available
                      ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                      : rescheduleTime === slot.startTime
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-800 border-slate-300'
                  }`}
                >
                  {slot.startTime}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleLesson(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!rescheduleTime}
                onClick={async () => {
                  await onRescheduleLesson(rescheduleLesson.id, rescheduleDate, rescheduleTime);
                  setRescheduleLesson(null);
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-40"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hours & Lesson Cost Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Hours Completed
          </p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">
            {formatHoursLabel(hoursCompleted)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Hours Booked</p>
          <p className="text-2xl font-extrabold text-sky-600 mt-1">
            {formatHoursLabel(hoursBooked)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Completed Cost
          </p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">£{spentTotal.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Upcoming Booked Cost
          </p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">
            £{upcomingTotalCost.toFixed(2)}
          </p>
        </div>
      </div>

      {/* 3 Segmented Buttons: Lessons Booked / Previous Lessons / Cancelled Lessons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setSubTab('booked')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              subTab === 'booked'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Lessons Booked ({bookedLessons.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('previous')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              subTab === 'previous'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Previous Lessons ({previousLessons.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('cancelled')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              subTab === 'cancelled'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cancelled Lessons ({cancelledLessons.length})
          </button>
        </div>

        {/* Sub-list 1: Lessons Booked */}
        {subTab === 'booked' && (
          <div className="space-y-3">
            {bookedLessons.length === 0 ? (
              <p className="text-sm text-slate-500">No upcoming lessons currently booked.</p>
            ) : (
              bookedLessons.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold">
                        £{getLessonPrice(l, settings, currentUser).toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      <strong>Pick-up:</strong> {l.pickupLocation || l.pickupArea} •{' '}
                      <strong>Drop-off:</strong>{' '}
                      {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleLesson(l);
                        setRescheduleDate(l.date);
                        setRescheduleTime('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-800"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelPromptLesson(l)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-red-200 text-xs font-bold text-red-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Sub-list 2: Previous Lessons (with Instructor Lesson Notes) */}
        {subTab === 'previous' && (
          <div className="space-y-3">
            {previousLessons.length === 0 ? (
              <p className="text-sm text-slate-500">No completed lessons recorded yet.</p>
            ) : (
              previousLessons.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">
                      {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        £{getLessonPrice(l, settings, currentUser).toFixed(2)}
                      </span>
                      <span className="text-xs font-extrabold text-emerald-700">✓ Delivered</span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">Focus: {l.focusTopic}</p>
                  <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
                    <strong className="text-slate-900">Instructor Notes: </strong>
                    {l.instructorNote || 'Completed successfully.'}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Sub-list 3: Cancelled Lessons */}
        {subTab === 'cancelled' && (
          <div className="space-y-3">
            {cancelledLessons.length === 0 ? (
              <p className="text-sm text-slate-500">No cancelled lessons.</p>
            ) : (
              cancelledLessons.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-xl border border-red-200 bg-red-50/40 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                    </p>
                    <p className="text-xs text-slate-600">{l.focusTopic}</p>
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

// ---------------------------------------------------------------------------
// 13. GOOGLE CALENDAR-STYLE DIARY VIEW (INSTRUCTOR MONTH / WEEK / SCHEDULE)
// ---------------------------------------------------------------------------
function GoogleStyleDiaryView({
  isInstructor,
  currentUser,
  lessons,
  unavailability,
  rotaEvents,
}) {
  const [viewMode, setViewMode] = useState('month');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });

  const visibleLessons = useMemo(() => {
    const active = lessons.filter((l) => l.status !== 'cancelled' && l.status !== 'declined');
    if (isInstructor) return active;
    return active.filter((l) => l.pupilId === currentUser.id);
  }, [lessons, isInstructor, currentUser.id]);

  const getEventsForDate = (dateStr) => {
    const dayLessons = visibleLessons.filter((l) => normalizeDateStr(l.date) === dateStr);
    const dayUnavail = isInstructor
      ? unavailability.filter((u) => normalizeDateStr(u.date) === dateStr)
      : [];
    const dayRota = isInstructor
      ? rotaEvents.filter((r) => normalizeDateStr(r.date) === dateStr)
      : [];
    return { dayLessons, dayUnavail, dayRota };
  };

  const navigatePeriod = (dir) => {
    const next = new Date(cursorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else {
      next.setDate(next.getDate() + dir * 7);
    }
    setCursorDate(next);
  };

  const monthGridDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    const days = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      days.push({
        dateObj: d,
        dateStr: dStr,
        inCurrentMonth: d.getMonth() === month,
      });
    }
    return days;
  }, [cursorDate]);

  const weekGridDays = useMemo(() => {
    const dayOffset = (cursorDate.getDay() + 6) % 7;
    const monday = new Date(
      cursorDate.getFullYear(),
      cursorDate.getMonth(),
      cursorDate.getDate() - dayOffset
    );
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      days.push({ dateObj: d, dateStr: dStr });
    }
    return days;
  }, [cursorDate]);

  const selectedDayAgenda = useMemo(
    () => getEventsForDate(selectedDate),
    [selectedDate, visibleLessons, unavailability, rotaEvents, isInstructor]
  );

  const upcomingScheduleLessons = useMemo(() => {
    const today = getTodayDateStr();
    return [...visibleLessons]
      .filter((l) => normalizeDateStr(l.date) >= today)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [visibleLessons]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setCursorDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
              setSelectedDate(getTodayDateStr());
            }}
            className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => navigatePeriod(-1)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-sm font-bold"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => navigatePeriod(1)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-sm font-bold"
          >
            ›
          </button>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 ml-2">
            {cursorDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
          </h2>
        </div>

        <div className="flex items-center bg-slate-100 p-1 rounded-xl">
          {['month', 'week', 'schedule'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                viewMode === mode
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'month' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200 text-center py-2 text-xs font-bold text-slate-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthGridDays.map(({ dateObj, dateStr, inCurrentMonth }) => {
              const { dayLessons, dayUnavail, dayRota } = getEventsForDate(dateStr);
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === getTodayDateStr();

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`min-h-[82px] p-2 border-b border-r border-slate-100 text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'bg-emerald-50/70 ring-2 ring-inset ring-emerald-500'
                      : inCurrentMonth
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-slate-50/60 text-slate-400'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                      isToday ? 'bg-emerald-600 text-white' : ''
                    }`}
                  >
                    {dateObj.getDate()}
                  </span>

                  <div className="space-y-1 w-full mt-1">
                    {dayLessons.some((l) => l.status === 'confirmed') && (
                      <div className="h-1.5 w-full rounded-full bg-emerald-500" />
                    )}
                    {dayLessons.some((l) => l.status === 'pending') && (
                      <div className="h-1.5 w-full rounded-full bg-amber-400" />
                    )}
                    {(dayUnavail.length > 0 || dayRota.length > 0) && (
                      <div className="h-1.5 w-full rounded-full bg-indigo-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'week' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="grid grid-cols-7 divide-x divide-slate-200">
            {weekGridDays.map(({ dateObj, dateStr }) => {
              const { dayLessons, dayUnavail, dayRota } = getEventsForDate(dateStr);
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === getTodayDateStr();

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`min-h-[150px] p-3 text-left flex flex-col justify-between transition-colors ${
                    isSelected ? 'bg-emerald-50/70' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {dateObj.toLocaleDateString('en-GB', { weekday: 'short' })}
                    </p>
                    <span
                      className={`mt-1 inline-flex w-7 h-7 rounded-full text-xs font-bold items-center justify-center ${
                        isToday ? 'bg-emerald-600 text-white' : 'text-slate-900'
                      }`}
                    >
                      {dateObj.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1.5 w-full mt-3">
                    {dayLessons.map((l) => (
                      <div key={l.id} className="space-y-0.5">
                        <div
                          className={`h-1.5 w-full rounded-full ${
                            l.status === 'confirmed' ? 'bg-emerald-500' : 'bg-amber-400'
                          }`}
                        />
                        <p className="text-[10px] font-bold text-slate-700 truncate">
                          {l.startTime} {l.pupilName}
                        </p>
                      </div>
                    ))}
                    {(dayUnavail.length > 0 || dayRota.length > 0) && (
                      <div className="h-1.5 w-full rounded-full bg-indigo-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'schedule' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-slate-900">Upcoming Agenda Schedule</h3>
          {upcomingScheduleLessons.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming lessons on your schedule.</p>
          ) : (
            upcomingScheduleLessons.map((l) => (
              <div
                key={l.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <span className="text-xs font-extrabold uppercase text-emerald-700">
                    {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                  </span>
                  <p className="font-bold text-slate-900 text-sm mt-0.5">
                    {l.pupilName} — {l.focusTopic}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Pick-up: {l.pickupLocation || l.pickupArea} • Drop-off:{' '}
                    {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase bg-emerald-100 text-emerald-800 self-start sm:self-center">
                  {l.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {viewMode !== 'schedule' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            Agenda for {formatDisplayDate(selectedDate)}
          </h3>
          {selectedDayAgenda.dayLessons.length === 0 &&
          selectedDayAgenda.dayUnavail.length === 0 &&
          selectedDayAgenda.dayRota.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing scheduled for this date.</p>
          ) : (
            <div className="space-y-2.5">
              {selectedDayAgenda.dayLessons.map((l) => (
                <div
                  key={l.id}
                  className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {l.startTime} ({l.durationMinutes} mins) — {l.pupilName}
                    </p>
                    <p className="text-xs text-slate-700 mt-0.5">
                      <strong>Pick-up:</strong> {l.pickupLocation || l.pickupArea} •{' '}
                      <strong>Drop-off:</strong>{' '}
                      {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                    </p>
                  </div>
                  <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-white border border-slate-200">
                    {l.status}
                  </span>
                </div>
              ))}

              {selectedDayAgenda.dayRota.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60 text-xs text-indigo-900 font-semibold"
                >
                  Work Rota: {r.title} ({r.allDay ? 'All Day' : `${r.startTime} – ${r.endTime}`}) •
                  Blocks 1h before &amp; 1h after
                </div>
              ))}

              {selectedDayAgenda.dayUnavail.map((u) => (
                <div
                  key={u.id}
                  className="p-3.5 rounded-xl border border-slate-300 bg-slate-100 text-xs text-slate-800 font-semibold"
                >
                  Unavailable: {u.reason} ({u.allDay ? 'All Day' : `${u.startTime} – ${u.endTime}`})
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 14. INSTRUCTOR PUPILS DIRECTORY (HOURS, FUTURE/PAST LESSONS, LICENCE, RATES)
// ---------------------------------------------------------------------------
function InstructorPupilsDirectoryView({
  accounts,
  lessons,
  settings,
  onUpdateAccount,
  onUpdateTopicStatus,
  onUpdateInstructorNotes,
  onMessagePupil,
}) {
  const pupils = useMemo(() => accounts.filter((acc) => acc.role === 'pupil'), [accounts]);
  const [selectedPupilId, setSelectedPupilId] = useState(null);
  const [activeSubView, setActiveSubView] = useState('lessons'); // 'lessons' | 'addresses' | 'licence' | 'rates' | 'syllabus'
  const [lessonFilterTab, setLessonFilterTab] = useState('future'); // 'future' | 'past'

  const selectedPupil = useMemo(
    () => pupils.find((p) => p.id === selectedPupilId) || null,
    [pupils, selectedPupilId]
  );

  // Driving Licence Form State
  const [licenceNumber, setLicenceNumber] = useState('');
  const [licenceExpiry, setLicenceExpiry] = useState('');
  const [dvlaCheckCode, setDvlaCheckCode] = useState('');
  const [needsGlasses, setNeedsGlasses] = useState(false);
  const [licenceVerified, setLicenceVerified] = useState(false);

  // Custom Pupil Lesson Rates State
  const [customRate1h, setCustomRate1h] = useState('');
  const [customRate1_5h, setCustomRate1_5h] = useState('');
  const [customRate2h, setCustomRate2h] = useState('');
  const [customRateBlock10, setCustomRateBlock10] = useState('');

  useEffect(() => {
    if (!selectedPupil) return;
    setLicenceNumber(selectedPupil.licenceNumber || '');
    setLicenceExpiry(selectedPupil.licenceExpiry || '');
    setDvlaCheckCode(selectedPupil.dvlaCheckCode || '');
    setNeedsGlasses(Boolean(selectedPupil.needsGlasses));
    setLicenceVerified(Boolean(selectedPupil.licenceVerified));

    const c = selectedPupil.customRates || {};
    setCustomRate1h(c.rate1h !== undefined ? String(c.rate1h) : '');
    setCustomRate1_5h(c.rate1_5h !== undefined ? String(c.rate1_5h) : '');
    setCustomRate2h(c.rate2h !== undefined ? String(c.rate2h) : '');
    setCustomRateBlock10(c.rateBlock10 !== undefined ? String(c.rateBlock10) : '');
  }, [selectedPupil?.id]);

  const calculateProgressPct = (pupil) => {
    const progressMap = pupil.syllabusProgress || {};
    const total = DVSA_SYLLABUS_TOPICS.length;
    if (!total) return 0;
    let score = 0;
    DVSA_SYLLABUS_TOPICS.forEach((topic) => {
      const status = progressMap[topic.id] || 'not_started';
      if (status === 'introduced') score += 0.33;
      else if (status === 'prompted') score += 0.66;
      else if (status === 'independent') score += 1;
    });
    return Math.round((score / total) * 100);
  };

  const pupilStats = useMemo(() => {
    if (!selectedPupil) {
      return { deliveredHrs: 0, cancelledHrs: 0, bookedHrs: 0, futureLessons: [], pastLessons: [] };
    }
    const pLessons = lessons.filter((l) => l.pupilId === selectedPupil.id);
    const futureLessons = pLessons
      .filter((l) => (l.status === 'confirmed' || l.status === 'pending') && !l.delivered)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
    const pastLessons = pLessons
      .filter((l) => l.delivered || l.status === 'cancelled' || l.status === 'declined')
      .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));

    const deliveredHrs = pLessons
      .filter((l) => l.delivered)
      .reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0);

    const cancelledHrs = pLessons
      .filter((l) => l.status === 'cancelled')
      .reduce((sum, l) => sum + (Number(l.durationMinutes) || 60) / 60, 0);

    const bookedHrs = futureLessons.reduce(
      (sum, l) => sum + (Number(l.durationMinutes) || 60) / 60,
      0
    );

    return { deliveredHrs, cancelledHrs, bookedHrs, futureLessons, pastLessons };
  }, [selectedPupil, lessons]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Pupil Directory</h2>
          <p className="text-sm text-slate-500 mt-1">
            Select a pupil to view their hours delivered/cancelled/booked, upcoming &amp; past
            lessons, addresses, driving licence verification, custom rates, or syllabus progress.
          </p>
        </div>
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
          {pupils.length} {pupils.length === 1 ? 'Registered Pupil' : 'Registered Pupils'}
        </span>
      </div>

      {pupils.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          No pupils registered yet. Once pupils sign up with your portal link, they will appear
          here.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pupils.map((pupil) => {
            const isSelected = pupil.id === selectedPupilId;
            const pct = calculateProgressPct(pupil);

            return (
              <button
                key={pupil.id}
                type="button"
                onClick={() => {
                  setSelectedPupilId(pupil.id);
                  setActiveSubView('lessons');
                }}
                className={`text-left p-5 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                    : 'bg-white text-slate-900 border-slate-200 hover:border-emerald-400 hover:shadow-sm'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base">{pupil.name}</h3>
                    <p
                      className={`text-xs mt-0.5 ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {pupil.postcodeArea || 'Area not set'} • {pupil.email}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      isSelected
                        ? 'bg-emerald-500 text-white'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {pct}% Ready
                  </span>
                </div>

                <div className="mt-4">
                  <div
                    className={`w-full h-2 rounded-full overflow-hidden ${
                      isSelected ? 'bg-slate-700' : 'bg-slate-100'
                    }`}
                  >
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Pupil Full Profile Card */}
      {selectedPupil && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                Selected Pupil
              </span>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{selectedPupil.name}</h3>
              <p className="text-sm text-slate-500">
                {selectedPupil.phone || 'No phone number'} • {selectedPupil.email}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'lessons', label: 'Lessons & Hours' },
                { id: 'addresses', label: 'Pick-up & Drop-off' },
                { id: 'licence', label: 'Driving Licence' },
                { id: 'rates', label: 'Lesson Rates' },
                { id: 'syllabus', label: 'Syllabus & Tests' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setActiveSubView(btn.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                    activeSubView === btn.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {btn.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => onMessagePupil(selectedPupil.id)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-sm"
              >
                Send Message →
              </button>
            </div>
          </div>

          {/* Delivered, Cancelled & Booked Hours Strip */}
          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
            <div>
              <p className="text-lg sm:text-xl font-extrabold text-emerald-700">
                {formatHoursLabel(pupilStats.deliveredHrs)}
              </p>
              <p className="text-xs font-semibold text-slate-500">Delivered</p>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-extrabold text-red-600">
                {formatHoursLabel(pupilStats.cancelledHrs)}
              </p>
              <p className="text-xs font-semibold text-slate-500">Cancelled</p>
            </div>
            <div>
              <p className="text-lg sm:text-xl font-extrabold text-sky-700">
                {formatHoursLabel(pupilStats.bookedHrs)}
              </p>
              <p className="text-xs font-semibold text-slate-500">Booked</p>
            </div>
          </div>

          {/* Sub-View 1: Future & Past Lessons */}
          {activeSubView === 'lessons' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl max-w-md">
                <button
                  type="button"
                  onClick={() => setLessonFilterTab('future')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    lessonFilterTab === 'future'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Future Lessons ({pupilStats.futureLessons.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLessonFilterTab('past')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all ${
                    lessonFilterTab === 'past'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Past Lessons ({pupilStats.pastLessons.length})
                </button>
              </div>

              {lessonFilterTab === 'future' ? (
                pupilStats.futureLessons.length === 0 ? (
                  <p className="text-sm text-slate-500">No future lessons scheduled.</p>
                ) : (
                  <div className="space-y-2.5">
                    {pupilStats.futureLessons.map((l) => (
                      <div
                        key={l.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {formatDisplayDate(l.date)} at {l.startTime} ({l.durationMinutes} mins)
                          </p>
                          <p className="text-xs text-slate-600">
                            Pick-up: {l.pickupLocation || l.pickupArea} • Drop-off:{' '}
                            {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                          </p>
                        </div>
                        <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 self-start sm:self-center">
                          {l.status === 'pending' ? 'Awaiting Test Approval' : 'Booked'}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : pupilStats.pastLessons.length === 0 ? (
                <p className="text-sm text-slate-500">No past lessons recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {pupilStats.pastLessons.map((l) => (
                    <div
                      key={l.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {formatDisplayDate(l.date)} at {l.startTime} ({l.durationMinutes} mins)
                        </p>
                        <p className="text-xs text-slate-600">{l.focusTopic}</p>
                      </div>
                      {l.delivered ? (
                        <span className="text-xs font-extrabold text-emerald-700">Delivered</span>
                      ) : (
                        <span className="text-xs font-extrabold text-red-600">Cancelled</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sub-View 2: Pick-up & Drop-off Addresses */}
          {activeSubView === 'addresses' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Primary Home Address
                </p>
                <p className="text-base font-semibold text-slate-900 mt-1">
                  {selectedPupil.homeAddress || 'Not yet added by pupil'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Postcode Area: {selectedPupil.postcodeArea || 'Not set'}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Saved Alternative Pick-up / Drop-off Locations
                </p>
                {Array.isArray(selectedPupil.savedLocations) &&
                selectedPupil.savedLocations.length > 0 ? (
                  <ul className="mt-2 space-y-2">
                    {selectedPupil.savedLocations.map((loc, idx) => (
                      <li
                        key={loc.id || idx}
                        className="text-sm text-slate-800 bg-white px-3 py-2 rounded-lg border border-slate-200 flex justify-between items-center gap-2"
                      >
                        <span className="font-medium">
                          {loc.label ? `${loc.label}: ${loc.address}` : loc.address}
                        </span>
                        {loc.postcodeArea && (
                          <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded whitespace-nowrap">
                            {loc.postcodeArea}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500 mt-1">
                    No alternative locations saved yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Sub-View 3: DVLA Driving Licence Verification */}
          {activeSubView === 'licence' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    UK Driving Licence &amp; DVLA Check
                  </h4>
                  <p className="text-xs text-slate-500">
                    Pupils can submit their own driver number and DVLA check code in Settings, and
                    you can verify it physically at the start of their first lesson.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    licenceVerified
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}
                >
                  {licenceVerified
                    ? '✓ Physically Verified'
                    : 'Awaiting Physical Sighting at 1st Lesson'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    16-Character Driver Number
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={licenceNumber}
                    onChange={(e) => setLicenceNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. TAYLO957149A99IJ"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Photocard Expiry Date
                  </label>
                  <CalendarDateInput
                    value={licenceExpiry}
                    placeholder="Select expiry date..."
                    allowClear
                    onChange={(val) => setLicenceExpiry(val)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    DVLA Check Code
                  </label>
                  <input
                    type="text"
                    value={dvlaCheckCode}
                    onChange={(e) => setDvlaCheckCode(e.target.value)}
                    placeholder="e.g. X7Y9 2K4M"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={needsGlasses}
                    onChange={(e) => setNeedsGlasses(e.target.checked)}
                  />
                  Glasses / Corrective Lenses Required (01 Code)
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                  <input
                    type="checkbox"
                    checked={licenceVerified}
                    onChange={(e) => setLicenceVerified(e.target.checked)}
                  />
                  Licence Physically Sighted &amp; Eyesight Checked
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdateAccount(selectedPupil.id, {
                    licenceNumber: licenceNumber.trim().toUpperCase(),
                    licenceExpiry,
                    dvlaCheckCode: dvlaCheckCode.trim(),
                    needsGlasses,
                    licenceVerified,
                  })
                }
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Save Driving Licence Record
              </button>
            </div>
          )}

          {/* Sub-View 4: Custom Pupil Lesson Rates */}
          {activeSubView === 'rates' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Custom Lesson Rates for {selectedPupil.name}
                </h4>
                <p className="text-xs text-slate-500">
                  Leave any field blank to use your default school rate (1h: £{settings.rate1h},
                  1.5h: £{settings.rate1_5h}, 2h: £{settings.rate2h}, 10-Block: £
                  {settings.rateBlock10}).
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">1 Hour (£)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={customRate1h}
                    onChange={(e) => setCustomRate1h(e.target.value)}
                    placeholder={String(settings.rate1h)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    1.5 Hours (£)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={customRate1_5h}
                    onChange={(e) => setCustomRate1_5h(e.target.value)}
                    placeholder={String(settings.rate1_5h)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">2 Hours (£)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={customRate2h}
                    onChange={(e) => setCustomRate2h(e.target.value)}
                    placeholder={String(settings.rate2h)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    10-Lesson Block (£)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={customRateBlock10}
                    onChange={(e) => setCustomRateBlock10(e.target.value)}
                    placeholder={String(settings.rateBlock10)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAccount(selectedPupil.id, {
                      customRates: {
                        rate1h: customRate1h,
                        rate1_5h: customRate1_5h,
                        rate2h: customRate2h,
                        rateBlock10: customRateBlock10,
                      },
                    })
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Save Custom Rates
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomRate1h('');
                    setCustomRate1_5h('');
                    setCustomRate2h('');
                    setCustomRateBlock10('');
                    onUpdateAccount(selectedPupil.id, { customRates: {} });
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
                >
                  Reset to School Defaults
                </button>
              </div>
            </div>
          )}

          {/* Sub-View 5: Syllabus & Test Dates */}
          {activeSubView === 'syllabus' && (
            <SyllabusFlowchartView
              currentUser={{ role: 'instructor' }}
              accounts={accounts}
              forcedPupilId={selectedPupil.id}
              onUpdateAccount={onUpdateAccount}
              onUpdateTopicStatus={onUpdateTopicStatus}
              onUpdateInstructorNotes={onUpdateInstructorNotes}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 15. DVSA SYLLABUS & THEORY / PRACTICAL DRIVING TEST VIEW
// ---------------------------------------------------------------------------
function SyllabusFlowchartView({
  currentUser,
  accounts,
  forcedPupilId,
  onUpdateAccount,
  onUpdateTopicStatus,
  onUpdateInstructorNotes,
  onScheduleDrivingTestBooking,
}) {
  const isInstructor = currentUser.role === 'instructor';
  const targetPupil = useMemo(
    () => accounts.find((a) => a.id === forcedPupilId) || currentUser,
    [accounts, forcedPupilId, currentUser]
  );

  const [notesDraft, setNotesDraft] = useState(targetPupil?.instructorNotes || '');
  const [theoryDate, setTheoryDate] = useState(targetPupil?.theoryTestPassedDate || '');
  const [theoryPassedLocked, setTheoryPassedLocked] = useState(
    Boolean(targetPupil?.theoryTestPassedLocked)
  );

  const [drivingDate, setDrivingDate] = useState(targetPupil?.drivingTestScheduledDate || '');
  const [drivingTime, setDrivingTime] = useState(targetPupil?.drivingTestTime || '10:14');
  const [drivingCentreId, setDrivingCentreId] = useState('chichester');

  useEffect(() => {
    setNotesDraft(targetPupil?.instructorNotes || '');
    setTheoryDate(targetPupil?.theoryTestPassedDate || '');
    setTheoryPassedLocked(Boolean(targetPupil?.theoryTestPassedLocked));
    setDrivingDate(targetPupil?.drivingTestScheduledDate || '');
    setDrivingTime(targetPupil?.drivingTestTime || '10:14');
  }, [
    targetPupil?.id,
    targetPupil?.instructorNotes,
    targetPupil?.theoryTestPassedDate,
    targetPupil?.theoryTestPassedLocked,
    targetPupil?.drivingTestScheduledDate,
    targetPupil?.drivingTestTime,
  ]);

  const progressMap = targetPupil?.syllabusProgress || {};

  const categories = useMemo(() => {
    const map = {};
    DVSA_SYLLABUS_TOPICS.forEach((t) => {
      if (!map[t.category]) map[t.category] = [];
      map[t.category].push(t);
    });
    return Object.entries(map);
  }, []);

  const handleCycleStatus = (topicId) => {
    if (!isInstructor || !targetPupil) return;
    const current = progressMap[topicId] || 'not_started';
    const nextIdx = (STATUS_CYCLE.indexOf(current) + 1) % STATUS_CYCLE.length;
    onUpdateTopicStatus(targetPupil.id, topicId, STATUS_CYCLE[nextIdx]);
  };

  return (
    <div className="space-y-6">
      {/* Theory Test & Practical Driving Test Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Theory Test &amp; Practical Driving Test — {targetPupil?.name}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Enter your Theory Test date and tick <strong>Passed on this date</strong> once passed to
            unlock Practical Driving Test booking.
          </p>
        </div>

        {/* 1. Theory Test Section */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Theory Test Date
              </label>
              {theoryPassedLocked && !isInstructor ? (
                <div className="px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 text-sm font-bold flex items-center justify-between">
                  <span>{formatShortUKDate(theoryDate)}</span>
                  <span className="text-xs">🔒 Locked (Passed)</span>
                </div>
              ) : (
                <CalendarDateInput
                  value={theoryDate}
                  placeholder="Select Theory Test date..."
                  allowClear
                  onChange={(d) => setTheoryDate(d)}
                />
              )}
            </div>

            <label className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800 pb-2">
              <input
                type="checkbox"
                disabled={!theoryDate || (theoryPassedLocked && !isInstructor)}
                checked={theoryPassedLocked}
                onChange={(e) => setTheoryPassedLocked(e.target.checked)}
              />
              Passed on this date
            </label>

            {(!theoryPassedLocked || isInstructor) && (
              <button
                type="button"
                disabled={!theoryDate}
                onClick={() =>
                  onUpdateAccount(targetPupil.id, {
                    theoryTestPassedDate: theoryDate,
                    theoryTestPassedLocked: theoryPassedLocked,
                  })
                }
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40"
              >
                Save Theory Test
              </button>
            )}
          </div>
        </div>

        {/* 2. Practical Driving Test Section (Locked until Theory Test Passed is ticked) */}
        <div
          className={`p-4 rounded-2xl border space-y-3 ${
            theoryPassedLocked
              ? 'bg-slate-50 border-slate-200'
              : 'bg-slate-100/70 border-slate-200 opacity-65'
          }`}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Practical Driving Test Booking
            </h4>
            {!theoryPassedLocked && (
              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                🔒 Unlocks once Theory Test Passed is ticked
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Driving Test Date
              </label>
              {theoryPassedLocked ? (
                <CalendarDateInput
                  value={drivingDate}
                  minDate={getTodayDateStr()}
                  placeholder="Select Driving Test date..."
                  onChange={(d) => setDrivingDate(d)}
                />
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-200/70 text-slate-400 text-sm">
                  Locked
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Driving Test Time
              </label>
              <input
                type="time"
                disabled={!theoryPassedLocked}
                value={drivingTime}
                onChange={(e) => setDrivingTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm disabled:bg-slate-200/70"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                DVSA Test Centre
              </label>
              <select
                disabled={!theoryPassedLocked}
                value={drivingCentreId}
                onChange={(e) => setDrivingCentreId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm disabled:bg-slate-200/70"
              >
                {DVSA_TEST_CENTRES.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {theoryPassedLocked && !isInstructor && onScheduleDrivingTestBooking && (
            <button
              type="button"
              disabled={!drivingDate || !drivingTime}
              onClick={() =>
                onScheduleDrivingTestBooking({
                  testDate: drivingDate,
                  testTime: drivingTime,
                  testCentreId: drivingCentreId,
                })
              }
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-40"
            >
              Submit Driving Test &amp; Check Instructor Diary
            </button>
          )}
        </div>
      </div>

      {/* DVSA 27-Topic Syllabus Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-bold text-slate-900">
          DVSA 27-Topic Syllabus Progress — {targetPupil?.name}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          {isInstructor
            ? 'Click any skill below to cycle progress: Not Started → Introduced → Prompted → Independent.'
            : 'Track your driving test readiness across all 27 DVSA syllabus skills.'}
        </p>

        <div className="mt-5 space-y-5">
          {categories.map(([catName, topics]) => (
            <div key={catName} className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                {catName}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {topics.map((topic) => {
                  const status = progressMap[topic.id] || 'not_started';
                  const meta = STATUS_META[status];
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      disabled={!isInstructor}
                      onClick={() => handleCycleStatus(topic.id)}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                        isInstructor
                          ? 'hover:border-slate-400 cursor-pointer bg-slate-50/70'
                          : 'bg-slate-50/70 cursor-default'
                      } border-slate-200`}
                    >
                      <span className="text-xs font-bold text-slate-800">{topic.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Instructor Feedback Notes */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h4 className="text-sm font-bold text-slate-900 mb-2">Instructor Feedback &amp; Notes</h4>
        {isInstructor ? (
          <div className="space-y-3">
            <textarea
              rows={3}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Write overall syllabus feedback or next lesson goals..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
            <button
              type="button"
              onClick={() => onUpdateInstructorNotes(targetPupil.id, notesDraft)}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              Save Instructor Notes
            </button>
          </div>
        ) : (
          <p className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200">
            {targetPupil?.instructorNotes || 'No instructor notes recorded yet.'}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 16. MESSAGING CENTER VIEW (UNREAD BADGES & AUTO-MARK READ)
// ---------------------------------------------------------------------------
function MessagingCenterView({
  currentUser,
  accounts,
  messages,
  initialRecipientId,
  onSendMessage,
  onMarkThreadRead,
}) {
  const isInstructor = currentUser.role === 'instructor';
  const contacts = useMemo(() => {
    if (isInstructor) return accounts.filter((a) => a.role === 'pupil');
    return accounts.filter((a) => a.role === 'instructor');
  }, [accounts, isInstructor]);

  const [selectedRecipientId, setSelectedRecipientId] = useState(
    initialRecipientId || contacts[0]?.id || ''
  );
  const [draftText, setDraftText] = useState('');

  useEffect(() => {
    if (initialRecipientId) {
      setSelectedRecipientId(initialRecipientId);
    } else if (!selectedRecipientId && contacts.length > 0) {
      setSelectedRecipientId(contacts[0].id);
    }
  }, [initialRecipientId, contacts, selectedRecipientId]);

  const activeContact = contacts.find((c) => c.id === selectedRecipientId) || contacts[0];

  // Mark active thread messages as read whenever viewing that thread
  useEffect(() => {
    if (activeContact) {
      onMarkThreadRead(activeContact.id);
    }
    if (!isInstructor) {
      onMarkThreadRead('system');
    }
  }, [activeContact?.id, messages.length, isInstructor]);

  const threadMessages = useMemo(() => {
    if (!activeContact && isInstructor) return [];
    return messages.filter(
      (m) =>
        (activeContact &&
          ((m.senderId === currentUser.id && m.recipientId === activeContact.id) ||
            (m.senderId === activeContact.id && m.recipientId === currentUser.id))) ||
        (m.recipientId === currentUser.id && m.senderId === 'system' && !isInstructor)
    );
  }, [messages, currentUser.id, activeContact, isInstructor]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!activeContact || !draftText.trim()) return;
    await onSendMessage(activeContact.id, draftText);
    setDraftText('');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[460px]">
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50 p-4 space-y-2">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 px-2">
          {isInstructor ? 'Pupil Conversations' : 'Instructor'}
        </h3>
        {contacts.length === 0 ? (
          <p className="text-xs text-slate-500 px-2 py-4">No contacts available yet.</p>
        ) : (
          contacts.map((c) => {
            const unreadFromContact = messages.filter(
              (m) => m.senderId === c.id && m.recipientId === currentUser.id && m.read === false
            ).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedRecipientId(c.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-between gap-2 ${
                  activeContact?.id === c.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white text-slate-800 border border-slate-200 hover:border-emerald-400'
                }`}
              >
                <div>
                  <div>{c.name}</div>
                  <div
                    className={`text-[11px] font-normal ${
                      activeContact?.id === c.id ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {c.postcodeArea || c.email}
                  </div>
                </div>
                {unreadFromContact > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                    {unreadFromContact}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      <div className="md:col-span-8 flex flex-col justify-between p-4 sm:p-6">
        <div className="border-b border-slate-100 pb-3 mb-4">
          <h3 className="font-bold text-slate-900">
            {activeContact ? activeContact.name : SCHOOL_NAME}
          </h3>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto max-h-[300px] pr-1">
          {threadMessages.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-10">
              No messages yet. Send a message below to start the conversation.
            </p>
          ) : (
            threadMessages.map((m) => {
              const mine = m.senderId === currentUser.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm ${
                      mine
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-900 border border-slate-200'
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">
                    {m.senderName}{' '}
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

        <form onSubmit={handleSend} className="mt-4 pt-3 border-t border-slate-100 flex gap-2">
          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
          />
          <button
            type="submit"
            disabled={!activeContact || !draftText.trim()}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 17. SETTINGS TAB (PUPIL LICENCE + DVLA CODE, ADDRESSES, PRICING, T&CS, DELETE)
// ---------------------------------------------------------------------------
function AccountAndCalendarSettingsView({
  currentUser,
  accounts,
  lessons,
  unavailability,
  rotaEvents,
  settings,
  onUpdateAccount,
  onDeleteAccount,
  onSendMessage,
  onAddUnavailabilityRange,
  onDeleteUnavailability,
  onSaveSettings,
  onImportRotaEvents,
}) {
  const isInstructor = currentUser.role === 'instructor';

  // Pupil Profile & Address State
  const [homeAddress, setHomeAddress] = useState(currentUser.homeAddress || '');
  const [postcodeArea, setPostcodeArea] = useState(currentUser.postcodeArea || 'PO19');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [newLocLabel, setNewLocLabel] = useState('');
  const [newLocAddress, setNewLocAddress] = useState('');
  const [newLocArea, setNewLocArea] = useState(currentUser.postcodeArea || 'PO19');

  // Pupil Driving Licence & DVLA Check Code State
  const [pupilLicenceNumber, setPupilLicenceNumber] = useState(
    currentUser.licenceNumber || ''
  );
  const [pupilLicenceExpiry, setPupilLicenceExpiry] = useState(
    currentUser.licenceExpiry || ''
  );
  const [pupilDvlaCode, setPupilDvlaCode] = useState(currentUser.dvlaCheckCode || '');
  const [pupilNeedsGlasses, setPupilNeedsGlasses] = useState(
    Boolean(currentUser.needsGlasses)
  );

  // Instructor Unavailability, Rota & Settings State
  const [fromDate, setFromDate] = useState(getTodayDateStr());
  const [toDate, setToDate] = useState(getTodayDateStr());
  const [allDayBlock, setAllDayBlock] = useState(true);
  const [blockStartTime, setBlockStartTime] = useState('07:00');
  const [blockEndTime, setBlockEndTime] = useState('18:00');
  const [blockReason, setBlockReason] = useState('Holiday / Personal Appointment');

  const [rotaUrl, setRotaUrl] = useState(settings.rotaFeedUrl || '');
  const [pasteIcsText, setPasteIcsText] = useState('');
  const [syncingRota, setSyncingRota] = useState(false);
  const [rotaError, setRotaError] = useState('');

  const [localSettings, setLocalSettings] = useState(settings);
  const [termsDraft, setTermsDraft] = useState(
    settings.termsAndConditions || DEFAULT_TERMS_AND_CONDITIONS
  );
  const [deleteTargetAccount, setDeleteTargetAccount] = useState(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    setLocalSettings(settings);
    setTermsDraft(settings.termsAndConditions || DEFAULT_TERMS_AND_CONDITIONS);
    if (settings.rotaFeedUrl && !rotaUrl) setRotaUrl(settings.rotaFeedUrl);
  }, [settings]);

  const handleSavePupilProfile = async (e) => {
    e.preventDefault();
    await onUpdateAccount(currentUser.id, {
      homeAddress: homeAddress.trim(),
      postcodeArea,
      phone: phone.trim(),
    });
  };

  const handleAddAlternativeLocation = async (e) => {
    e.preventDefault();
    if (!newLocAddress.trim()) return;
    const existing = Array.isArray(currentUser.savedLocations) ? currentUser.savedLocations : [];
    const updated = [
      ...existing,
      {
        id: `loc-${Date.now()}`,
        label: newLocLabel.trim() || 'Alternative Location',
        address: newLocAddress.trim(),
        postcodeArea: newLocArea,
      },
    ];
    await onUpdateAccount(currentUser.id, { savedLocations: updated });
    setNewLocLabel('');
    setNewLocAddress('');
  };

  const handleRemoveAlternativeLocation = async (locId) => {
    const existing = Array.isArray(currentUser.savedLocations) ? currentUser.savedLocations : [];
    await onUpdateAccount(currentUser.id, {
      savedLocations: existing.filter((l) => l.id !== locId),
    });
  };

  const handleSaveAndSendPupilLicence = async (sendCodeToInstructor = false) => {
    const cleanNum = pupilLicenceNumber.trim().toUpperCase();
    const cleanCode = pupilDvlaCode.trim();
    await onUpdateAccount(currentUser.id, {
      licenceNumber: cleanNum,
      licenceExpiry: pupilLicenceExpiry,
      dvlaCheckCode: cleanCode,
      needsGlasses: pupilNeedsGlasses,
    });

    if (sendCodeToInstructor) {
      const instructor = accounts.find((a) => a.role === 'instructor');
      if (instructor) {
        await onSendMessage(
          instructor.id,
          `DVLA Driving Licence & Check Code from ${currentUser.name}:\n• Driver Number: ${
            cleanNum || 'Not entered'
          }\n• Photocard Expiry: ${
            pupilLicenceExpiry ? formatShortUKDate(pupilLicenceExpiry) : 'Not entered'
          }\n• DVLA Check Code: ${cleanCode || 'Not entered'}\n• Glasses/Lenses Needed: ${
            pupilNeedsGlasses ? 'Yes' : 'No'
          }\n(Ready for physical sighting at the start of our first lesson.)`
        );
      }
    }
  };

  const handleSyncRotaUrl = async () => {
    if (!rotaUrl.trim()) return;
    setSyncingRota(true);
    setRotaError('');
    let rawInput = rotaUrl.trim().replace(/^webcal:\/\//i, 'https://');

    // If user pasted a Google Calendar ID (e.g. xxx@import.calendar.google.com), convert it automatically to Google's .ics URL
    if (!rawInput.startsWith('http') && rawInput.includes('@')) {
      rawInput = `https://calendar.google.com/calendar/ical/${encodeURIComponent(rawInput)}/public/basic.ics`;
      setRotaUrl(rawInput);
    }

    const normalizedUrl = rawInput;

    const proxies = [
      (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
      (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
      (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`,
    ];

    let fetchedText = '';
    for (const makeProxy of proxies) {
      try {
        const res = await fetch(makeProxy(normalizedUrl));
        if (res.ok) {
          const txt = await res.text();
          if (txt && txt.includes('BEGIN:VCALENDAR')) {
            fetchedText = txt;
            break;
          }
        }
      } catch (_) {}
    }

    if (!fetchedText) {
      setRotaError(
        'Could not fetch directly due to S3/CORS restrictions. Click "Download .ics File" below, then upload it using "Upload .ics File".'
      );
      setSyncingRota(false);
      return;
    }

    const parsed = parseICSFeedEvents(fetchedText);
    await onImportRotaEvents(parsed, normalizedUrl);
    setSyncingRota(false);
  };

  const handleUploadICSFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseICSFeedEvents(text);
    await onImportRotaEvents(parsed, rotaUrl);
    setRotaError('');
  };

  const handleImportPastedICS = async () => {
    if (!pasteIcsText.trim()) return;
    const parsed = parseICSFeedEvents(pasteIcsText);
    await onImportRotaEvents(parsed, rotaUrl);
    setPasteIcsText('');
    setRotaError('');
  };

  const pupilConfirmedLessons = useMemo(
    () => lessons.filter((l) => l.pupilId === currentUser.id && l.status === 'confirmed'),
    [lessons, currentUser.id]
  );

  const otherInstructors = useMemo(
    () => accounts.filter((a) => a.role === 'instructor' && a.id !== currentUser.id),
    [accounts, currentUser.id]
  );

  const totalInstructorsCount = useMemo(
    () => accounts.filter((a) => a.role === 'instructor').length,
    [accounts]
  );

  const handleConfirmDeleteAccount = async () => {
    if (!deleteTargetAccount) return;
    setDeletingAccount(true);
    try {
      await onDeleteAccount(deleteTargetAccount.id);
      setDeleteTargetAccount(null);
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Confirm Account Deletion Pop-Up Box */}
      {deleteTargetAccount && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center font-black text-lg">
                !
              </div>
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">
                  Confirm Account Deletion
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Delete{' '}
                  {deleteTargetAccount.id === currentUser.id
                    ? 'Your'
                    : `${deleteTargetAccount.name}'s`}{' '}
                  Account?
                </h3>
              </div>
            </div>

            {deleteTargetAccount.role === 'pupil' ? (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-900 space-y-1.5">
                <p className="font-bold">
                  All lessons for this pupil (booked, completed, and cancelled) will be permanently
                  removed.
                </p>
                <p>
                  All of their diary slots will be freed up immediately, and remaining pupils will
                  receive an automatic message letting them know new slots have become available.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950 space-y-1.5">
                <p className="font-bold">
                  This will permanently delete the instructor account for{' '}
                  {deleteTargetAccount.name}.
                </p>
                {totalInstructorsCount <= 1 && (
                  <p className="text-red-700 font-bold">
                    Warning: Because this is the last remaining instructor account, all pupils
                    will automatically receive a message stating that {SCHOOL_NAME} has closed.
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteTargetAccount(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold"
              >
                Keep Account
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleConfirmDeleteAccount}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
              >
                {deletingAccount ? 'Deleting Account...' : 'Yes, Delete Account Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PUPIL SETTINGS */}
      {!isInstructor && (
        <>
          {/* 1. Home Address & Contact Details */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                My Home Address &amp; Contact Details
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Enter your full street address so Mark knows where to pick you up for lessons.
              </p>
            </div>

            <form onSubmit={handleSavePupilProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Home Pick-Up Address
                </label>
                <input
                  type="text"
                  value={homeAddress}
                  onChange={(e) => setHomeAddress(e.target.value)}
                  placeholder="e.g. 14 Westgate, Chichester, West Sussex, PO19 3EU"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Home Postcode Area
                  </label>
                  <select
                    value={postcodeArea}
                    onChange={(e) => setPostcodeArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  >
                    {POSTCODE_AREAS.map((area) => (
                      <option key={area.code} value={area.code}>
                        {area.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Phone Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="07700 900123"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Save Home Address &amp; Details
              </button>
            </form>
          </div>

          {/* 2. Pupil Driving Licence Details & DVLA Check Code */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  My UK Driving Licence &amp; DVLA Check Code
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter your provisional licence details and DVLA check code ahead of your first
                  lesson so Mark can verify it when he sees your photocard in person.
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  currentUser.licenceVerified
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}
              >
                {currentUser.licenceVerified
                  ? '✓ Verified by Instructor'
                  : 'To Be Sighted at 1st Lesson'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  16-Character Driver Number
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={pupilLicenceNumber}
                  onChange={(e) => setPupilLicenceNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. TAYLO957149A99IJ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Photocard Expiry Date
                </label>
                <CalendarDateInput
                  value={pupilLicenceExpiry}
                  placeholder="Select expiry date..."
                  allowClear
                  onChange={(d) => setPupilLicenceExpiry(d)}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  DVLA Check Code
                </label>
                <input
                  type="text"
                  value={pupilDvlaCode}
                  onChange={(e) => setPupilDvlaCode(e.target.value)}
                  placeholder="Generate on gov.uk"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={pupilNeedsGlasses}
                  onChange={(e) => setPupilNeedsGlasses(e.target.checked)}
                />
                I wear glasses or contact lenses for driving
              </label>

              <a
                href="https://www.gov.uk/view-driving-licence"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-sky-700 hover:underline"
              >
                Get a DVLA Check Code on GOV.UK ↗
              </a>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => handleSaveAndSendPupilLicence(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                Save Licence Details
              </button>
              <button
                type="button"
                onClick={() => handleSaveAndSendPupilLicence(true)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
              >
                Save &amp; Send Check Code to Instructor →
              </button>
            </div>
          </div>

          {/* 3. Saved Alternative Pick-up & Drop-off Locations */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Saved Alternative Pick-Up &amp; Drop-Off Locations
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Save college, workplace, or family addresses so you can pick them from the dropdown
                when booking a lesson.
              </p>
            </div>

            <form
              onSubmit={handleAddAlternativeLocation}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3"
            >
              <input
                type="text"
                value={newLocLabel}
                onChange={(e) => setNewLocLabel(e.target.value)}
                placeholder="Label (e.g. College / Work)"
                className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <input
                type="text"
                required
                value={newLocAddress}
                onChange={(e) => setNewLocAddress(e.target.value)}
                placeholder="Full Address & Postcode"
                className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <select
                value={newLocArea}
                onChange={(e) => setNewLocArea(e.target.value)}
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              >
                {POSTCODE_AREAS.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                + Add Location
              </button>
            </form>

            {Array.isArray(currentUser.savedLocations) && currentUser.savedLocations.length > 0 && (
              <div className="space-y-2">
                {currentUser.savedLocations.map((loc) => (
                  <div
                    key={loc.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-bold text-slate-900">{loc.label}: </span>
                      <span className="text-xs text-slate-700">{loc.address}</span>
                      <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                        {loc.postcodeArea}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveAlternativeLocation(loc.id)}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Pupil Calendar Export */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Sync Lessons to Your Phone Calendar</h2>
            <p className="text-xs text-slate-500">
              Download an `.ics` file for Apple Calendar / Outlook or add confirmed lessons
              directly to Google Calendar.
            </p>
            <button
              type="button"
              disabled={pupilConfirmedLessons.length === 0}
              onClick={() => downloadLessonsICS(pupilConfirmedLessons, 'my-driving-lessons.ics')}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40"
            >
              Download All Confirmed Lessons (.ics)
            </button>
          </div>

          {/* 5. Delete Own Pupil Account */}
          <div className="bg-white rounded-2xl border border-red-200 p-6 shadow-sm space-y-3">
            <h2 className="text-lg font-bold text-red-700">Delete My Pupil Account</h2>
            <p className="text-xs text-slate-600">
              Permanently remove your pupil profile from {SCHOOL_NAME}. All upcoming booked
              lessons will be cancelled and freed up for other pupils.
            </p>
            <button
              type="button"
              onClick={() => setDeleteTargetAccount(currentUser)}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
            >
              Delete My Account
            </button>
          </div>
        </>
      )}

      {/* INSTRUCTOR SETTINGS */}
      {isInstructor && (
        <>
          {/* 1. Price Per Lesson */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Price Per Lesson (School Rates)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Set your standard rates per lesson duration and 10-lesson block booking. (You can
                also override rates for individual pupils in the Pupils tab.)
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">1 Hour (£)</label>
                <input
                  type="number"
                  step="0.5"
                  value={localSettings.rate1h ?? 38}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, rate1h: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">1.5 Hours (£)</label>
                <input
                  type="number"
                  step="0.5"
                  value={localSettings.rate1_5h ?? 57}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, rate1_5h: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">2 Hours (£)</label>
                <input
                  type="number"
                  step="0.5"
                  value={localSettings.rate2h ?? 75}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, rate2h: Number(e.target.value) })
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
                  step="1"
                  value={localSettings.rateBlock10 ?? 360}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, rateBlock10: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSaveSettings(localSettings)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Save Lesson Prices
            </button>
          </div>

          {/* 2. Work Rota / Connecteam .ics Sync */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Work Rota &amp; External Calendar Sync (.ics)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Imports all shifts from your Connecteam or Google `.ics` feed and automatically
                blocks <strong>1 hour before</strong> and <strong>1 hour after</strong> every shift.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={rotaUrl}
                onChange={(e) => setRotaUrl(e.target.value)}
                placeholder="https://...Connecteam_Coach_Driver_Rota.ics"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              />
              <button
                type="button"
                disabled={syncingRota}
                onClick={handleSyncRotaUrl}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
              >
                {syncingRota ? 'Syncing...' : 'Sync Rota URL Now'}
              </button>
            </div>

            {rotaError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3 rounded-xl font-medium">
                {rotaError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {rotaUrl && (
                <a
                  href={rotaUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                >
                  Download .ics File
                </a>
              )}
              <label className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
                Upload Downloaded .ics File
                <input
                  type="file"
                  accept=".ics,text/calendar"
                  onChange={handleUploadICSFile}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-slate-500">
                Currently blocking <strong>{rotaEvents.length}</strong> imported shift segment(s).
                {settings.lastRotaSync ? ` Last synced: ${settings.lastRotaSync}` : ''}
              </span>
            </div>

            <details className="text-xs text-slate-600">
              <summary className="cursor-pointer font-bold text-slate-700">
                Or Paste Raw .ics Calendar Text
              </summary>
              <div className="mt-2 space-y-2">
                <textarea
                  rows={3}
                  value={pasteIcsText}
                  onChange={(e) => setPasteIcsText(e.target.value)}
                  placeholder="Paste BEGIN:VCALENDAR ... END:VCALENDAR text here"
                  className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleImportPastedICS}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-800 text-white font-bold"
                >
                  Import Pasted .ics Text
                </button>
              </div>
            </details>

            <details className="text-xs text-slate-700 bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5">
              <summary className="cursor-pointer font-extrabold text-indigo-950">
                ⚡ Hands-Free Hourly Auto-Sync Setup (Free Google Apps Script)
              </summary>
              <div className="mt-2.5 space-y-2 leading-relaxed">
                <p>
                  Because Google locks permissions on imported Connecteam calendars, you can run
                  this free script inside your own Google account to read your private Connecteam
                  calendar every hour and push shifts straight into Firebase automatically:
                </p>
                <ol className="list-decimal ml-4 space-y-1">
                  <li>
                    Go to{' '}
                    <a
                      href="https://script.google.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-700 font-bold underline"
                    >
                      script.google.com
                    </a>{' '}
                    and click <strong>New project</strong>.
                  </li>
                  <li>
                    Paste the script below (replace <code>YOUR_FIREBASE_PROJECT_ID</code> with your
                    Firebase Project ID from Vercel), click <strong>Save</strong>, and click{' '}
                    <strong>Run</strong> once to authorise Google Calendar access.
                  </li>
                  <li>
                    Click the <strong>Triggers (⏰)</strong> icon on the left →{' '}
                    <strong>+ Add Trigger</strong> → choose <code>syncConnecteamToDrivingApp</code>{' '}
                    → <strong>Time-driven → Hour timer → Every hour</strong>.
                  </li>
                </ol>
                <pre className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 text-[11px] overflow-x-auto select-all">
{`function syncConnecteamToDrivingApp() {
  const CALENDAR_ID = "40fm8ke545of3e7e6583opmnj5sr2qbu@import.calendar.google.com";
  const PROJECT_ID = "YOUR_FIREBASE_PROJECT_ID";
  const cal = CalendarApp.getCalendarById(CALENDAR_ID);
  const start = new Date();
  const end = new Date(start.getTime() + 60 * 24 * 60 * 60 * 1000);
  const events = cal.getEvents(start, end);
  const baseUrl = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/rotaEvents";

  const existing = JSON.parse(UrlFetchApp.fetch(baseUrl).getContentText());
  (existing.documents || []).forEach(doc => {
    UrlFetchApp.fetch("https://firestore.googleapis.com/v1/" + doc.name, { method: "delete" });
  });

  events.forEach(ev => {
    const s = ev.getStartTime();
    const e = ev.getEndTime();
    const dStr = Utilities.formatDate(s, "Europe/London", "yyyy-MM-dd");
    const st = Utilities.formatDate(s, "Europe/London", "HH:mm");
    const et = Utilities.formatDate(e, "Europe/London", "HH:mm");
    UrlFetchApp.fetch(baseUrl, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        fields: {
          date: { stringValue: dStr },
          startTime: { stringValue: st },
          endTime: { stringValue: et },
          allDay: { booleanValue: ev.isAllDayEvent() },
          title: { stringValue: ev.getTitle() || "Work Rota Shift" }
        }
      })
    });
  });
}`}
                </pre>
              </div>
            </details>
          </div>

          {/* 3. Multi-Day Holiday & Appointment Unavailability */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Holiday &amp; Personal Unavailability Blocks
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onAddUnavailabilityRange({
                  fromDate,
                  toDate,
                  allDay: allDayBlock,
                  startTime: blockStartTime,
                  endTime: blockEndTime,
                  reason: blockReason,
                });
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">From Date</label>
                  <CalendarDateInput
                    value={fromDate}
                    onChange={(newFrom) => {
                      setFromDate(newFrom);
                      if (newFrom && (!toDate || newFrom > toDate)) setToDate(newFrom);
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">To Date</label>
                  <CalendarDateInput
                    value={toDate}
                    minDate={fromDate}
                    onChange={(newTo) => setToDate(newTo)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reason</label>
                  <input
                    type="text"
                    value={blockReason}
                    onChange={(e) => setBlockReason(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={allDayBlock}
                    onChange={(e) => setAllDayBlock(e.target.checked)}
                  />
                  Block Entire Day(s)
                </label>

                {!allDayBlock && (
                  <div className="flex items-center gap-2 text-xs">
                    <input
                      type="time"
                      value={blockStartTime}
                      onChange={(e) => setBlockStartTime(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                    />
                    <span>to</span>
                    <input
                      type="time"
                      value={blockEndTime}
                      onChange={(e) => setBlockEndTime(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  Block Dates on Calendar
                </button>
              </div>
            </form>

            {unavailability.length > 0 && (
              <div className="space-y-2 pt-2">
                {unavailability.map((u) => (
                  <div
                    key={u.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <span>
                      <strong>{formatDisplayDate(u.date)}</strong> — {u.reason} (
                      {u.allDay ? 'All Day' : `${u.startTime}–${u.endTime}`})
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteUnavailability(u.id)}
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
                <h2 className="text-lg font-bold text-slate-900">Pupil Terms &amp; Conditions</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shown to every new pupil immediately after they sign up. Edit anytime below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTermsDraft(DEFAULT_TERMS_AND_CONDITIONS)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Reset to Default Template
              </button>
            </div>

            <textarea
              rows={8}
              value={termsDraft}
              onChange={(e) => setTermsDraft(e.target.value)}
              className="w-full p-3.5 rounded-2xl border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm leading-relaxed"
            />

            <button
              type="button"
              onClick={() =>
                onSaveSettings({ ...localSettings, termsAndConditions: termsDraft })
              }
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Save Terms &amp; Conditions
            </button>
          </div>

          {/* 5. Working Hours & EmailJS Settings */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-slate-900">
              Driving Lesson Hours &amp; EmailJS Message Alerts
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  First Lesson Start Time
                </label>
                <input
                  type="time"
                  value={localSettings.workStart || '07:00'}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, workStart: e.target.value })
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
                  value={localSettings.workEnd || '18:00'}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, workEnd: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  EmailJS Service ID
                </label>
                <input
                  type="text"
                  value={localSettings.emailjsServiceId || ''}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, emailjsServiceId: e.target.value })
                  }
                  placeholder="service_xxxxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  EmailJS Template ID
                </label>
                <input
                  type="text"
                  value={localSettings.emailjsTemplateId || ''}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, emailjsTemplateId: e.target.value })
                  }
                  placeholder="template_xxxxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  EmailJS Public Key
                </label>
                <input
                  type="text"
                  value={localSettings.emailjsPublicKey || ''}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, emailjsPublicKey: e.target.value })
                  }
                  placeholder="Public Key"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSaveSettings(localSettings)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Save Working Hours &amp; Email Settings
            </button>
          </div>

          {/* 6. Registered Accounts Management (Pupils, Other Instructors & Own Account) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Registered Pupil Accounts</h2>
              {accounts.filter((a) => a.role === 'pupil').length === 0 ? (
                <p className="text-xs text-slate-500">No pupil accounts registered.</p>
              ) : (
                accounts
                  .filter((a) => a.role === 'pupil')
                  .map((acc) => (
                    <div
                      key={acc.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{acc.name}</span> ({acc.email}) •{' '}
                        {acc.postcodeArea}
                        {acc.termsAccepted ? ' • ✓ T&Cs Accepted' : ' • Pending T&Cs'}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetAccount(acc)}
                        className="text-red-600 font-bold hover:underline"
                      >
                        Delete Account
                      </button>
                    </div>
                  ))
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Instructor Accounts</h2>
              {otherInstructors.length > 0 && (
                <div className="space-y-2">
                  {otherInstructors.map((inst) => (
                    <div
                      key={inst.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{inst.name}</span> ({inst.email}) •
                        Instructor
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetAccount(inst)}
                        className="text-red-600 font-bold hover:underline"
                      >
                        Delete Instructor Account
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-4 rounded-xl bg-red-50/60 border border-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-red-900">
                    Delete Your Own Instructor Account ({currentUser.name})
                  </p>
                  <p className="text-[11px] text-red-700 mt-0.5">
                    {totalInstructorsCount <= 1
                      ? `You are currently the only instructor—deleting your account will notify all pupils that ${SCHOOL_NAME} has closed.`
                      : 'Permanently remove your instructor login from the portal.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTargetAccount(currentUser)}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold self-start sm:self-auto whitespace-nowrap"
                >
                  Delete My Instructor Account
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}