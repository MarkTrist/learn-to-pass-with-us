// Vercel Serverless Function: serves a live iCalendar (.ics) feed of booked driving lessons
// from Firebase Firestore so Google Calendar (and other calendar apps) can subscribe via URL.

export default async function handler(req, res) {
    // Uses VITE_FIREBASE_PROJECT_ID if configured in Vercel, falling back to your project ID
    const PROJECT_ID =
      process.env.VITE_FIREBASE_PROJECT_ID || 'learn-2-pass-with-us';
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/lessons?pageSize=500`;
  
    // Formats a JavaScript Date into UTC iCalendar timestamp format (YYYYMMDDTHHMMSSZ)
    const formatIcsDate = (dateObj) => {
      return dateObj.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };
  
    // Escapes special iCalendar characters so summaries, locations, and notes parse cleanly
    const escapeIcsText = (str = '') => {
      return String(str)
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\n/g, '\\n');
    };
  
    try {
      const response = await fetch(firestoreUrl);
      if (!response.ok) {
        throw new Error(`Firestore fetch failed with status ${response.status}`);
      }
  
      const data = await response.json();
      const docs = Array.isArray(data.documents) ? data.documents : [];
  
      const nowStamp = formatIcsDate(new Date());
      const events = [];
  
      for (const doc of docs) {
        const id = doc.name.split('/').pop();
        const f = doc.fields || {};
  
        const status = (f.status?.stringValue || 'confirmed').toLowerCase();
        // Omit cancelled or declined lessons so subscribed calendars remove them
        if (status === 'cancelled' || status === 'declined') {
          continue;
        }
  
        const dateStr = f.date?.stringValue; // Expected format: YYYY-MM-DD
        const timeStr =
          f.startTime?.stringValue || f.time?.stringValue || '09:00'; // Expected format: HH:mm
        const durationMins =
          Number(
            f.durationMinutes?.integerValue ??
              f.durationMinutes?.doubleValue ??
              0
          ) ||
          (parseFloat(
            f.duration?.doubleValue ??
              f.duration?.integerValue ??
              f.hours?.doubleValue ??
              1
          ) * 60);
  
        if (!dateStr) continue;
  
        const [year, month, day] = dateStr.split('-').map(Number);
        const [hour, minute] = timeStr.split(':').map(Number);
  
        if (!year || !month || !day) continue;
  
        const startDate = new Date(
          Date.UTC(year, month - 1, day, hour || 9, minute || 0)
        );
        const endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);
  
        const pupilName =
          f.pupilName?.stringValue ||
          f.studentName?.stringValue ||
          'Driving Pupil';
        const location =
          f.pickupAddress?.stringValue ||
          f.pickupLocation?.stringValue ||
          f.location?.stringValue ||
          '';
        const notes =
          f.instructorNote?.stringValue ||
          f.requestNote?.stringValue ||
          f.notes?.stringValue ||
          '';
  
        const durationHoursLabel = (durationMins / 60)
          .toFixed(1)
          .replace(/\.0$/, '');
  
        events.push(
          [
            'BEGIN:VEVENT',
            // Keep a deterministic UID per lesson document ID so reschedules update in place
            `UID:lesson-${id}@learntopasswithus.co.uk`,
            `DTSTAMP:${nowStamp}`,
            `DTSTART:${formatIcsDate(startDate)}`,
            `DTEND:${formatIcsDate(endDate)}`,
            `SUMMARY:${escapeIcsText(
              `Driving Lesson - ${pupilName} (${durationHoursLabel}h)`
            )}`,
            location ? `LOCATION:${escapeIcsText(location)}` : '',
            notes ? `DESCRIPTION:${escapeIcsText(notes)}` : '',
            'STATUS:CONFIRMED',
            'END:VEVENT',
          ]
            .filter(Boolean)
            .join('\r\n')
        );
      }
  
      const icsContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Learn To Pass With Us//Driving School Diary//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:Learn To Pass With Us - Lessons',
        'X-WR-TIMEZONE:Europe/London',
        ...events,
        'END:VCALENDAR',
      ].join('\r\n');
  
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', 'inline; filename="lessons.ics"');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.status(200).send(icsContent);
    } catch (err) {
      console.error('ICS Feed Error:', err);
      return res.status(500).send('Error generating calendar feed');
    }
  }