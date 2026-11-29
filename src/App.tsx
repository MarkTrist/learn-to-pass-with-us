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
  !firebaseConfig.apiKey.includes('DummyKey') &&
  Boolean(firebaseConfig.projectId);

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

const DEFAULT_TERMS_AND_CONDITIONS = `1. Driving Licence & Eyesight Requirements
• Pupils must hold a valid UK provisional or full driving licence and produce it for physical inspection at the start of their first driving lesson.
• Pupils must be able to read a standard UK number plate from 20 metres (or 20.5 metres for old-style plates), wearing glasses or contact lenses if required. You must inform your instructor immediately if your entitlement to drive changes or is revoked.

2. Lesson Bookings, Repeat Sessions & Punctuality
• Standard lessons are 1 hour, 1.5 hours, or 2 hours. Pick-up and drop-off locations must be confirmed in advance and lie within a 30-minute drive of the instructor's schedule.
• The instructor will wait up to 15 minutes from the scheduled start time. If a pupil has not arrived within 15 minutes without prior notice, the lesson will be treated as cancelled at short notice and charged in full.

3. Cancellations & Rescheduling Policy
• At least 48 hours' notice is required to cancel or reschedule any booked driving lesson without charge.
• Lessons cancelled or rescheduled with less than 48 hours' notice will be charged at the full lesson rate unless agreed otherwise in exceptional circumstances.

4. Vehicle Safety & Conduct
• All tuition takes place in a dual-control manual vehicle (Black Volkswagen Golf Mk5 GTI • EN56 WXA).
• Pupils must not attend lessons under the influence of alcohol, illegal substances, or medication that impairs driving ability. The instructor reserves the right to terminate any lesson immediately if safety is compromised.

5. Practical Driving Test Bookings
• Pupils must consult with the instructor before booking a practical driving test date to ensure the instructor and training vehicle are available and that the pupil has reached DVSA test-ready standard.`;

// ---------------------------------------------------------------------------
// 2. WEST SUSSEX POSTCODE AREAS & 30-MINUTE DRIVE MATRIX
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
  { id: 'chichester', name: 'Chichester Driving Test Centre (PO19)', area: 'PO19' },
  { id: 'portsmouth', name: 'Portsmouth Driving Test Centre — Hilsea (PO1–PO6)', area: 'PO1-PO6' },
  { id: 'worthing', name: 'Worthing / Lancing Driving Test Centre (BN17)', area: 'BN17' },
  { id: 'burgess_hill', name: 'Burgess Hill Driving Test Centre (BN18)', area: 'BN18' },
];

const estimateTravelMinutes = (areaA, areaB) => {
  if (!areaA || !areaB || areaA === areaB) return 10;
  const infoA = POSTCODE_AREAS.find((p) => p.code === areaA);
  const infoB = POSTCODE_AREAS.find((p) => p.code === areaB);
  if (!infoA || !infoB) return 15;
  return Math.max(10, Math.abs(infoA.driveMinutesFromBase - infoB.driveMinutesFromBase) + 10);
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
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y}`;
};

const getEffectiveRatesForPupil = (pupil, settings = {}) => {
  const custom = pupil?.customRates || {};
  return {
    price1hr:
      custom.price1hr !== undefined && custom.price1hr !== ''
        ? Number(custom.price1hr)
        : Number(settings.price1hr) || 38,
    price1_5hr:
      custom.price1_5hr !== undefined && custom.price1_5hr !== ''
        ? Number(custom.price1_5hr)
        : Number(settings.price1_5hr) || 57,
    price2hr:
      custom.price2hr !== undefined && custom.price2hr !== ''
        ? Number(custom.price2hr)
        : Number(settings.price2hr) || 76,
    priceBlock10:
      custom.priceBlock10 !== undefined && custom.priceBlock10 !== ''
        ? Number(custom.priceBlock10)
        : Number(settings.priceBlock10) || 350,
    hasCustomRates:
      (custom.price1hr !== undefined && custom.price1hr !== '') ||
      (custom.price1_5hr !== undefined && custom.price1_5hr !== '') ||
      (custom.price2hr !== undefined && custom.price2hr !== '') ||
      (custom.priceBlock10 !== undefined && custom.priceBlock10 !== ''),
  };
};

const calculateLessonRate = (durationMinutes, settings = {}, pupil = null) => {
  const rates = getEffectiveRatesForPupil(pupil, settings);
  const mins = Number(durationMinutes) || 60;
  if (mins === 60) return rates.price1hr;
  if (mins === 90) return rates.price1_5hr;
  if (mins === 120) return rates.price2hr;
  return Number(((mins / 60) * rates.price1hr).toFixed(2));
};

// Custom Popup Calendar Date Input Component with Calendar Icon on the Right
function CalendarDateInput({
  value,
  onChange,
  minDate = '',
  placeholder = 'Select a date...',
  allowClear = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const base = normalizeDateStr(value) || normalizeDateStr(minDate) || getTodayDateStr();
    const [y, m] = base.split('-').map(Number);
    return new Date(y, (m || 1) - 1, 1);
  });

  useEffect(() => {
    const norm = normalizeDateStr(value);
    if (norm) {
      const [y, m] = norm.split('-').map(Number);
      if (y && m) setViewMonth(new Date(y, m - 1, 1));
    }
  }, [value]);

  const calendarDays = useMemo(() => {
    const y = viewMonth.getFullYear();
    const m = viewMonth.getMonth();
    const first = new Date(y, m, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const startCell = new Date(y, m, 1 - startOffset);
    const list = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(startCell.getFullYear(), startCell.getMonth(), startCell.getDate() + i);
      const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      list.push({
        dateObj: d,
        dateStr: dStr,
        inMonth: d.getMonth() === m,
      });
    }
    return list;
  }, [viewMonth]);

  const cleanMin = normalizeDateStr(minDate);

  return (
    <div className="relative">
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm flex items-center justify-between gap-2 cursor-pointer hover:border-emerald-500 transition-colors"
      >
        <span className={value ? 'font-medium text-slate-900' : 'text-slate-400'}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>

        <div className="flex items-center gap-1.5">
          {allowClear && value && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              title="Clear date"
              className="text-xs text-slate-400 hover:text-red-600 px-1 font-bold"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen((prev) => !prev);
            }}
            aria-label="Open calendar"
            className="text-slate-500 hover:text-emerald-600 p-0.5 rounded"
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

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 z-50 w-72 bg-white rounded-2xl border border-slate-200 shadow-xl p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <button
                type="button"
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                }
                className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center"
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
                className="w-7 h-7 rounded-lg hover:bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center"
              >
                ›
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[10px] font-bold text-slate-400 mb-1">
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map(({ dateObj, dateStr, inMonth }) => {
                const isSelected = normalizeDateStr(value) === dateStr;
                const isToday = getTodayDateStr() === dateStr;
                const isDisabled = Boolean(cleanMin && dateStr < cleanMin);

                return (
                  <button
                    key={dateStr}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      onChange(dateStr);
                      setIsOpen(false);
                    }}
                    className={`h-8 rounded-lg text-xs font-bold transition-colors ${
                      isDisabled
                        ? 'text-slate-300 cursor-not-allowed'
                        : isSelected
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : isToday
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : inMonth
                        ? 'text-slate-800 hover:bg-slate-100'
                        : 'text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    {dateObj.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() => {
                  const today = getTodayDateStr();
                  if (!cleanMin || today >= cleanMin) {
                    onChange(today);
                    setIsOpen(false);
                  }
                }}
                className="font-bold text-emerald-700 hover:underline"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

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
      const nextDayStart = new Date(
        cursor.getFullYear(),
        cursor.getMonth(),
        cursor.getDate() + 1,
        0,
        0,
        0
      );
      const segStart = cursor > dayStart ? cursor : dayStart;
      const segEnd = endDt < nextDayStart ? endDt : nextDayStart;

      const dStr = `${dayStart.getFullYear()}-${String(dayStart.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(dayStart.getDate()).padStart(2, '0')}`;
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

// Slot availability engine enforcing:
// - 10 mins post-lesson wrap-up/notes buffer + drive time between drop-off & pick-up
// - Maximum 30-minute drive radius between consecutive lessons
// - Manual unavailability blocks & imported rota shifts (with 1h pre & 1h post buffer)
const computeSlotAvailability = ({
  date,
  durationMinutes = 60,
  pickupArea = 'PO19',
  dropoffArea = 'PO19',
  lessons = [],
  unavailability = [],
  rotaEvents = [],
  settings = {},
}) => {
  const targetDate = normalizeDateStr(date);
  if (!targetDate) return [];

  const firstStart = timeToMinutes(settings.workStart || '07:00');
  const lastStart = timeToMinutes(settings.workEnd || '18:00');
  const POST_LESSON_WRAPUP_MINS = 10;
  const MAX_DRIVE_MINUTES = 30;

  const blockedIntervals = [];
  const dayActiveLessons = [];

  lessons.forEach((lesson) => {
    if (normalizeDateStr(lesson.date) !== targetDate) return;
    if (lesson.status === 'cancelled' || lesson.status === 'declined') return;

    const lStart = timeToMinutes(lesson.startTime);
    const lEnd = lStart + (Number(lesson.durationMinutes) || 60);
    const prevDropoff = lesson.dropoffArea || lesson.pickupArea || 'PO19';
    const nextPickup = lesson.pickupArea || 'PO19';

    dayActiveLessons.push({
      start: lStart,
      end: lEnd,
      pickupArea: nextPickup,
      dropoffArea: prevDropoff,
    });

    const driveBefore = estimateTravelMinutes(dropoffArea, nextPickup);
    const driveAfter = estimateTravelMinutes(prevDropoff, pickupArea);

    blockedIntervals.push({
      start: Math.max(0, lStart - (POST_LESSON_WRAPUP_MINS + driveBefore)),
      end: Math.min(24 * 60, lEnd + POST_LESSON_WRAPUP_MINS + driveAfter),
      reason: 'Booked Lesson (+10m notes & travel)',
    });
  });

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
        reason: ev.title || 'Work Shift (+1h travel buffer)',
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
        blockedIntervals.push({
          start: 0,
          end: spillover,
          reason: 'Post-shift rest/travel buffer',
        });
      }
    }
  });

  if (settings.externalShiftEnabled && Array.isArray(settings.externalShiftDays)) {
    const dayOfWeek = new Date(yy, mm - 1, dd).getDay();
    if (settings.externalShiftDays.includes(dayOfWeek)) {
      const s = timeToMinutes(settings.externalShiftStart || '06:00');
      const e = timeToMinutes(settings.externalShiftEnd || '17:00');
      blockedIntervals.push({
        start: Math.max(0, s - 60),
        end: Math.min(24 * 60, e + 60),
        reason: 'Recurring Shift (+1h buffer)',
      });
    }
  }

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

    if (available && dayActiveLessons.length > 0) {
      const sortedDay = [...dayActiveLessons].sort((a, b) => a.start - b.start);
      const prevLesson = [...sortedDay].reverse().find((l) => l.end <= startMin);
      const nextLesson = sortedDay.find((l) => l.start >= endMin);

      if (prevLesson) {
        const driveFromPrev = estimateTravelMinutes(prevLesson.dropoffArea, pickupArea);
        if (driveFromPrev > MAX_DRIVE_MINUTES) {
          available = false;
          conflictReason = 'Over 30 min drive from previous lesson drop-off';
        }
      }

      if (available && nextLesson) {
        const driveToNext = estimateTravelMinutes(dropoffArea, nextLesson.pickupArea);
        if (driveToNext > MAX_DRIVE_MINUTES) {
          available = false;
          conflictReason = 'Over 30 min drive to next lesson pick-up';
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
// 5. VEHICLE BADGE & POST-SIGNUP TERMS SPLASH MODAL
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

function TermsSplashModal({ pupilName, termsText, onAcceptTerms, onLogout }) {
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    if (!agreed) return;
    setSubmitting(true);
    try {
      await onAcceptTerms();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-amber-600 text-white px-6 py-5">
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-slate-950/30">
            Welcome to {SCHOOL_NAME}
          </span>
          <h2 className="text-xl sm:text-2xl font-black mt-1">
            Pupil Terms &amp; Conditions
          </h2>
          <p className="text-xs text-amber-100 mt-0.5">
            Hi {pupilName}, please read and accept our driving tuition Terms &amp; Conditions to
            activate your booking portal.
          </p>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 border-b border-slate-200">
          {termsText || DEFAULT_TERMS_AND_CONDITIONS}
        </div>

        <div className="p-6 bg-white space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-xs sm:text-sm font-semibold text-slate-800">
              I have read, understood, and agree to the {SCHOOL_NAME} Terms &amp; Conditions,
              including the 48-hour cancellation policy and UK driving licence requirements.
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 text-xs font-bold"
            >
              Sign Out
            </button>
            <button
              type="button"
              disabled={!agreed || submitting}
              onClick={handleConfirm}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-40"
            >
              {submitting ? 'Activating Account...' : 'Accept & Continue to Pupil Portal'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 6. MAIN APPLICATION COMPONENT
// ---------------------------------------------------------------------------
export default function App() {
  const [firebaseReady, setFirebaseReady] = useState(!hasRealFirebaseConfig);
  const [accounts, setAccounts] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [messages, setMessages] = useState([]);
  const [unavailability, setUnavailability] = useState([]);
  const [rotaEvents, setRotaEvents] = useState([]);
  const [schoolSettings, setSchoolSettings] = useState({
    workStart: '07:00',
    workEnd: '18:00',
    price1hr: 38,
    price1_5hr: 57,
    price2hr: 76,
    priceBlock10: 350,
    rotaFeedUrl: '',
    lastRotaSync: '',
    externalShiftEnabled: false,
    externalShiftStart: '06:00',
    externalShiftEnd: '17:00',
    externalShiftDays: [],
    autoReminderEnabled: true,
    emailjsServiceId: '',
    emailjsTemplateId: '',
    emailjsPublicKey: '',
    termsAndConditions: DEFAULT_TERMS_AND_CONDITIONS,
  });

  const [currentUserId, setCurrentUserId] = useState(() => {
    try {
      return localStorage.getItem('ltpwu_user_id') || null;
    } catch (_) {
      return null;
    }
  });
  const [justSignedUp, setJustSignedUp] = useState(false);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const requestedTab = params.get('tab');
      if (requestedTab === 'messages') return 'messages';
    } catch (_) {}
    return 'dashboard';
  });
  const [selectedChatPupilId, setSelectedChatPupilId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Load local backup if Firebase is not configured
  useEffect(() => {
    if (hasRealFirebaseConfig) return;
    try {
      const saved = localStorage.getItem('ltpwu_local_store_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.accounts)) setAccounts(parsed.accounts);
        if (Array.isArray(parsed.lessons)) setLessons(parsed.lessons);
        if (Array.isArray(parsed.messages)) setMessages(parsed.messages);
        if (Array.isArray(parsed.unavailability)) setUnavailability(parsed.unavailability);
        if (Array.isArray(parsed.rotaEvents)) setRotaEvents(parsed.rotaEvents);
        if (parsed.schoolSettings) {
          setSchoolSettings((prev) => ({ ...prev, ...parsed.schoolSettings }));
        }
      }
    } catch (_) {}
  }, []);

  // Save local backup when running without real Firebase keys
  useEffect(() => {
    if (hasRealFirebaseConfig) return;
    try {
      localStorage.setItem(
        'ltpwu_local_store_v1',
        JSON.stringify({
          accounts,
          lessons,
          messages,
          unavailability,
          rotaEvents,
          schoolSettings,
        })
      );
    } catch (_) {}
  }, [accounts, lessons, messages, unavailability, rotaEvents, schoolSettings]);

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

  // Reusable helper to send an email alert with a clickable link to the Messages tab
  const sendMessageEmailNotification = async ({ recipientAccount, senderName, messageText }) => {
    if (
      !recipientAccount?.email ||
      !schoolSettings.emailjsServiceId ||
      !schoolSettings.emailjsTemplateId ||
      !schoolSettings.emailjsPublicKey
    ) {
      return;
    }

    const portalMessagesUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}/?tab=messages`
        : 'https://learn-to-pass-with-us.vercel.app/?tab=messages';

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
            message_preview: messageText,
            messages_url: portalMessagesUrl,
            lesson_date: `New message from ${senderName}`,
            lesson_time: 'View in Messages',
            pickup_location: portalMessagesUrl,
            lesson_focus: `${messageText}\n\nOpen your messages directly: ${portalMessagesUrl}`,
          },
        }),
      });
    } catch (err) {
      console.warn('Message email notification warning:', err);
    }
  };

  // Automatic 24-Hour Reminder Engine (In-App + Optional EmailJS)
  useEffect(() => {
    if (!schoolSettings.autoReminderEnabled) return;
    if (lessons.length === 0 || accounts.length === 0) return;

    const now = Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;

    lessons.forEach(async (lesson) => {
      if (lesson.status !== 'confirmed' || lesson.reminderSent || lesson.delivered) return;
      const [y, m, d] = normalizeDateStr(lesson.date).split('-').map(Number);
      const [hh, mm] = (lesson.startTime || '09:00').split(':').map(Number);
      if (!y || !m || !d) return;

      const lessonStartMs = new Date(y, m - 1, d, hh || 0, mm || 0, 0).getTime();
      const diff = lessonStartMs - now;

      if (diff > 0 && diff <= twentyFourHoursMs) {
        const pupil = accounts.find((a) => a.id === lesson.pupilId);
        const instructor = accounts.find((a) => a.role === 'instructor');
        const reminderText = `24-Hour Reminder: Your ${
          lesson.durationMinutes || 60
        }min driving lesson is tomorrow (${formatDisplayDate(lesson.date)}) at ${
          lesson.startTime
        }. Pick-up: ${
          lesson.pickupLocation || lesson.pickupArea
        }. Please tap "Confirm Still Attending" on your Lessons tab.`;

        try {
          if (hasRealFirebaseConfig && dbInstance) {
            await updateDoc(doc(dbInstance, 'lessons', lesson.id), {
              reminderSent: true,
              reminderSentAt: new Date().toISOString(),
            });
            await addDoc(collection(dbInstance, 'messages'), {
              senderId: instructor?.id || 'system',
              senderName: SCHOOL_NAME,
              recipientId: lesson.pupilId,
              text: reminderText,
              read: false,
              createdAt: new Date().toISOString(),
            });
          } else {
            setLessons((prev) =>
              prev.map((l) =>
                l.id === lesson.id
                  ? { ...l, reminderSent: true, reminderSentAt: new Date().toISOString() }
                  : l
              )
            );
            setMessages((prev) => [
              ...prev,
              {
                id: `rem-${Date.now()}-${lesson.id}`,
                senderId: instructor?.id || 'system',
                senderName: SCHOOL_NAME,
                recipientId: lesson.pupilId,
                text: reminderText,
                read: false,
                createdAt: new Date().toISOString(),
              },
            ]);
          }

          if (pupil) {
            await sendMessageEmailNotification({
              recipientAccount: pupil,
              senderName: SCHOOL_NAME,
              messageText: reminderText,
            });
          }
        } catch (err) {
          console.warn('Auto reminder error:', err);
        }
      }
    });
  }, [lessons, accounts, schoolSettings]);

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
    setJustSignedUp(false);
    setCurrentUserId(match.id);
    try {
      const params = new URLSearchParams(window.location.search);
      setActiveTab(params.get('tab') === 'messages' ? 'messages' : 'dashboard');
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
      hoursDelivered: 0,
      hoursCancelled: 0,
      hoursBooked: 0,
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      const docRef = await addDoc(collection(dbInstance, 'accounts'), newAccount);
      setCurrentUserId(docRef.id);
      try {
        localStorage.setItem('ltpwu_user_id', docRef.id);
      } catch (_) {}
    } else {
      const localId = `acc-${Date.now()}`;
      setAccounts((prev) => [...prev, { id: localId, ...newAccount }]);
      setCurrentUserId(localId);
      try {
        localStorage.setItem('ltpwu_user_id', localId);
      } catch (_) {}
    }

    setJustSignedUp(formData.role === 'pupil');
    setActiveTab('dashboard');
    showToast(`Welcome to ${SCHOOL_NAME}, ${newAccount.name}!`);
    return '';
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
    setJustSignedUp(false);
    showToast('Terms & Conditions accepted. Your portal is active!');
  };

  const handleLogout = () => {
    setCurrentUserId(null);
    setJustSignedUp(false);
    setActiveTab('dashboard');
    try {
      localStorage.removeItem('ltpwu_user_id');
    } catch (_) {}
  };

  // Instant Lesson Booking Handler (supports single, repeat, or 10-lesson block array)
  const handleCreateBookingRequest = async (bookingInput) => {
    if (!currentUser) return;
    const items = Array.isArray(bookingInput) ? bookingInput : [bookingInput];
    if (items.length === 0) return;

    let addedHours = 0;
    const createdLocal = [];

    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      const dur = Number(b.durationMinutes) || 60;
      addedHours += dur / 60;

      const newLesson = {
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        pupilPhone: currentUser.phone || '',
        date: normalizeDateStr(b.date),
        startTime: b.startTime,
        durationMinutes: dur,
        pickupArea: b.pickupArea || currentUser.postcodeArea || 'PO19',
        pickupLocation: b.pickupLocation || currentUser.homeAddress || b.pickupArea,
        dropoffArea: b.dropoffArea || b.pickupArea || 'PO19',
        dropoffLocation: b.dropoffLocation || b.pickupLocation || b.pickupArea,
        focusTopic: b.focusTopic || 'General Driving & Junctions',
        bookingType: b.bookingType || 'single',
        status: 'confirmed',
        delivered: false,
        pupilConfirmed24h: false,
        reminderSent: false,
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await addDoc(collection(dbInstance, 'lessons'), newLesson);
      } else {
        createdLocal.push({ id: `lesson-${Date.now()}-${i}`, ...newLesson });
      }
    }

    const updatedHoursBooked = Number(
      ((Number(currentUser.hoursBooked) || 0) + addedHours).toFixed(2)
    );

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', currentUser.id), {
        hoursBooked: updatedHoursBooked,
      });
    } else {
      setLessons((prev) => [...prev, ...createdLocal]);
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === currentUser.id ? { ...a, hoursBooked: updatedHoursBooked } : a
        )
      );
    }

    showToast(
      items.length === 1
        ? `Lesson booked for ${formatDisplayDate(items[0].date)} at ${items[0].startTime}!`
        : `${items.length} lessons booked and added to your diary!`
    );
  };

  // Reschedule Lesson Handler
  const handleRescheduleLesson = async (lessonId, newDate, newStartTime) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    const cleanDate = normalizeDateStr(newDate);
    const updates = {
      date: cleanDate,
      startTime: newStartTime,
      reminderSent: false,
      pupilConfirmed24h: false,
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), updates);
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...updates } : l))
      );
    }
    showToast(`Lesson rescheduled to ${formatDisplayDate(cleanDate)} at ${newStartTime}!`);
  };

  // Confirm Lesson Delivered (transfers hoursBooked -> hoursDelivered + saves lesson note)
  const handleMarkLessonDelivered = async (lessonId, lessonNote = '') => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson || lesson.delivered) return;
    const lessonHours = Number(((Number(lesson.durationMinutes) || 60) / 60).toFixed(2));
    const pupil = accounts.find((a) => a.id === lesson.pupilId);

    const lessonUpdates = {
      status: 'completed',
      delivered: true,
      deliveredAt: new Date().toISOString(),
      instructorLessonNote: lessonNote.trim(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), lessonUpdates);
      if (pupil) {
        await updateDoc(doc(dbInstance, 'accounts', pupil.id), {
          hoursDelivered: Number(((Number(pupil.hoursDelivered) || 0) + lessonHours).toFixed(2)),
          hoursBooked: Math.max(0, Number(((Number(pupil.hoursBooked) || 0) - lessonHours).toFixed(2))),
        });
      }
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, ...lessonUpdates } : l))
      );
      if (pupil) {
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === pupil.id
              ? {
                  ...a,
                  hoursDelivered: Number(((Number(a.hoursDelivered) || 0) + lessonHours).toFixed(2)),
                  hoursBooked: Math.max(
                    0,
                    Number(((Number(a.hoursBooked) || 0) - lessonHours).toFixed(2))
                  ),
                }
              : a
          )
        );
      }
    }
    showToast(`Lesson marked as delivered (+${lessonHours} hrs).`);
  };

  // Cancel Lesson (reduces hoursBooked; increases hoursCancelled when pupil cancels)
  const handleCancelLesson = async (lessonId, cancelledByRole = 'pupil') => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson || lesson.status === 'cancelled') return;
    const lessonHours = Number(((Number(lesson.durationMinutes) || 60) / 60).toFixed(2));
    const pupil = accounts.find((a) => a.id === lesson.pupilId);

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), {
        status: 'cancelled',
        cancelledBy: cancelledByRole,
      });
      if (pupil) {
        await updateDoc(doc(dbInstance, 'accounts', pupil.id), {
          hoursBooked: Math.max(0, Number(((Number(pupil.hoursBooked) || 0) - lessonHours).toFixed(2))),
          hoursCancelled:
            cancelledByRole === 'pupil'
              ? Number(((Number(pupil.hoursCancelled) || 0) + lessonHours).toFixed(2))
              : Number(pupil.hoursCancelled) || 0,
        });
      }
    } else {
      setLessons((prev) =>
        prev.map((l) =>
          l.id === lessonId ? { ...l, status: 'cancelled', cancelledBy: cancelledByRole } : l
        )
      );
      if (pupil) {
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === pupil.id
              ? {
                  ...a,
                  hoursBooked: Math.max(
                    0,
                    Number(((Number(a.hoursBooked) || 0) - lessonHours).toFixed(2))
                  ),
                  hoursCancelled:
                    cancelledByRole === 'pupil'
                      ? Number(((Number(a.hoursCancelled) || 0) + lessonHours).toFixed(2))
                      : Number(a.hoursCancelled) || 0,
                }
              : a
          )
        );
      }
    }
    showToast('Lesson cancelled.');
  };

  const handleConfirm24hAttendance = async (lessonId) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'lessons', lessonId), { pupilConfirmed24h: true });
    } else {
      setLessons((prev) =>
        prev.map((l) => (l.id === lessonId ? { ...l, pupilConfirmed24h: true } : l))
      );
    }
    showToast('Attendance confirmed for your upcoming lesson!');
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
    if (hasRealFirebaseConfig && dbInstance) {
      await deleteDoc(doc(dbInstance, 'accounts', accountId));
    } else {
      setAccounts((prev) => prev.filter((a) => a.id !== accountId));
    }
    showToast('Account deleted permanently.');
  };

  const handleUpdateTopicStatus = async (pupilId, topicId, nextStatus) => {
    const pupil = accounts.find((a) => a.id === pupilId);
    if (!pupil) return;
    const updatedProgress = { ...(pupil.syllabusProgress || {}), [topicId]: nextStatus };
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', pupilId), { syllabusProgress: updatedProgress });
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === pupilId ? { ...a, syllabusProgress: updatedProgress } : a))
      );
    }
  };

  const handleUpdateInstructorNotes = async (pupilId, notes) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', pupilId), { instructorNotes: notes });
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === pupilId ? { ...a, instructorNotes: notes } : a))
      );
    }
    showToast('Instructor notes saved.');
  };

  const handleUpdatePupilTestDates = async (pupilId, updates) => {
    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', pupilId), updates);
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === pupilId ? { ...a, ...updates } : a))
      );
    }
    showToast('Pupil details saved.');
  };

  // In-App Messaging Handler (supports both Firestore and Local Mode + EmailJS link alert)
  const handleSendMessage = async (recipientId, text) => {
    if (!text || !text.trim() || !currentUser || !recipientId) return;
    const trimmed = text.trim();
    const msgPayload = {
      senderId: currentUser.id,
      senderName: currentUser.name,
      recipientId,
      text: trimmed,
      read: false,
      createdAt: new Date().toISOString(),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await addDoc(collection(dbInstance, 'messages'), msgPayload);
    } else {
      setMessages((prev) => [
        ...prev,
        { id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...msgPayload },
      ]);
    }

    const recipientAccount = accounts.find((a) => a.id === recipientId);
    if (recipientAccount) {
      await sendMessageEmailNotification({
        recipientAccount,
        senderName: currentUser.name,
        messageText: trimmed,
      });
    }
  };

  // Mark messages from a specific sender as read when the user opens their conversation
  const handleMarkThreadRead = async (senderId) => {
    if (!currentUser) return;
    const unreadInThread = messages.filter(
      (m) =>
        m.recipientId === currentUser.id &&
        m.read === false &&
        (m.senderId === senderId || (m.senderId === 'system' && currentUser.role === 'pupil'))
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

  // Pupil Self-Service Theory & Driving Test Submission + Diary Cross-Reference
  const handlePupilSubmitTestDates = async ({
    theoryTestDate,
    theoryTestPassed,
    drivingTestDate,
    drivingTestTime,
    drivingTestCentre,
    drivingTestPassed,
    triggerTestBookingCheck,
  }) => {
    if (!currentUser) return;

    const updates = {
      theoryTestPassedDate: normalizeDateStr(theoryTestDate),
      theoryTestPassed: Boolean(theoryTestPassed),
      drivingTestScheduledDate: normalizeDateStr(drivingTestDate),
      drivingTestTime: drivingTestTime || '',
      drivingTestCentre: drivingTestCentre || '',
      drivingTestPassed: Boolean(drivingTestPassed),
    };

    if (hasRealFirebaseConfig && dbInstance) {
      await updateDoc(doc(dbInstance, 'accounts', currentUser.id), updates);
    } else {
      setAccounts((prev) =>
        prev.map((a) => (a.id === currentUser.id ? { ...a, ...updates } : a))
      );
    }

    if (!triggerTestBookingCheck || !updates.drivingTestScheduledDate || !updates.drivingTestTime) {
      showToast('Test details saved and synced with your instructor.');
      return;
    }

    const instructor = accounts.find((a) => a.role === 'instructor');
    const centreObj =
      DVSA_TEST_CENTRES.find(
        (c) => c.name === updates.drivingTestCentre || c.id === updates.drivingTestCentre
      ) || DVSA_TEST_CENTRES[0];

    const testStartMin = timeToMinutes(updates.drivingTestTime);
    const rawPickupMin = Math.max(0, testStartMin - 60);
    const roundedPickupMin = Math.round(rawPickupMin / 30) * 30;
    const pickupStartTime = minutesToTime(roundedPickupMin);

    const testEndMin = testStartMin + 60;
    const returnDriveMins = estimateTravelMinutes(
      centreObj.area,
      currentUser.postcodeArea || 'PO19'
    );
    const totalEndMin = testEndMin + returnDriveMins;
    const rawDurationMins = Math.max(120, totalEndMin - roundedPickupMin);
    const roundedDurationMins = Math.ceil(rawDurationMins / 30) * 30;

    const testDiarySlots = computeSlotAvailability({
      date: updates.drivingTestScheduledDate,
      durationMinutes: roundedDurationMins,
      pickupArea: currentUser.postcodeArea || 'PO19',
      dropoffArea: currentUser.postcodeArea || 'PO19',
      lessons,
      unavailability,
      rotaEvents,
      settings: {
        ...schoolSettings,
        workStart: '06:00',
        workEnd: '20:30',
      },
    });

    const matchingSlot = testDiarySlots.find((s) => s.startTime === pickupStartTime);
    const isSlotAvailable = Boolean(matchingSlot?.available);
    const formattedDate = formatDisplayDate(updates.drivingTestScheduledDate);

    if (isSlotAvailable) {
      const testLesson = {
        pupilId: currentUser.id,
        pupilName: currentUser.name,
        pupilPhone: currentUser.phone || '',
        date: updates.drivingTestScheduledDate,
        startTime: pickupStartTime,
        durationMinutes: roundedDurationMins,
        pickupArea: currentUser.postcodeArea || 'PO19',
        pickupLocation: currentUser.homeAddress || currentUser.postcodeArea || 'Home Address',
        dropoffArea: currentUser.postcodeArea || 'PO19',
        dropoffLocation: `${centreObj.name} → Return to ${
          currentUser.homeAddress || currentUser.postcodeArea || 'Home'
        }`,
        focusTopic: `Practical Driving Test at ${centreObj.name} (${updates.drivingTestTime} test)`,
        bookingType: 'driving_test',
        status: 'pending',
        delivered: false,
        pupilConfirmed24h: false,
        reminderSent: false,
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await addDoc(collection(dbInstance, 'lessons'), testLesson);
      } else {
        setLessons((prev) => [...prev, { id: `test-lesson-${Date.now()}`, ...testLesson }]);
      }

      if (instructor) {
        await handleSendMessage(
          instructor.id,
          `Practical Driving Test Booked by ${currentUser.name}:\n• Test Date: ${formattedDate}\n• Test Time: ${updates.drivingTestTime}\n• Test Centre: ${centreObj.name}\n• Provisional Test Slot Held (Pending Your Approval): ${pickupStartTime} – ${minutesToTime(
            roundedPickupMin + roundedDurationMins
          )} (${(roundedDurationMins / 60).toFixed(1)} hrs incl. 1h pre-test warm-up, 1h test & ${returnDriveMins}m return travel).`
        );
      }

      showToast(
        `Test date saved! A provisional ${pickupStartTime} test slot has been sent to Mark for approval.`
      );
    } else {
      if (instructor) {
        await handleSendMessage(
          instructor.id,
          `Practical Driving Test Booked by ${currentUser.name} (Diary Conflict):\n• Test Date: ${formattedDate}\n• Test Time: ${updates.drivingTestTime}\n• Test Centre: ${centreObj.name}\n• Note: The ${pickupStartTime} window clashed with your current diary, so the pupil has been notified that you will look into it and be in touch.`
        );
      }

      const conflictMessage = {
        senderId: instructor?.id || 'system',
        senderName: instructor?.name || SCHOOL_NAME,
        recipientId: currentUser.id,
        text: `Hi ${currentUser.name}, we received your Practical Driving Test booking for ${formattedDate} at ${updates.drivingTestTime} (${centreObj.name}). That time currently overlaps with another commitment in Mark's diary, so Mark will look into rearranging his schedule and will be in touch with you shortly.`,
        read: false,
        createdAt: new Date().toISOString(),
      };

      if (hasRealFirebaseConfig && dbInstance) {
        await addDoc(collection(dbInstance, 'messages'), conflictMessage);
      } else {
        setMessages((prev) => [...prev, { id: `msg-test-${Date.now()}`, ...conflictMessage }]);
      }

      await sendMessageEmailNotification({
        recipientAccount: currentUser,
        senderName: instructor?.name || SCHOOL_NAME,
        messageText: conflictMessage.text,
      });

      showToast(
        'Test date saved! That slot overlaps with Mark’s diary, so an update message has been sent to you.'
      );
    }
  };

  // Instructor Approval / Decline of Provisional Driving Test Slot
  const handleDecidePendingTestLesson = async (lessonId, decision) => {
    const lesson = lessons.find((l) => l.id === lessonId);
    if (!lesson) return;
    const pupil = accounts.find((a) => a.id === lesson.pupilId);
    const lessonHours = Number(((Number(lesson.durationMinutes) || 60) / 60).toFixed(2));

    if (decision === 'approved') {
      if (hasRealFirebaseConfig && dbInstance) {
        await updateDoc(doc(dbInstance, 'lessons', lessonId), { status: 'confirmed' });
        if (pupil) {
          await updateDoc(doc(dbInstance, 'accounts', pupil.id), {
            hoursBooked: Number(((Number(pupil.hoursBooked) || 0) + lessonHours).toFixed(2)),
          });
        }
      } else {
        setLessons((prev) =>
          prev.map((l) => (l.id === lessonId ? { ...l, status: 'confirmed' } : l))
        );
        if (pupil) {
          setAccounts((prev) =>
            prev.map((a) =>
              a.id === pupil.id
                ? {
                    ...a,
                    hoursBooked: Number(((Number(a.hoursBooked) || 0) + lessonHours).toFixed(2)),
                  }
                : a
            )
          );
        }
      }

      if (pupil) {
        await handleSendMessage(
          pupil.id,
          `Good news ${pupil.name}! Mark has approved your Practical Driving Test booking on ${formatDisplayDate(
            lesson.date
          )} (pick-up at ${lesson.startTime}).`
        );
      }
      showToast('Practical Driving Test booking approved and confirmed!');
    } else {
      if (hasRealFirebaseConfig && dbInstance) {
        await updateDoc(doc(dbInstance, 'lessons', lessonId), {
          status: 'cancelled',
          cancelledBy: 'instructor',
        });
      } else {
        setLessons((prev) =>
          prev.map((l) =>
            l.id === lessonId ? { ...l, status: 'cancelled', cancelledBy: 'instructor' } : l
          )
        );
      }

      if (pupil) {
        await handleSendMessage(
          pupil.id,
          `Hi ${pupil.name}, Mark is unable to cover the Practical Driving Test slot on ${formatDisplayDate(
            lesson.date
          )} at ${lesson.startTime} and will message you shortly to discuss alternative test dates.`
        );
      }
      showToast('Pending test booking declined and pupil notified.');
    }
  };

  const handleAddUnavailabilityRange = async ({ fromDate, toDate, allDay, startTime, endTime, reason }) => {
    const startNorm = normalizeDateStr(fromDate);
    const endNorm = normalizeDateStr(toDate || fromDate);
    if (!startNorm) return;

    const [sy, sm, sd] = startNorm.split('-').map(Number);
    const [ey, em, ed] = endNorm.split('-').map(Number);
    const cursor = new Date(sy, sm - 1, sd);
    const endDt = new Date(ey, em - 1, ed);

    let count = 0;
    const createdLocal = [];
    while (cursor <= endDt && count < 90) {
      const dStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
        cursor.getDate()
      ).padStart(2, '0')}`;
      const item = {
        date: dStr,
        allDay: Boolean(allDay),
        startTime: allDay ? '00:00' : startTime || '07:00',
        endTime: allDay ? '23:59' : endTime || '18:00',
        reason: reason || 'Unavailable',
      };
      if (hasRealFirebaseConfig && dbInstance) {
        await addDoc(collection(dbInstance, 'unavailability'), item);
      } else {
        createdLocal.push({ id: `unavail-${Date.now()}-${count}`, ...item });
      }
      cursor.setDate(cursor.getDate() + 1);
      count++;
    }
    if (!hasRealFirebaseConfig) {
      setUnavailability((prev) => [...prev, ...createdLocal]);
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
    showToast('Settings & calendar rules saved.');
  };

  const handleImportRotaEvents = async (parsedList, feedUrl = '') => {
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
          lastRotaSync: new Date().toLocaleString('en-GB'),
        },
        { merge: true }
      );
    } else {
      setRotaEvents(parsedList);
      setSchoolSettings((prev) => ({
        ...prev,
        rotaFeedUrl: feedUrl || prev.rotaFeedUrl,
        lastRotaSync: new Date().toLocaleString('en-GB'),
      }));
    }
    showToast(`Synced ${parsedList.length} work rota shift block(s) (with 1h pre/post buffer).`);
  };

  const handleOpenPupilMessages = (pupilId) => {
    setSelectedChatPupilId(pupilId);
    setActiveTab('messages');
  };

  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    return messages.filter((m) => m.recipientId === currentUser.id && m.read === false).length;
  }, [messages, currentUser]);

  if (!currentUser) {
    return (
      <AuthScreen
        firebaseReady={firebaseReady}
        hasRealFirebase={hasRealFirebaseConfig}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  const isInstructor = currentUser.role === 'instructor';
  const mustAcceptTerms = !isInstructor && justSignedUp && currentUser.termsAccepted === false;

  const navItems = isInstructor
    ? [
        { id: 'dashboard', label: 'Home' },
        { id: 'diary', label: 'Diary' },
        { id: 'pupils', label: 'Pupils' },
        { id: 'messages', label: 'Messages' },
      ]
    : [
        { id: 'dashboard', label: 'Lessons' },
        { id: 'diary', label: 'Diary' },
        { id: 'progress', label: 'Progress' },
        { id: 'messages', label: 'Messages' },
      ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {mustAcceptTerms && (
        <TermsSplashModal
          pupilName={currentUser.name}
          termsText={schoolSettings.termsAndConditions}
          onAcceptTerms={handleAcceptTerms}
          onLogout={handleLogout}
        />
      )}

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
              const showUnreadBadge = item.id === 'messages' && unreadMessagesCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-extrabold uppercase tracking-wide transition-all inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-950 text-white shadow-sm'
                      : 'text-white/95 hover:bg-amber-700/70'
                  }`}
                >
                  <span>{item.label}</span>
                  {showUnreadBadge && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black leading-none shadow-sm">
                      {unreadMessagesCount}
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
            onMarkDelivered={handleMarkLessonDelivered}
            onCancelLesson={(id) => handleCancelLesson(id, 'instructor')}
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
            onRescheduleLesson={handleRescheduleLesson}
            onCancelLesson={(id) => handleCancelLesson(id, 'pupil')}
            onConfirm24hAttendance={handleConfirm24hAttendance}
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
            settings={schoolSettings}
          />
        )}

        {activeTab === 'pupils' && isInstructor && (
          <InstructorPupilsDirectoryView
            accounts={accounts}
            lessons={lessons}
            settings={schoolSettings}
            onUpdateTopicStatus={handleUpdateTopicStatus}
            onUpdateInstructorNotes={handleUpdateInstructorNotes}
            onUpdatePupilTestDates={handleUpdatePupilTestDates}
            onMessagePupil={handleOpenPupilMessages}
          />
        )}

        {activeTab === 'progress' && !isInstructor && (
          <SyllabusFlowchartView
            currentUser={currentUser}
            accounts={accounts}
            forcedPupilId={currentUser.id}
            onUpdateTopicStatus={handleUpdateTopicStatus}
            onUpdateInstructorNotes={handleUpdateInstructorNotes}
            onUpdatePupilTestDates={handleUpdatePupilTestDates}
            onPupilSubmitTestDates={handlePupilSubmitTestDates}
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
            onAddUnavailabilityRange={handleAddUnavailabilityRange}
            onDeleteUnavailability={handleDeleteUnavailability}
            onSaveSettings={handleSaveSettings}
            onImportRotaEvents={handleImportRotaEvents}
            onSendMessage={handleSendMessage}
          />
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 7. LIGHT-THEME AUTH SCREEN WITH CAPS LOCK DETECTION
// ---------------------------------------------------------------------------
function AuthScreen({ firebaseReady, hasRealFirebase, onLogin, onRegister }) {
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
              hasRealFirebase && firebaseReady
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-sky-50 text-sky-700 border-sky-200'
            }`}
          >
            {hasRealFirebase && firebaseReady ? '● Live Booking Portal' : '● Ready'}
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
            Sign in to your personal pupil portal to book 1hr, 1.5hr, or 2hr manual driving
            lessons across Chichester, Bognor Regis, Arundel, and Portsmouth, manage your pick-up
            addresses, and track all 27 DVSA syllabus skills.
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
              New Pupil Sign Up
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Postcode Area
                    </label>
                    <select
                      value={postcodeArea}
                      onChange={(e) => setPostcodeArea(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
                  className="w-full px-3.5 py-2.5 pr-16 rounded-xl border border-slate-300 bg-white text-slate-900 [color-scheme:light] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {capsLockOn && (
                <p className="text-xs text-amber-700 mt-1 font-medium">
                  Heads up: Caps Lock is turned on, which may affect your password.
                </p>
              )}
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
// 8. INSTRUCTOR HOME DASHBOARD
// ---------------------------------------------------------------------------
function InstructorDashboardView({
  lessons,
  accounts,
  onMarkDelivered,
  onCancelLesson,
  onDecidePendingTestLesson,
}) {
  const [lessonNotesDraft, setLessonNotesDraft] = useState({});

  const pendingTestLessons = useMemo(() => {
    return lessons
      .filter((l) => l.status === 'pending')
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [lessons]);

  const upcomingConfirmed = useMemo(() => {
    return lessons
      .filter((l) => l.status === 'confirmed' && !l.delivered)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [lessons]);

  const completedLessons = useMemo(() => {
    return lessons
      .filter((l) => l.status === 'completed' || l.delivered)
      .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
  }, [lessons]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Upcoming Booked Lessons
          </p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-1">
            {upcomingConfirmed.length}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Lessons Delivered
          </p>
          <p className="text-3xl font-extrabold text-sky-600 mt-1">{completedLessons.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Pupils</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">
            {accounts.filter((a) => a.role === 'pupil').length}
          </p>
        </div>
      </div>

      {/* Pending Practical Driving Test Approvals */}
      {pendingTestLessons.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-300 p-6 shadow-sm space-y-3">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
              Action Required • Practical Driving Test Booking
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              Driving Test Slots Awaiting Your Approval ({pendingTestLessons.length})
            </h2>
          </div>

          <div className="space-y-3">
            {pendingTestLessons.map((l) => (
              <div
                key={l.id}
                className="p-4 rounded-xl bg-white border border-amber-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{l.pupilName}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                      {formatDisplayDate(l.date)} • Pick-up {l.startTime} ({l.durationMinutes}{' '}
                      mins total)
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 font-medium">{l.focusTopic}</p>
                  <p className="text-xs text-slate-500">
                    Route: {l.pickupLocation} → {l.dropoffLocation}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDecidePendingTestLesson(l.id, 'approved')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                  >
                    ✓ Approve Test Slot
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecidePendingTestLesson(l.id, 'declined')}
                    className="px-3.5 py-2 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Booked Driving Lessons</h2>
            <p className="text-xs text-slate-500">
              Add an optional lesson summary note and click <strong>Mark Delivered</strong> once a
              lesson finishes to update the pupil&apos;s completed hours and cost history.
            </p>
          </div>
          {upcomingConfirmed.length > 0 && (
            <button
              type="button"
              onClick={() => downloadLessonsICS(upcomingConfirmed, 'instructor-lessons.ics')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
            >
              Export All (.ics)
            </button>
          )}
        </div>

        {upcomingConfirmed.length === 0 ? (
          <p className="text-sm text-slate-500">No upcoming booked lessons scheduled.</p>
        ) : (
          <div className="space-y-3">
            {upcomingConfirmed.map((l) => (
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
                      {l.bookingType === 'block10' && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold">
                          10-Lesson Block
                        </span>
                      )}
                      {l.pupilConfirmed24h && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold">
                          ✓ Pupil Confirmed 24h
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
                      onClick={() => onMarkDelivered(l.id, lessonNotesDraft[l.id] || '')}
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
                    value={lessonNotesDraft[l.id] || ''}
                    onChange={(e) =>
                      setLessonNotesDraft((prev) => ({ ...prev, [l.id]: e.target.value }))
                    }
                    placeholder="Optional lesson note for pupil (e.g. Practised spiral roundabouts on A27, focus on clutch control next)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs"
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
// 9. PUPIL LESSONS, REPEAT BOOKINGS, BLOCK BOOKING & RESCHEDULE DASHBOARD
// ---------------------------------------------------------------------------
function PupilDashboardView({
  currentUser,
  lessons,
  unavailability,
  rotaEvents,
  settings,
  onCreateBookingRequest,
  onRescheduleLesson,
  onCancelLesson,
  onConfirm24hAttendance,
  onGoToSettings,
}) {
  const [bookingMode, setBookingMode] = useState('single'); // 'single' | 'repeat' | 'block10'
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [selectedTime, setSelectedTime] = useState('');
  const [focusTopic, setFocusTopic] = useState('Junctions, Roundabouts & Road Positioning');

  // Repeat Booking State
  const [repeatIntervalWeeks, setRepeatIntervalWeeks] = useState(1); // 1, 2, 3, or 4 weeks
  const [repeatCount, setRepeatCount] = useState(4);

  // 10-Lesson Block Booking State
  const [blockStartDate, setBlockStartDate] = useState(getTodayDateStr());
  const [blockPreferredDays, setBlockPreferredDays] = useState([6]); // Default Saturday
  const [blockDefaultTime, setBlockDefaultTime] = useState('10:00');
  const [blockEntries, setBlockEntries] = useState([]);

  // Reschedule / Cancel Modal State
  const [cancelChoiceLesson, setCancelChoiceLesson] = useState(null);
  const [rescheduleTargetLesson, setRescheduleTargetLesson] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTodayDateStr());
  const [rescheduleTime, setRescheduleTime] = useState('');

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

  // Build repeat lesson preview dates
  const repeatPreviewList = useMemo(() => {
    if (bookingMode !== 'repeat' || !selectedDate || !selectedTime) return [];
    const [y, m, d] = normalizeDateStr(selectedDate).split('-').map(Number);
    if (!y || !m || !d) return [];
    const list = [];
    for (let i = 0; i < repeatCount; i++) {
      const dt = new Date(y, m - 1, d + i * repeatIntervalWeeks * 7);
      const dStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      const slots = computeSlotAvailability({
        date: dStr,
        durationMinutes,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
        unavailability,
        rotaEvents,
        settings,
      });
      const match = slots.find((s) => s.startTime === selectedTime);
      list.push({
        date: dStr,
        startTime: selectedTime,
        available: Boolean(match?.available),
        conflictReason: match?.conflictReason || 'Unavailable',
      });
    }
    return list;
  }, [
    bookingMode,
    selectedDate,
    selectedTime,
    repeatCount,
    repeatIntervalWeeks,
    durationMinutes,
    pickupOption,
    dropoffOption,
    lessons,
    unavailability,
    rotaEvents,
    settings,
  ]);

  // Auto-generate 10-lesson block dates when builder inputs change
  const regenerateBlock10Schedule = (startD, daysArr, defaultT) => {
    const activeDays = daysArr.length > 0 ? daysArr : [6];
    const [y, m, d] = normalizeDateStr(startD || getTodayDateStr())
      .split('-')
      .map(Number);
    const cursor = new Date(y, (m || 1) - 1, d || 1);
    const generated = [];
    let safety = 0;
    while (generated.length < 10 && safety < 180) {
      if (activeDays.includes(cursor.getDay())) {
        const dStr = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(cursor.getDate()).padStart(2, '0')}`;
        generated.push({ date: dStr, startTime: defaultT || '10:00' });
      }
      cursor.setDate(cursor.getDate() + 1);
      safety++;
    }
    setBlockEntries(generated);
  };

  useEffect(() => {
    if (bookingMode === 'block10' && blockEntries.length === 0) {
      regenerateBlock10Schedule(blockStartDate, blockPreferredDays, blockDefaultTime);
    }
  }, [bookingMode]);

  const evaluatedBlockEntries = useMemo(() => {
    return blockEntries.map((entry) => {
      const slots = computeSlotAvailability({
        date: entry.date,
        durationMinutes,
        pickupArea: pickupOption?.area || 'PO19',
        dropoffArea: dropoffOption?.area || 'PO19',
        lessons,
        unavailability,
        rotaEvents,
        settings,
      });
      const match = slots.find((s) => s.startTime === entry.startTime);
      return {
        ...entry,
        available: Boolean(match?.available),
        conflictReason: match?.conflictReason || 'Unavailable',
      };
    });
  }, [
    blockEntries,
    durationMinutes,
    pickupOption,
    dropoffOption,
    lessons,
    unavailability,
    rotaEvents,
    settings,
  ]);

  // Reschedule modal available slots
  const rescheduleSlots = useMemo(() => {
    if (!rescheduleTargetLesson) return [];
    const otherLessons = lessons.filter((l) => l.id !== rescheduleTargetLesson.id);
    return computeSlotAvailability({
      date: rescheduleDate,
      durationMinutes: Number(rescheduleTargetLesson.durationMinutes) || 60,
      pickupArea: rescheduleTargetLesson.pickupArea || 'PO19',
      dropoffArea:
        rescheduleTargetLesson.dropoffArea || rescheduleTargetLesson.pickupArea || 'PO19',
      lessons: otherLessons,
      unavailability,
      rotaEvents,
      settings,
    });
  }, [rescheduleTargetLesson, rescheduleDate, lessons, unavailability, rotaEvents, settings]);

  const myUpcomingLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.pupilId === currentUser.id && l.status === 'confirmed' && !l.delivered)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [lessons, currentUser.id]
  );

  const myPendingTestLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.pupilId === currentUser.id && l.status === 'pending')
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [lessons, currentUser.id]
  );

  const lessonsNeeding24hConfirm = useMemo(
    () => myUpcomingLessons.filter((l) => l.reminderSent && !l.pupilConfirmed24h),
    [myUpcomingLessons]
  );

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    const basePayload = {
      durationMinutes,
      pickupArea: pickupOption?.area || 'PO19',
      pickupLocation: pickupOption?.value || 'Chichester',
      dropoffArea: dropoffOption?.area || 'PO19',
      dropoffLocation: dropoffOption?.value || 'Chichester',
      focusTopic,
    };

    if (bookingMode === 'single') {
      if (!selectedTime) return;
      await onCreateBookingRequest({
        ...basePayload,
        date: selectedDate,
        startTime: selectedTime,
        bookingType: 'single',
      });
      setSelectedTime('');
    } else if (bookingMode === 'repeat') {
      const openDates = repeatPreviewList.filter((item) => item.available);
      if (openDates.length === 0) return;
      await onCreateBookingRequest(
        openDates.map((item) => ({
          ...basePayload,
          date: item.date,
          startTime: item.startTime,
          bookingType: 'repeat',
        }))
      );
      setSelectedTime('');
    } else if (bookingMode === 'block10') {
      if (evaluatedBlockEntries.some((item) => !item.available)) return;
      await onCreateBookingRequest(
        evaluatedBlockEntries.map((item) => ({
          ...basePayload,
          date: item.date,
          startTime: item.startTime,
          bookingType: 'block10',
        }))
      );
    }
  };

  const effectiveRates = getEffectiveRatesForPupil(currentUser, settings);
  const block10DiscountPrice = effectiveRates.priceBlock10;

  return (
    <div className="space-y-6">
      {/* Cancel or Reschedule Pop-Up Box */}
      {cancelChoiceLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">
              Cancel or Reschedule Lesson?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              You selected your lesson on{' '}
              <strong>
                {formatDisplayDate(cancelChoiceLesson.date)} at {cancelChoiceLesson.startTime}
              </strong>
              . Would you like to move it to a different date/time, or cancel it completely?
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  const target = cancelChoiceLesson;
                  setCancelChoiceLesson(null);
                  setRescheduleTargetLesson(target);
                  setRescheduleDate(target.date);
                  setRescheduleTime('');
                }}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold"
              >
                Reschedule to Another Date / Time
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = cancelChoiceLesson.id;
                  setCancelChoiceLesson(null);
                  await onCancelLesson(id);
                }}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold"
              >
                Cancel Lesson Permanently
              </button>
              <button
                type="button"
                onClick={() => setCancelChoiceLesson(null)}
                className="w-full py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold"
              >
                Keep Lesson As Booked
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Date & Time Picker Modal */}
      {rescheduleTargetLesson && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200 p-6 shadow-2xl space-y-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                Reschedule Driving Lesson
              </span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                Choose a New Date &amp; Available Start Time
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Current slot: {formatDisplayDate(rescheduleTargetLesson.date)} at{' '}
                {rescheduleTargetLesson.startTime} ({rescheduleTargetLesson.durationMinutes} mins)
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">New Lesson Date</label>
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
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Available Start Times on {formatDisplayDate(rescheduleDate)}
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto">
                {rescheduleSlots.map((slot) => {
                  const active = rescheduleTime === slot.startTime;
                  return (
                    <button
                      key={slot.startTime}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setRescheduleTime(slot.startTime)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border ${
                        !slot.available
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                          : active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-800 border-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      {slot.startTime}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTargetLesson(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!rescheduleTime}
                onClick={async () => {
                  await onRescheduleLesson(
                    rescheduleTargetLesson.id,
                    rescheduleDate,
                    rescheduleTime
                  );
                  setRescheduleTargetLesson(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40"
              >
                Confirm New Time
              </button>
            </div>
          </div>
        </div>
      )}

      {lessonsNeeding24hConfirm.map((l) => (
        <div
          key={l.id}
          className="p-4 rounded-2xl bg-amber-100 border border-amber-300 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
              24-Hour Lesson Confirmation Needed
            </p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">
              Tomorrow ({formatDisplayDate(l.date)}) at {l.startTime} • Pick-up:{' '}
              {l.pickupLocation || l.pickupArea}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onConfirm24hAttendance(l.id)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold self-start sm:self-auto"
          >
            Confirm Still Attending
          </button>
        </div>
      ))}

      <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs sm:text-sm text-sky-900">
          <strong>Tip:</strong> Need to enter your UK driving licence details, save your home or
          alternative pick-up/drop-off addresses, or sync your calendar? Open{' '}
          <strong>Settings (⚙️)</strong>.
        </p>
        <button
          type="button"
          onClick={onGoToSettings}
          className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap self-start sm:self-auto"
        >
          Open Settings
        </button>
      </div>

      {/* Book Driving Lessons Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Book a Driving Lesson</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Available slots automatically include your instructor&apos;s 10-minute post-lesson
              notes buffer and a 30-minute travel radius between pick-up and drop-off points.
            </p>
          </div>

          {/* Booking Mode Selector */}
          <div className="flex bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
            {[
              { id: 'single', label: 'Single Lesson' },
              { id: 'repeat', label: 'Repeat Booking' },
              { id: 'block10', label: '10-Lesson Block' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setBookingMode(tab.id);
                  setSelectedTime('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  bookingMode === tab.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleBookSubmit} className="space-y-4">
          {/* Shared Pick-Up, Drop-Off & Duration Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Duration</label>
              <select
                value={durationMinutes}
                onChange={(e) => {
                  setDurationMinutes(Number(e.target.value));
                  setSelectedTime('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              >
                <option value={60}>
                  1 Hour (60 mins) — £{calculateLessonRate(60, settings, currentUser)}
                </option>
                <option value={90}>
                  1.5 Hours (90 mins) — £{calculateLessonRate(90, settings, currentUser)}
                </option>
                <option value={120}>
                  2 Hours (120 mins) — £{calculateLessonRate(120, settings, currentUser)}
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Pick-Up Location
              </label>
              <select
                value={pickupChoiceId}
                onChange={(e) => {
                  setPickupChoiceId(e.target.value);
                  setSelectedTime('');
                }}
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
                onChange={(e) => {
                  setDropoffChoiceId(e.target.value);
                  setSelectedTime('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
              >
                {locationOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* SINGLE OR REPEAT BOOKING CONTROLS */}
          {bookingMode !== 'block10' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {bookingMode === 'repeat' ? 'First Lesson Date' : 'Lesson Date'}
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

                {bookingMode === 'repeat' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Repeat Frequency
                      </label>
                      <select
                        value={repeatIntervalWeeks}
                        onChange={(e) => setRepeatIntervalWeeks(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                      >
                        <option value={1}>Every Week</option>
                        <option value={2}>Every 2 Weeks</option>
                        <option value={3}>Every 3 Weeks</option>
                        <option value={4}>Every 4 Weeks</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Number of Repeat Lessons
                      </label>
                      <select
                        value={repeatCount}
                        onChange={(e) => setRepeatCount(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                      >
                        {[2, 3, 4, 5, 6, 8, 10].map((num) => (
                          <option key={num} value={num}>
                            {num} Lessons
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Available Start Times on {formatDisplayDate(selectedDate)} (07:00 – 18:00)
                </label>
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

              {bookingMode === 'repeat' && selectedTime && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-xs font-bold text-slate-800">
                    Repeat Schedule Preview ({repeatPreviewList.filter((i) => i.available).length} of{' '}
                    {repeatPreviewList.length} dates open):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {repeatPreviewList.map((item) => (
                      <div
                        key={item.date}
                        className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                          item.available
                            ? 'bg-white border-emerald-200 text-slate-800'
                            : 'bg-red-50 border-red-200 text-red-700'
                        }`}
                      >
                        <span className="font-semibold">
                          {formatDisplayDate(item.date)} at {item.startTime}
                        </span>
                        <span className="font-bold">
                          {item.available ? '✓ Available' : item.conflictReason}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* 10-LESSON BLOCK BOOKING BUILDER */}
          {bookingMode === 'block10' && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    10-Lesson Block Booking Schedule (£{block10DiscountPrice.toFixed(2)} block rate)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Choose your preferred day(s) of the week or customize individual dates &amp;
                    times for all 10 lessons below.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start From</label>
                  <CalendarDateInput
                    value={blockStartDate}
                    minDate={getTodayDateStr()}
                    onChange={(newStart) => {
                      setBlockStartDate(newStart);
                      regenerateBlock10Schedule(newStart, blockPreferredDays, blockDefaultTime);
                    }}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Default Start Time
                  </label>
                  <input
                    type="time"
                    value={blockDefaultTime}
                    onChange={(e) => {
                      setBlockDefaultTime(e.target.value);
                      regenerateBlock10Schedule(blockStartDate, blockPreferredDays, e.target.value);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Preferred Days
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { d: 1, l: 'Mon' },
                      { d: 2, l: 'Tue' },
                      { d: 3, l: 'Wed' },
                      { d: 4, l: 'Thu' },
                      { d: 5, l: 'Fri' },
                      { d: 6, l: 'Sat' },
                      { d: 0, l: 'Sun' },
                    ].map((dayObj) => {
                      const active = blockPreferredDays.includes(dayObj.d);
                      return (
                        <button
                          key={dayObj.d}
                          type="button"
                          onClick={() => {
                            const nextDays = active
                              ? blockPreferredDays.filter((x) => x !== dayObj.d)
                              : [...blockPreferredDays, dayObj.d];
                            setBlockPreferredDays(nextDays);
                            regenerateBlock10Schedule(blockStartDate, nextDays, blockDefaultTime);
                          }}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {dayObj.l}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 10 Editable Lesson Rows */}
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {evaluatedBlockEntries.map((entry, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-12 gap-2 items-center ${
                      entry.available
                        ? 'bg-white border-slate-200'
                        : 'bg-red-50/70 border-red-200'
                    }`}
                  >
                    <span className="sm:col-span-2 text-xs font-extrabold text-slate-700">
                      Lesson {idx + 1}
                    </span>
                    <div className="sm:col-span-5">
                      <CalendarDateInput
                        value={entry.date}
                        minDate={getTodayDateStr()}
                        onChange={(newDate) => {
                          setBlockEntries((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, date: newDate } : item
                            )
                          );
                        }}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="time"
                        value={entry.startTime}
                        onChange={(e) => {
                          setBlockEntries((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, startTime: e.target.value } : item
                            )
                          );
                        }}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold"
                      />
                    </div>
                    <div className="sm:col-span-3 text-right">
                      <span
                        className={`text-[11px] font-bold px-2 py-1 rounded-full ${
                          entry.available
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {entry.available ? '✓ Open' : entry.conflictReason}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Lesson Focus / Skill Goal
            </label>
            <input
              type="text"
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value)}
              placeholder="e.g. Roundabouts, Parallel Parking, Dual Carriageway"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={
              bookingMode === 'single'
                ? !selectedTime
                : bookingMode === 'repeat'
                ? !selectedTime || repeatPreviewList.filter((i) => i.available).length === 0
                : evaluatedBlockEntries.length < 10 ||
                  evaluatedBlockEntries.some((i) => !i.available)
            }
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm disabled:opacity-40"
          >
            {bookingMode === 'single'
              ? selectedTime
                ? `Book ${durationMinutes}min Lesson at ${selectedTime}`
                : 'Select an Available Start Time Above'
              : bookingMode === 'repeat'
              ? `Book ${repeatPreviewList.filter((i) => i.available).length} Repeat Lesson(s)`
              : 'Confirm & Book All 10 Block Lessons'}
          </button>
        </form>
      </div>

      {/* Pending Practical Driving Test Requests */}
      {myPendingTestLessons.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-amber-900">
            Practical Driving Test Bookings Awaiting Instructor Approval
          </h2>
          {myPendingTestLessons.map((l) => (
            <div
              key={l.id}
              className="p-4 rounded-xl bg-white border border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div>
                <p className="font-bold text-slate-900 text-sm">
                  {formatDisplayDate(l.date)} • Pick-up {l.startTime} ({l.durationMinutes} mins)
                </p>
                <p className="text-xs text-slate-600 mt-0.5">{l.focusTopic}</p>
              </div>
              <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 self-start sm:self-center">
                Awaiting Instructor Approval
              </span>
            </div>
          ))}
        </div>
      )}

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
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {formatDisplayDate(l.date)} at {l.startTime} ({l.durationMinutes} mins)
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-bold uppercase bg-emerald-100 text-emerald-800">
                      Booked
                    </span>
                    {l.bookingType === 'block10' && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full font-bold bg-purple-100 text-purple-800">
                        10-Lesson Block
                      </span>
                    )}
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
                      setRescheduleTargetLesson(l);
                      setRescheduleDate(l.date);
                      setRescheduleTime('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold"
                  >
                    Reschedule
                  </button>
                  <a
                    href={buildGoogleCalendarUrl(l)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold"
                  >
                    + Google Calendar
                  </a>
                  <button
                    type="button"
                    onClick={() => setCancelChoiceLesson(l)}
                    className="px-3 py-1.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 text-xs font-bold"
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

// ---------------------------------------------------------------------------
// 10. PUPIL DIARY TAB (BOOKED, PREVIOUS + INSTRUCTOR NOTES, CANCELLED & COSTS)
// ---------------------------------------------------------------------------
function PupilLessonDiaryAndCostsView({ currentUser, lessons, settings }) {
  const [diaryTab, setDiaryTab] = useState('booked'); // 'booked' | 'previous' | 'cancelled'

  const myLessons = useMemo(
    () => lessons.filter((l) => l.pupilId === currentUser.id),
    [lessons, currentUser.id]
  );

  const bookedLessons = useMemo(
    () =>
      myLessons
        .filter((l) => l.status === 'confirmed' && !l.delivered)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [myLessons]
  );

  const previousLessons = useMemo(
    () =>
      myLessons
        .filter((l) => l.status === 'completed' || l.delivered)
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)),
    [myLessons]
  );

  const cancelledLessons = useMemo(
    () =>
      myLessons
        .filter((l) => l.status === 'cancelled')
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)),
    [myLessons]
  );

  const completedHours = Number(currentUser.hoursDelivered) || 0;
  const bookedHours = Number(currentUser.hoursBooked) || 0;

  const completedCost = useMemo(
    () =>
      previousLessons.reduce(
        (sum, l) => sum + calculateLessonRate(l.durationMinutes, settings, currentUser),
        0
      ),
    [previousLessons, settings, currentUser]
  );

  const upcomingBookedCost = useMemo(
    () =>
      bookedLessons.reduce(
        (sum, l) => sum + calculateLessonRate(l.durationMinutes, settings, currentUser),
        0
      ),
    [bookedLessons, settings, currentUser]
  );

  const effectiveRates = getEffectiveRatesForPupil(currentUser, settings);

  return (
    <div className="space-y-6">
      {/* Hours & Lesson Cost Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Hours Completed
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 mt-1">
            {completedHours} hrs
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Hours Booked
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-sky-600 mt-1">
            {bookedHours} hrs
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Completed Lessons Cost
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
            £{completedCost.toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {previousLessons.length} completed lesson(s)
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Upcoming Booked Cost
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1">
            £{upcomingBookedCost.toFixed(2)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {bookedLessons.length} upcoming lesson(s)
          </p>
        </div>
      </div>

      {/* Current Lesson Rates Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold uppercase tracking-wider text-amber-400">
          {effectiveRates.hasCustomRates ? 'Your Agreed Lesson Rates:' : 'Lesson Rates:'}
        </span>
        <div className="flex flex-wrap gap-4 font-semibold">
          <span>1 hr: £{effectiveRates.price1hr.toFixed(2)}</span>
          <span>1.5 hrs: £{effectiveRates.price1_5hr.toFixed(2)}</span>
          <span>2 hrs: £{effectiveRates.price2hr.toFixed(2)}</span>
          <span>10-Lesson Block: £{effectiveRates.priceBlock10.toFixed(2)}</span>
        </div>
      </div>

      {/* Segmented Toggle Buttons: Lessons Booked / Previous Lessons / Cancelled Lessons */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-3 gap-2 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setDiaryTab('booked')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              diaryTab === 'booked'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Lessons Booked</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-sky-500/20 text-current">
              {bookedLessons.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDiaryTab('previous')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              diaryTab === 'previous'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Previous Lessons</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/20 text-current">
              {previousLessons.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDiaryTab('cancelled')}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              diaryTab === 'cancelled'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Cancelled Lessons</span>
            <span className="px-2 py-0.5 rounded-full text-[11px] bg-red-500/20 text-current">
              {cancelledLessons.length}
            </span>
          </button>
        </div>

        {/* Tab 1: Lessons Booked */}
        {diaryTab === 'booked' && (
          <div className="space-y-3">
            {bookedLessons.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No upcoming lessons booked right now.
              </p>
            ) : (
              bookedLessons.map((l) => {
                const cost = calculateLessonRate(l.durationMinutes, settings, currentUser);
                return (
                  <div
                    key={l.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Pick-up: {l.pickupLocation || l.pickupArea} • Drop-off:{' '}
                        {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-900 bg-white px-3 py-1 rounded-full border border-slate-200">
                        £{cost.toFixed(2)}
                      </span>
                      <span className="text-xs font-bold text-sky-700 bg-sky-100 px-2.5 py-1 rounded-full">
                        Booked
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tab 2: Previous Lessons + Instructor Notes */}
        {diaryTab === 'previous' && (
          <div className="space-y-3">
            {previousLessons.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No completed lessons recorded yet.
              </p>
            ) : (
              previousLessons.map((l) => {
                const cost = calculateLessonRate(l.durationMinutes, settings, currentUser);
                return (
                  <div
                    key={l.id}
                    className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">Focus: {l.focusTopic}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 bg-white px-3 py-1 rounded-full border border-slate-200">
                          £{cost.toFixed(2)}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
                          Completed
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-slate-200">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                        Instructor Notes for This Lesson
                      </p>
                      <p className="text-xs text-slate-700 mt-1">
                        {l.instructorLessonNote || 'No specific notes added for this lesson.'}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tab 3: Cancelled Lessons */}
        {diaryTab === 'cancelled' && (
          <div className="space-y-3">
            {cancelledLessons.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No cancelled lessons.</p>
            ) : (
              cancelledLessons.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-xl border border-red-200 bg-red-50/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Pick-up: {l.pickupLocation || l.pickupArea}
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-red-600 bg-red-100 px-3 py-1 rounded-full self-start sm:self-center">
                    Cancelled
                  </span>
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
// 11. GOOGLE CALENDAR-STYLE DIARY VIEW (INSTRUCTOR MONTH / WEEK / SCHEDULE)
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
                    {dayLessons.some((l) => l.status === 'confirmed' || l.status === 'completed') && (
                      <div
                        className="h-1.5 w-full rounded-full bg-emerald-500"
                        title="Booked / Completed Lesson(s)"
                      />
                    )}
                    {dayLessons.some((l) => l.status === 'pending') && (
                      <div
                        className="h-1.5 w-full rounded-full bg-amber-400"
                        title="Pending Driving Test Approval"
                      />
                    )}
                    {(dayUnavail.length > 0 || dayRota.length > 0) && (
                      <div
                        className="h-1.5 w-full rounded-full bg-indigo-400"
                        title="Work Rota / Unavailable"
                      />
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
                            l.status === 'pending' ? 'bg-amber-400' : 'bg-emerald-500'
                          }`}
                        />
                        <p className="text-[10px] font-bold text-slate-700 truncate">
                          {l.startTime} {isInstructor ? l.pupilName : 'Lesson'}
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
                    {isInstructor ? l.pupilName : SCHOOL_NAME} — {l.focusTopic}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Pick-up: {l.pickupLocation || l.pickupArea} • Drop-off:{' '}
                    {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold uppercase self-start sm:self-center bg-emerald-100 text-emerald-800">
                  {l.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {viewMode !== 'schedule' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Agenda for {formatDisplayDate(selectedDate)}
            </h3>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-1.5 rounded-full bg-emerald-500 inline-block" /> Booked
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-1.5 rounded-full bg-amber-400 inline-block" /> Test Pending
              </span>
              {isInstructor && (
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-1.5 rounded-full bg-indigo-400 inline-block" /> Work Rota /
                  Blocked
                </span>
              )}
            </div>
          </div>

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
                      {l.startTime} ({l.durationMinutes} mins) —{' '}
                      {isInstructor ? l.pupilName : 'Driving Lesson'}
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
// 12. INSTRUCTOR PUPILS DIRECTORY (HOURS, LESSONS, LICENCE, RATES & SYLLABUS)
// ---------------------------------------------------------------------------
function InstructorPupilsDirectoryView({
  accounts,
  lessons,
  settings,
  onUpdateTopicStatus,
  onUpdateInstructorNotes,
  onUpdatePupilTestDates,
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

  // Driving Licence Verification State
  const [licenceNumber, setLicenceNumber] = useState('');
  const [licenceExpiryDate, setLicenceExpiryDate] = useState('');
  const [licenceCheckCode, setLicenceCheckCode] = useState('');
  const [licenceNeedsGlasses, setLicenceNeedsGlasses] = useState(false);
  const [licenceVerified, setLicenceVerified] = useState(false);

  // Manual Hours Adjustment State
  const [editingHours, setEditingHours] = useState(false);
  const [hoursDeliveredInput, setHoursDeliveredInput] = useState(0);
  const [hoursCancelledInput, setHoursCancelledInput] = useState(0);
  const [hoursBookedInput, setHoursBookedInput] = useState(0);

  // Custom Per-Pupil Lesson Rates State
  const [custom1hr, setCustom1hr] = useState('');
  const [custom1_5hr, setCustom1_5hr] = useState('');
  const [custom2hr, setCustom2hr] = useState('');
  const [customBlock10, setCustomBlock10] = useState('');

  useEffect(() => {
    if (!selectedPupil) return;
    setLicenceNumber(selectedPupil.licenceNumber || '');
    setLicenceExpiryDate(selectedPupil.licenceExpiryDate || '');
    setLicenceCheckCode(selectedPupil.licenceCheckCode || '');
    setLicenceNeedsGlasses(Boolean(selectedPupil.licenceNeedsGlasses));
    setLicenceVerified(Boolean(selectedPupil.licenceVerified));

    setHoursDeliveredInput(Number(selectedPupil.hoursDelivered) || 0);
    setHoursCancelledInput(Number(selectedPupil.hoursCancelled) || 0);
    setHoursBookedInput(Number(selectedPupil.hoursBooked) || 0);
    setEditingHours(false);

    const cr = selectedPupil.customRates || {};
    setCustom1hr(cr.price1hr !== undefined ? String(cr.price1hr) : '');
    setCustom1_5hr(cr.price1_5hr !== undefined ? String(cr.price1_5hr) : '');
    setCustom2hr(cr.price2hr !== undefined ? String(cr.price2hr) : '');
    setCustomBlock10(cr.priceBlock10 !== undefined ? String(cr.priceBlock10) : '');
  }, [selectedPupil]);

  const pupilLessons = useMemo(() => {
    if (!selectedPupil) return { future: [], past: [] };
    const allForPupil = lessons.filter((l) => l.pupilId === selectedPupil.id);
    const future = allForPupil
      .filter((l) => l.status === 'confirmed' && !l.delivered)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
    const past = allForPupil
      .filter((l) => l.status === 'completed' || l.delivered || l.status === 'cancelled')
      .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
    return { future, past };
  }, [lessons, selectedPupil]);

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

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Pupil Directory</h2>
          <p className="text-sm text-slate-500 mt-1">
            Select a pupil below to view their delivered/cancelled/booked hours, lesson history,
            pick-up &amp; drop-off addresses, driving licence verification, custom rates, or DVSA
            syllabus.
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
            const bookedHrs = Number(pupil.hoursBooked) || 0;
            const deliveredHrs = Number(pupil.hoursDelivered) || 0;

            return (
              <button
                key={pupil.id}
                type="button"
                onClick={() => {
                  setSelectedPupilId(pupil.id);
                  setActiveSubView('lessons');
                  setLessonFilterTab('future');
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

                {(pupil.theoryTestPassedDate || pupil.drivingTestScheduledDate) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pupil.theoryTestPassedDate && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        Theory {pupil.theoryTestPassed ? 'Passed' : 'Date'}:{' '}
                        {formatShortUKDate(pupil.theoryTestPassedDate)}
                      </span>
                    )}
                    {pupil.drivingTestScheduledDate && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        Test: {formatShortUKDate(pupil.drivingTestScheduledDate)}
                        {pupil.drivingTestTime ? ` @ ${pupil.drivingTestTime}` : ''}
                      </span>
                    )}
                  </div>
                )}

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
                  <div
                    className={`flex justify-between text-xs mt-2 ${
                      isSelected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    <span>{deliveredHrs} hrs delivered</span>
                    <span>{bookedHrs} hrs booked</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Pupil Detail Card */}
      {selectedPupil && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
          {/* Header + Action Buttons */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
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
              <button
                type="button"
                onClick={() => setActiveSubView('lessons')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  activeSubView === 'lessons'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Lessons &amp; Hours
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('addresses')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  activeSubView === 'addresses'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Pick-up &amp; Drop-off
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('licence')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  activeSubView === 'licence'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Driving Licence
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('rates')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  activeSubView === 'rates'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Lesson Rates
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('syllabus')}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  activeSubView === 'syllabus'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Syllabus &amp; Progress
              </button>

              <button
                type="button"
                onClick={() => onMessagePupil(selectedPupil.id)}
                className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-sm"
              >
                Send Message →
              </button>
            </div>
          </div>

          {/* Delivered / Cancelled / Booked Hours Summary Strip */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-emerald-700">
                  {Number(selectedPupil.hoursDelivered) || 0} hrs
                </p>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">Delivered</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-red-600">
                  {Number(selectedPupil.hoursCancelled) || 0} hrs
                </p>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">Cancelled</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-sky-700">
                  {Number(selectedPupil.hoursBooked) || 0} hrs
                </p>
                <p className="text-xs font-semibold text-slate-500 mt-0.5">Booked</p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingHours((prev) => !prev)}
                className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
              >
                {editingHours ? 'Close Manual Hours Editor' : 'Adjust Hours Manually'}
              </button>
            </div>

            {editingHours && (
              <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Delivered (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={hoursDeliveredInput}
                    onChange={(e) => setHoursDeliveredInput(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Cancelled (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={hoursCancelledInput}
                    onChange={(e) => setHoursCancelledInput(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Booked (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={hoursBookedInput}
                    onChange={(e) => setHoursBookedInput(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-bold"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdatePupilTestDates(selectedPupil.id, {
                      hoursDelivered: hoursDeliveredInput,
                      hoursCancelled: hoursCancelledInput,
                      hoursBooked: hoursBookedInput,
                    });
                    setEditingHours(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  Save Hours
                </button>
              </div>
            )}
          </div>

          {/* Sub-View 1: Future Lessons & Past Lessons */}
          {activeSubView === 'lessons' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setLessonFilterTab('future')}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    lessonFilterTab === 'future'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Future Lessons ({pupilLessons.future.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLessonFilterTab('past')}
                  className={`py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    lessonFilterTab === 'past'
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Past Lessons ({pupilLessons.past.length})
                </button>
              </div>

              {lessonFilterTab === 'future' && (
                <div className="space-y-2.5">
                  {pupilLessons.future.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-8">
                      No future lessons booked for {selectedPupil.name}.
                    </p>
                  ) : (
                    pupilLessons.future.map((l) => (
                      <div
                        key={l.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Pick-up: {l.pickupLocation || l.pickupArea} • Drop-off:{' '}
                            {l.dropoffLocation || l.dropoffArea || l.pickupArea}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-sky-700 bg-sky-100 px-3 py-1 rounded-full self-start sm:self-center">
                          Booked
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {lessonFilterTab === 'past' && (
                <div className="space-y-2.5">
                  {pupilLessons.past.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-8">
                      No past delivered or cancelled lessons recorded yet.
                    </p>
                  ) : (
                    pupilLessons.past.map((l) => {
                      const isCancelled = l.status === 'cancelled';
                      return (
                        <div
                          key={l.id}
                          className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {formatDisplayDate(l.date)} • {l.startTime} ({l.durationMinutes} mins)
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Pick-up: {l.pickupLocation || l.pickupArea} • Focus: {l.focusTopic}
                            </p>
                          </div>
                          {isCancelled ? (
                            <span className="text-xs font-extrabold text-red-600 self-start sm:self-center">
                              Cancelled
                            </span>
                          ) : (
                            <span className="text-xs font-extrabold text-emerald-600 self-start sm:self-center">
                              Delivered
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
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
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    UK Driving Licence Details &amp; Physical Verification
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pupils submit their driver number and DVLA check code in their Settings; check
                    their photocard in person at the start of the first lesson and tick verified.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    licenceVerified
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : 'bg-amber-100 text-amber-800 border-amber-200'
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
                    maxLength={18}
                    value={licenceNumber}
                    onChange={(e) => setLicenceNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. TAYLO905126A99IJ"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Photocard Expiry Date
                  </label>
                  <CalendarDateInput
                    value={licenceExpiryDate}
                    placeholder="Select expiry date..."
                    allowClear
                    onChange={(val) => setLicenceExpiryDate(val)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    DVLA Check Code
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={licenceCheckCode}
                    onChange={(e) => setLicenceCheckCode(e.target.value)}
                    placeholder="8-character code"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={licenceNeedsGlasses}
                    onChange={(e) => setLicenceNeedsGlasses(e.target.checked)}
                  />
                  Glasses / Corrective Lenses Required (Code 01)
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={licenceVerified}
                    onChange={(e) => setLicenceVerified(e.target.checked)}
                  />
                  Photocard Physically Sighted &amp; Verified at First Lesson
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdatePupilTestDates(selectedPupil.id, {
                    licenceNumber: licenceNumber.trim().toUpperCase(),
                    licenceExpiryDate,
                    licenceCheckCode: licenceCheckCode.trim(),
                    licenceNeedsGlasses,
                    licenceVerified,
                  })
                }
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Save Driving Licence Record
              </button>
            </div>
          )}

          {/* Sub-View 4: Custom Lesson Rates for This Pupil */}
          {activeSubView === 'rates' && (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-base font-bold text-slate-900">
                    Custom Lesson Rates for {selectedPupil.name}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Override your default school rates for this pupil, or leave blank to use your
                    standard rates from Settings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setCustom1hr('');
                    setCustom1_5hr('');
                    setCustom2hr('');
                    setCustomBlock10('');
                    await onUpdatePupilTestDates(selectedPupil.id, { customRates: {} });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  Reset to School Defaults
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    1 Hour (£) — Default £{settings.price1hr ?? 38}
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={custom1hr}
                    onChange={(e) => setCustom1hr(e.target.value)}
                    placeholder={`£${settings.price1hr ?? 38}`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    1.5 Hours (£) — Default £{settings.price1_5hr ?? 57}
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={custom1_5hr}
                    onChange={(e) => setCustom1_5hr(e.target.value)}
                    placeholder={`£${settings.price1_5hr ?? 57}`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    2 Hours (£) — Default £{settings.price2hr ?? 76}
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="0"
                    value={custom2hr}
                    onChange={(e) => setCustom2hr(e.target.value)}
                    placeholder={`£${settings.price2hr ?? 76}`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    10-Lesson Block (£) — Default £{settings.priceBlock10 ?? 350}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    value={customBlock10}
                    onChange={(e) => setCustomBlock10(e.target.value)}
                    placeholder={`£${settings.priceBlock10 ?? 350}`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdatePupilTestDates(selectedPupil.id, {
                    customRates: {
                      price1hr: custom1hr !== '' ? Number(custom1hr) : '',
                      price1_5hr: custom1_5hr !== '' ? Number(custom1_5hr) : '',
                      price2hr: custom2hr !== '' ? Number(custom2hr) : '',
                      priceBlock10: customBlock10 !== '' ? Number(customBlock10) : '',
                    },
                  })
                }
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Save Pupil Lesson Rates
              </button>
            </div>
          )}

          {/* Sub-View 5: Syllabus, Progress & Test Dates */}
          {activeSubView === 'syllabus' && (
            <SyllabusFlowchartView
              currentUser={{ role: 'instructor' }}
              accounts={accounts}
              forcedPupilId={selectedPupil.id}
              onUpdateTopicStatus={onUpdateTopicStatus}
              onUpdateInstructorNotes={onUpdateInstructorNotes}
              onUpdatePupilTestDates={onUpdatePupilTestDates}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 13. DVSA SYLLABUS & TEST DATES VIEW (PUPIL SELF-SERVICE & INSTRUCTOR SYNC)
// ---------------------------------------------------------------------------
function SyllabusFlowchartView({
  currentUser,
  accounts,
  forcedPupilId,
  onUpdateTopicStatus,
  onUpdateInstructorNotes,
  onUpdatePupilTestDates,
  onPupilSubmitTestDates,
}) {
  const isInstructor = currentUser.role === 'instructor';
  const targetPupil = useMemo(
    () => accounts.find((a) => a.id === forcedPupilId) || currentUser,
    [accounts, forcedPupilId, currentUser]
  );

  const [notesDraft, setNotesDraft] = useState(targetPupil?.instructorNotes || '');
  const [theoryPassedDate, setTheoryPassedDate] = useState(
    targetPupil?.theoryTestPassedDate || ''
  );
  const [theoryPassedChecked, setTheoryPassedChecked] = useState(
    Boolean(targetPupil?.theoryTestPassed)
  );
  const [drivingScheduledDate, setDrivingScheduledDate] = useState(
    targetPupil?.drivingTestScheduledDate || ''
  );
  const [drivingTestTime, setDrivingTestTime] = useState(
    targetPupil?.drivingTestTime || '10:14'
  );
  const [drivingTestCentre, setDrivingTestCentre] = useState(
    targetPupil?.drivingTestCentre || DVSA_TEST_CENTRES[0].name
  );
  const [drivingPassedChecked, setDrivingPassedChecked] = useState(
    Boolean(targetPupil?.drivingTestPassed)
  );
  const [submittingTests, setSubmittingTests] = useState(false);

  useEffect(() => {
    setNotesDraft(targetPupil?.instructorNotes || '');
    setTheoryPassedDate(targetPupil?.theoryTestPassedDate || '');
    setTheoryPassedChecked(Boolean(targetPupil?.theoryTestPassed));
    setDrivingScheduledDate(targetPupil?.drivingTestScheduledDate || '');
    setDrivingTestTime(targetPupil?.drivingTestTime || '10:14');
    setDrivingTestCentre(targetPupil?.drivingTestCentre || DVSA_TEST_CENTRES[0].name);
    setDrivingPassedChecked(Boolean(targetPupil?.drivingTestPassed));
  }, [
    targetPupil?.id,
    targetPupil?.instructorNotes,
    targetPupil?.theoryTestPassedDate,
    targetPupil?.theoryTestPassed,
    targetPupil?.drivingTestScheduledDate,
    targetPupil?.drivingTestTime,
    targetPupil?.drivingTestCentre,
    targetPupil?.drivingTestPassed,
  ]);

  const isTheoryLockedForPupil = !isInstructor && Boolean(targetPupil?.theoryTestPassed);
  const isDrivingLockedForPupil = !isInstructor && Boolean(targetPupil?.drivingTestPassed);
  const isDrivingUnlocked = isInstructor || Boolean(targetPupil?.theoryTestPassed);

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

  const handlePupilSaveTheory = async () => {
    if (!theoryPassedDate || !onPupilSubmitTestDates) return;
    setSubmittingTests(true);
    try {
      await onPupilSubmitTestDates({
        theoryTestDate: theoryPassedDate,
        theoryTestPassed: theoryPassedChecked,
        drivingTestDate: drivingScheduledDate,
        drivingTestTime,
        drivingTestCentre,
        drivingTestPassed: drivingPassedChecked,
        triggerTestBookingCheck: false,
      });
    } finally {
      setSubmittingTests(false);
    }
  };

  const handlePupilSaveDrivingTest = async () => {
    if (!drivingScheduledDate || !drivingTestTime || !onPupilSubmitTestDates) return;
    setSubmittingTests(true);
    try {
      await onPupilSubmitTestDates({
        theoryTestDate: theoryPassedDate,
        theoryTestPassed: theoryPassedChecked,
        drivingTestDate: drivingScheduledDate,
        drivingTestTime,
        drivingTestCentre,
        drivingTestPassed: drivingPassedChecked,
        triggerTestBookingCheck: !drivingPassedChecked,
      });
    } finally {
      setSubmittingTests(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Theory Test & Practical Driving Test Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Theory Test &amp; Practical Driving Test — {targetPupil?.name}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isInstructor
              ? 'View or update this pupil’s Theory Test pass status, Practical Driving Test date, time, and test centre.'
              : 'Enter your Theory Test date and tick Passed once you pass. Once Theory Test Passed is saved, you can enter your Practical Driving Test date, time, and test centre.'}
          </p>
        </div>

        {/* 1. THEORY TEST BOX */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">1. DVSA Theory Test</h4>
            {theoryPassedChecked && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                ✓ Theory Test Passed {theoryPassedDate ? `(${formatDisplayDate(theoryPassedDate)})` : ''}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Theory Test Date
              </label>
              {isTheoryLockedForPupil ? (
                <div className="px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-sm font-bold text-emerald-900 flex items-center justify-between">
                  <span>{formatDisplayDate(theoryPassedDate)}</span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Locked (Passed)
                  </span>
                </div>
              ) : (
                <CalendarDateInput
                  value={theoryPassedDate}
                  placeholder="Select Theory Test date..."
                  allowClear={!theoryPassedChecked}
                  onChange={(val) => setTheoryPassedDate(val)}
                />
              )}
            </div>

            <div className="sm:col-span-6 pt-0 sm:pt-5">
              <label
                className={`flex items-center gap-2.5 text-xs sm:text-sm font-bold ${
                  isTheoryLockedForPupil
                    ? 'text-emerald-800 cursor-not-allowed'
                    : 'text-slate-800 cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={isTheoryLockedForPupil || !theoryPassedDate}
                  checked={theoryPassedChecked}
                  onChange={(e) => setTheoryPassedChecked(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Passed on this date</span>
              </label>
            </div>
          </div>

          {!isInstructor && !isTheoryLockedForPupil && (
            <button
              type="button"
              disabled={!theoryPassedDate || submittingTests}
              onClick={handlePupilSaveTheory}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-40"
            >
              {theoryPassedChecked
                ? 'Save & Lock Theory Test Pass Date'
                : 'Save Theory Test Date'}
            </button>
          )}
        </div>

        {/* 2. PRACTICAL DRIVING TEST BOX */}
        <div
          className={`p-4 rounded-2xl border space-y-3 transition-opacity ${
            isDrivingUnlocked
              ? 'bg-slate-50 border-slate-200'
              : 'bg-slate-100/70 border-slate-200 opacity-65'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">2. Practical Driving Test</h4>
            {!isDrivingUnlocked ? (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                Locked until Theory Test is ticked as Passed
              </span>
            ) : drivingPassedChecked ? (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                ✓ Practical Test Passed!
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Driving Test Date
              </label>
              {!isDrivingUnlocked || isDrivingLockedForPupil ? (
                <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white/70 text-sm font-semibold text-slate-500 flex items-center justify-between">
                  <span>
                    {drivingScheduledDate
                      ? formatDisplayDate(drivingScheduledDate)
                      : 'Select date...'}
                  </span>
                  <span className="text-[10px] font-bold uppercase">Locked</span>
                </div>
              ) : (
                <CalendarDateInput
                  value={drivingScheduledDate}
                  minDate={getTodayDateStr()}
                  placeholder="Select Driving Test date..."
                  allowClear={!drivingPassedChecked}
                  onChange={(val) => setDrivingScheduledDate(val)}
                />
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Driving Test Time
              </label>
              <input
                type="time"
                disabled={!isDrivingUnlocked || isDrivingLockedForPupil}
                value={drivingTestTime}
                onChange={(e) => setDrivingTestTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm disabled:bg-slate-100 disabled:text-slate-400"
              />
            </div>

            <div className="sm:col-span-5">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                DVSA Driving Test Centre
              </label>
              <select
                disabled={!isDrivingUnlocked || isDrivingLockedForPupil}
                value={drivingTestCentre}
                onChange={(e) => setDrivingTestCentre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm disabled:bg-slate-100 disabled:text-slate-400"
              >
                {DVSA_TEST_CENTRES.map((centre) => (
                  <option key={centre.id} value={centre.name}>
                    {centre.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-1">
            <label
              className={`flex items-center gap-2.5 text-xs sm:text-sm font-bold ${
                !isDrivingUnlocked || isDrivingLockedForPupil
                  ? 'text-slate-400 cursor-not-allowed'
                  : 'text-slate-800 cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                disabled={!isDrivingUnlocked || isDrivingLockedForPupil || !drivingScheduledDate}
                checked={drivingPassedChecked}
                onChange={(e) => setDrivingPassedChecked(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Passed on this date</span>
            </label>
          </div>

          {!isInstructor && isDrivingUnlocked && !isDrivingLockedForPupil && (
            <button
              type="button"
              disabled={!drivingScheduledDate || !drivingTestTime || submittingTests}
              onClick={handlePupilSaveDrivingTest}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40"
            >
              {submittingTests
                ? 'Checking Instructor Diary...'
                : drivingPassedChecked
                ? 'Save & Lock Practical Test Pass'
                : 'Submit Driving Test & Check Instructor Availability'}
            </button>
          )}
        </div>

        {isInstructor && (
          <button
            type="button"
            onClick={() =>
              onUpdatePupilTestDates(targetPupil.id, {
                theoryTestPassedDate: theoryPassedDate,
                theoryTestPassed: theoryPassedChecked,
                drivingTestScheduledDate: drivingScheduledDate,
                drivingTestTime,
                drivingTestCentre,
                drivingTestPassed: drivingPassedChecked,
              })
            }
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            Save Test Details
          </button>
        )}
      </div>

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

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h4 className="text-sm font-bold text-slate-900 mb-2">Instructor Feedback &amp; Notes</h4>
        {isInstructor ? (
          <div className="space-y-3">
            <textarea
              rows={3}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Write lesson feedback or next lesson goals..."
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
// 14. MESSAGING CENTER VIEW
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

  useEffect(() => {
    if (activeContact && onMarkThreadRead) {
      onMarkThreadRead(activeContact.id);
    }
  }, [activeContact?.id, messages.length]);

  const threadMessages = useMemo(() => {
    if (!activeContact) return [];
    return messages.filter(
      (m) =>
        (m.senderId === currentUser.id && m.recipientId === activeContact.id) ||
        (m.senderId === activeContact.id && m.recipientId === currentUser.id) ||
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
              (m) =>
                m.recipientId === currentUser.id &&
                m.read === false &&
                (m.senderId === c.id || (m.senderId === 'system' && !isInstructor))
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
            {activeContact ? activeContact.name : 'Select a Conversation'}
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
// 15. SETTINGS TAB (PUPIL LICENCE + ADDRESSES + INSTRUCTOR PRICING & TERMS)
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
  onAddUnavailabilityRange,
  onDeleteUnavailability,
  onSaveSettings,
  onImportRotaEvents,
  onSendMessage,
}) {
  const isInstructor = currentUser.role === 'instructor';

  const [homeAddress, setHomeAddress] = useState(currentUser.homeAddress || '');
  const [postcodeArea, setPostcodeArea] = useState(currentUser.postcodeArea || 'PO19');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [newLocLabel, setNewLocLabel] = useState('');
  const [newLocAddress, setNewLocAddress] = useState('');
  const [newLocArea, setNewLocArea] = useState(currentUser.postcodeArea || 'PO19');

  const [pupilLicenceNumber, setPupilLicenceNumber] = useState(currentUser.licenceNumber || '');
  const [pupilLicenceExpiry, setPupilLicenceExpiry] = useState(
    currentUser.licenceExpiryDate || ''
  );
  const [pupilCheckCode, setPupilCheckCode] = useState(currentUser.licenceCheckCode || '');
  const [pupilNeedsGlasses, setPupilNeedsGlasses] = useState(
    Boolean(currentUser.licenceNeedsGlasses)
  );
  const [sendingCodeMsg, setSendingCodeMsg] = useState(false);
  const [codeSentSuccess, setCodeSentSuccess] = useState('');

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

  useEffect(() => {
    setLocalSettings(settings);
    if (settings.rotaFeedUrl && !rotaUrl) setRotaUrl(settings.rotaFeedUrl);
    if (settings.termsAndConditions) setTermsDraft(settings.termsAndConditions);
  }, [settings]);

  const instructorAccount = useMemo(
    () => accounts.find((a) => a.role === 'instructor') || null,
    [accounts]
  );

  const handleSavePupilLicence = async (e) => {
    e.preventDefault();
    await onUpdateAccount(currentUser.id, {
      licenceNumber: pupilLicenceNumber.trim().toUpperCase(),
      licenceExpiryDate: pupilLicenceExpiry,
      licenceCheckCode: pupilCheckCode.trim(),
      licenceNeedsGlasses: pupilNeedsGlasses,
    });
  };

  const handleSendDvlaCodeToInstructor = async () => {
    if (!pupilCheckCode.trim()) return;
    setSendingCodeMsg(true);
    setCodeSentSuccess('');
    try {
      await onUpdateAccount(currentUser.id, {
        licenceNumber: pupilLicenceNumber.trim().toUpperCase(),
        licenceExpiryDate: pupilLicenceExpiry,
        licenceCheckCode: pupilCheckCode.trim(),
        licenceNeedsGlasses: pupilNeedsGlasses,
      });

      if (instructorAccount && onSendMessage) {
        const msgLines = [
          `DVLA Driving Licence Check Code from ${currentUser.name}:`,
          `• Check Code: ${pupilCheckCode.trim()}`,
          pupilLicenceNumber.trim()
            ? `• Driver Number: ${pupilLicenceNumber.trim().toUpperCase()}`
            : null,
          pupilLicenceExpiry ? `• Photocard Expiry: ${formatDisplayDate(pupilLicenceExpiry)}` : null,
          `• Glasses / Corrective Lenses Required: ${pupilNeedsGlasses ? 'Yes' : 'No'}`,
        ]
          .filter(Boolean)
          .join('\n');

        await onSendMessage(instructorAccount.id, msgLines);
        setCodeSentSuccess(
          `Sent your DVLA check code to ${instructorAccount.name} via in-app Messages!`
        );
      } else {
        setCodeSentSuccess(
          'Saved your DVLA check code! It will appear on your instructor profile.'
        );
      }
    } finally {
      setSendingCodeMsg(false);
    }
  };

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

  const handleSyncRotaUrl = async () => {
    if (!rotaUrl.trim()) return;
    setSyncingRota(true);
    setRotaError('');
    const normalizedUrl = rotaUrl.trim().replace(/^webcal:\/\//i, 'https://');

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

  return (
    <div className="space-y-6">
      {!isInstructor && (
        <>
          {/* 1. Pupil Driving Licence Details & DVLA Check Code */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  My UK Driving Licence &amp; DVLA Check Code
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter your provisional or full driving licence details below. Your instructor will
                  also physically check your photocard at the start of your first lesson.
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  currentUser.licenceVerified
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {currentUser.licenceVerified
                  ? '✓ Verified by Instructor'
                  : 'To be checked at 1st lesson'}
              </span>
            </div>

            <form onSubmit={handleSavePupilLicence} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    16-Character Driver Number
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={pupilLicenceNumber}
                    onChange={(e) => setPupilLicenceNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. TAYLO905126A99IJ"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Photocard Expiry Date (Section 4b)
                  </label>
                  <CalendarDateInput
                    value={pupilLicenceExpiry}
                    placeholder="Select photocard expiry date..."
                    allowClear
                    onChange={(val) => setPupilLicenceExpiry(val)}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pupilNeedsGlasses}
                  onChange={(e) => setPupilNeedsGlasses(e.target.checked)}
                />
                I need to wear glasses or corrective contact lenses to drive (Code 01)
              </label>

              {/* DVLA Check Code Sub-Panel */}
              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
                      DVLA Licence Check Code (Valid for 21 Days)
                    </p>
                    <p className="text-xs text-sky-800 mt-0.5">
                      Generate a free check code at{' '}
                      <a
                        href="https://www.gov.uk/view-driving-licence"
                        target="_blank"
                        rel="noreferrer"
                        className="underline font-bold"
                      >
                        gov.uk/view-driving-licence
                      </a>{' '}
                      and send it directly to your instructor via in-app messaging.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    maxLength={12}
                    value={pupilCheckCode}
                    onChange={(e) => setPupilCheckCode(e.target.value)}
                    placeholder="Enter 8-character DVLA check code"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-sky-300 bg-white text-slate-900 text-sm font-mono"
                  />
                  <button
                    type="button"
                    disabled={!pupilCheckCode.trim() || sendingCodeMsg}
                    onClick={handleSendDvlaCodeToInstructor}
                    className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold whitespace-nowrap disabled:opacity-40"
                  >
                    {sendingCodeMsg ? 'Sending...' : 'Save & Send Check Code to Instructor →'}
                  </button>
                </div>

                {codeSentSuccess && (
                  <p className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                    ✓ {codeSentSuccess}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Save Driving Licence Details
              </button>
            </form>
          </div>

          {/* 2. Pupil Home Address & Contact Details */}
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

          {/* 3. Saved Alternative Pick-Up & Drop-Off Locations */}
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
        </>
      )}

      {/* INSTRUCTOR SETTINGS */}
      {isInstructor && (
        <>
          {/* 1. Price Per Lesson (Default School Rates) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Price Per Lesson (Default Rates)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Set your standard lesson pricing below. Pupils will automatically see their
                completed and upcoming lesson costs calculated using these rates (unless you set a
                custom rate on an individual pupil&apos;s profile).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1 Hour Lesson (£)
                </label>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={localSettings.price1hr ?? 38}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, price1hr: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  1.5 Hours Lesson (£)
                </label>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={localSettings.price1_5hr ?? 57}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, price1_5hr: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  2 Hours Lesson (£)
                </label>
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={localSettings.price2hr ?? 76}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, price2hr: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  10-Lesson Block Booking (£)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={localSettings.priceBlock10 ?? 350}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, priceBlock10: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-bold"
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
                Imports all shifts from your Connecteam or Google `.ics` feed (even if marked
                &ldquo;Free&rdquo;) and automatically blocks <strong>1 hour before</strong> and{' '}
                <strong>1 hour after</strong> every shift.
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

          {/* 4. Working Hours & Automatic 24-Hour EmailJS Reminders */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-slate-900">
              Driving Lesson Hours &amp; Automatic 24-Hour Pupil Reminders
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

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={Boolean(localSettings.autoReminderEnabled)}
                  onChange={(e) =>
                    setLocalSettings({ ...localSettings, autoReminderEnabled: e.target.checked })
                  }
                />
                Enable Automatic 24-Hour In-App &amp; Email Reminders
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            </div>

            <button
              type="button"
              onClick={() => onSaveSettings(localSettings)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Save Working Hours &amp; Reminder Settings
            </button>
          </div>

          {/* 5. Editable Pupil Terms & Conditions */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Pupil Terms &amp; Conditions</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shown to every new pupil right after sign-up. You can edit or update these terms
                  whenever needed.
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
              rows={10}
              value={termsDraft}
              onChange={(e) => setTermsDraft(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs sm:text-sm leading-relaxed"
            />

            <button
              type="button"
              onClick={() =>
                onSaveSettings({ ...localSettings, termsAndConditions: termsDraft })
              }
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              Save Terms &amp; Conditions
            </button>
          </div>

          {/* 6. Registered Accounts Management */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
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
                      onClick={() => onDeleteAccount(acc.id)}
                      className="text-red-600 font-bold hover:underline"
                    >
                      Delete Account
                    </button>
                  </div>
                ))
            )}
          </div>
        </>
      )}
    </div>
  );
}