/**
 * ===================================================================
 * בדיקת רישיון + הרשמה עצמאית + תזכורות - Vaad Receipt App (קבקליק)
 * ===================================================================
 * קובץ זה רץ תחת החשבון שלך (רועי), לא תחת חשבון הלקוח.
 * הוא קורא גיליון פרטי שרק אתה שולט בו, וקובע אם המייל שמנסה
 * להתחבר לאפליקציה רשום כלקוח פעיל.
 *
 * מה חדש בגרסה הזו:
 *  1. הרשמה עצמאית (doPost action:'register') - לקוח חדש נרשם לבד
 *     מתוך האפליקציה, ונוסף לגיליון עם סטטוס "ניסיון" **ובלי תוקף**
 *     (גישה חינמית ללא הגבלת זמן, עד שתוחלט מדיניות תשלום).
 *  2. תזכורת אוטומטית שבוע לפני סיום תוקף (checkExpiringTrials) - רלוונטית
 *     רק ללקוחות עם תוקף מוגדר בפועל (למשל אם הוזן ידנית בגיליון);
 *     לקוחות בלי תוקף פשוט מדולגים.
 *  3. התראה אליך על כל הרשמה חדשה (מייל + וואטסאפ).
 *
 * הגדרה (חד-פעמי):
 * 1-7. כמו קודם (גיליון רישיונות + Deploy כ-Web app) - לא השתנה.
 * 8. ודא ש-NOTIFY_EMAIL למטה הוא roi.shlomo@gmail.com (כבר מוגדר).
 * 9. להתראות וואטסאפ (אופציונלי אך מומלץ):
 *      א. שלח הודעת וואטסאפ למספר +34 621 07 24 96 עם הטקסט:
 *         "I allow callmebot to send me messages"
 *         (זה בוט רשמי וחינמי של CallMeBot, לא שירות חיצוני חשוד)
 *      ב. תקבל בחזרה הודעה עם ה-apikey שלך.
 *      ג. הדבק את המספר שלך (בפורמט בינלאומי, בלי + ובלי אפסים
 *         מובילים, לדוגמה 972501234567) ואת ה-apikey למטה.
 *      ד. אם לא תגדיר את זה - הקוד ידלג על שליחת הוואטסאפ בשקט
 *         וישלח רק מייל, לא ישבור שום דבר.
 * 10. כדי שהתזכורת השבועית תרוץ אוטומטית בכל יום:
 *      בעורך ה-Apps Script → שעון (Triggers, בסרגל הצד השמאלי) →
 *      Add Trigger → Function: checkExpiringTrials →
 *      Event source: Time-driven → Day timer → בחר שעה נוחה → Save.
 *
 * שליחת קבלות במייל: ללא שינוי - כמו קודם.
 * ===================================================================
 */
const LICENSE_SHEET_ID = '1SQvrsMJuH6W0qBevITcZ7Un3nyade3QzqlXIK3LrfzQ';
const SHEET_TAB_NAME    = 'רישיונות';
// מדריך ההתחלה המהירה שמצורף למייל ההרשמה.
const WELCOME_PDF_FILE_ID = '1gBP92HK_yOn6vl68eDCKqkHTvIsCDhmG';
const WELCOME_PDF_NAME    = 'מדריך התחלה מהירה - קבקליק.pdf';
const WELCOME_SENDER_NAME = 'קבקליק';
// כמה ימי ניסיון מקבל לקוח שנרשם לבד דרך האפליקציה
// כרגע לא בשימוש בפועל — לקוחות חדשים נרשמים בלי תוקף (גישה חינמית ללא
// הגבלת זמן), עד שתוחלט מדיניות תשלום. המשתנה נשאר כאן כדי שיהיה קל
// להחזיר בעתיד תקופת ניסיון מוגבלת (ע"י עדכון handleRegister בהתאם).
const TRIAL_DAYS = 90;
// לאן מגיעות ההתראות אליך (הרשמה חדשה / ניסיון שעומד להסתיים)
const NOTIFY_EMAIL = 'roi.shlomo@gmail.com';
// הגדרות וואטסאפ (CallMeBot) - למלא לפי ההוראות בסעיף 9 למעלה.
// אם משאירים ריק, שליחת הוואטסאפ פשוט תידלג בשקט.
const CALLMEBOT_PHONE  = ''; // לדוגמה: '972501234567'
const CALLMEBOT_APIKEY = ''; // ה-apikey שקיבלת מ-CallMeBot
function parseExpiryDate(raw){
  if (!raw) return null;
  if (raw instanceof Date) return isNaN(raw) ? null : raw;
  const s = ('' + raw).trim();
  // Handles DD/MM/YYYY (or D/M/YYYY) explicitly, since JS's generic Date
  // parser assumes the US MM/DD/YYYY format and silently mis-reads this.
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const day = parseInt(m[1], 10), month = parseInt(m[2], 10) - 1, year = parseInt(m[3], 10);
    const d = new Date(year, month, day);
    return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day
      ? d : null;
  }
  const fallback = new Date(s);
  return isNaN(fallback) ? null : fallback;
}
/**
 * Sends a notification to Roi via email (always) and WhatsApp via CallMeBot
 * (only if CALLMEBOT_PHONE/CALLMEBOT_APIKEY are filled in). Failures in
 * either channel are swallowed so one broken channel never blocks the app.
 */
function notifyRoi(subject, message) {
  try {
    GmailApp.sendEmail(NOTIFY_EMAIL, subject, message, {
  htmlBody:
    '<div dir="rtl" style="direction:rtl;text-align:right;' +
    'font-family:Arial,sans-serif;line-height:1.7;">' +
    escapeHtml(message).replace(/\n/g, '<br>') +
    '</div>'
});
  } catch (err) {
    // Non-fatal — the calling flow (registration/reminder) should still succeed.
  }
  if (CALLMEBOT_PHONE && CALLMEBOT_APIKEY) {
    try {
      const url = 'https://api.callmebot.com/whatsapp.php'
        + '?phone=' + encodeURIComponent(CALLMEBOT_PHONE)
        + '&text=' + encodeURIComponent(subject + '\n' + message)
        + '&apikey=' + encodeURIComponent(CALLMEBOT_APIKEY);
      UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    } catch (err) {
      // Non-fatal — CallMeBot occasionally rate-limits; email still went out above.
    }
  }
}
function getGoogleEmailFromToken(accessToken) {
  if (!accessToken) return '';
  try {
    const response = UrlFetchApp.fetch('https://www\.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: 'Bearer ' + accessToken },
      muteHttpExceptions: true
    });
    if (response.getResponseCode() !== 200) return '';
    const profile = JSON.parse(response.getContentText());
    return ((profile.email || '') + '').trim().toLowerCase();
  } catch (err) {
    return '';
  }
}
function getLicenseResult(email) {
  if (!email) return { allowed: false, message: 'חסר מייל.' };
  const sheet = SpreadsheetApp.openById(LICENSE_SHEET_ID).getSheetByName(SHEET_TAB_NAME);
  const data = sheet.getDataRange().getValues();
  const header = data[0].map(h => (h || '').toString().trim());
  const emailIdx = header.indexOf('Email');
  const buildingIdx = header.indexOf('שם בניין או עסק');
  const expiryIdx = header.indexOf('תאריך תפוגה');
  const statusIdx = header.indexOf('סטטוס');
  if (emailIdx === -1 || buildingIdx === -1 || expiryIdx === -1 || statusIdx === -1) {
    return { allowed: false, message: 'מבנה גיליון הרישיונות אינו תקין.' };
  }
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const rowEmail = ((row[emailIdx] || '') + '').trim().toLowerCase();
    if (rowEmail !== email) continue;
    const status = ((row[statusIdx] || '') + '').trim();
    const expiryDate = parseExpiryDate(row[expiryIdx]);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isExpired = expiryDate && expiryDate < today;
    const isActive = (status === 'פעיל' || status === 'ניסיון') && !isExpired;
    return {
      allowed: isActive,
      buildingName: row[buildingIdx] || '',
      expiry: expiryDate ? expiryDate.toISOString() : null,
      senderEmail: Session.getActiveUser().getEmail(),
      message: isActive ? '' : (isExpired ? 'תקופת הניסיון/המנוי הסתיימה.' : 'המנוי אינו פעיל כרגע.')
    };
  }
  return { allowed: false, notFound: true, message: 'חשבון זה אינו רשום כלקוח פעיל.' };
}
function doGet() {
  return jsonResponse({ ok: true, service: 'KabClick License Service' });
}
/**
 * Handles POST requests:
 *  - action:'sendReceipt' → emails a generated receipt PDF to a resident.
 *  - action:'register'    → self-service trial signup for a new customer.
 */
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); }
  catch (err) { return jsonResponse({ ok: false, message: 'בקשה לא תקינה (JSON שגוי).' }); }
  const googleEmail = getGoogleEmailFromToken(body.accessToken);
  if (!googleEmail) {
    return jsonResponse({ ok: false, message: 'גישה לא מורשית.' });
  }
  if (body.action === 'deleteAccount') {
    const requestedEmail = String(body.email || '').trim().toLowerCase();
    if (requestedEmail !== googleEmail || body.confirm !== true) {
      return jsonResponse({ ok:false, message:'חשבון Google אינו תואם לבקשת המחיקה.' });
    }
    return handleDeleteAccount(googleEmail);
  }
  if (body.action === 'checkLicense') {
    const requestedEmail = ((body.email || '') + '').trim().toLowerCase();
    if (requestedEmail !== googleEmail) {
      return jsonResponse({ allowed: false, message: 'חשבון Google אינו תואם לבקשה.' });
    }
    try {
      return jsonResponse(getLicenseResult(googleEmail));
    } catch (err) {
      return jsonResponse({ allowed: false, message: 'שגיאת שרת בבדיקת הרישיון.' });
    }
  }
  if (body.action === 'sendReceipt') {
    if (!getLicenseResult(googleEmail).allowed) return jsonResponse({ ok: false, message: 'הרישיון אינו פעיל.' });
    return handleSendReceipt(body);
  }
  if (body.action === 'register') {
    const requestedEmail = ((body.email || '') + '').trim().toLowerCase();
    if (requestedEmail !== googleEmail) return jsonResponse({ ok: false, message: 'חשבון Google אינו תואם לבקשה.' });
    return handleRegister(body);
  }
  if (body.action === 'sendReminder') {
    if (!getLicenseResult(googleEmail).allowed) return jsonResponse({ ok: false, message: 'הרישיון אינו פעיל.' });
    return handleSendReminder(body);
  }
  return jsonResponse({ ok: false, message: 'פעולה לא מוכרת.' });
}
/**
 * Registers a brand-new customer with a free trial. Called from the app's
 * own sign-up screen — no manual row-adding needed on your side anymore.
 * Expects: { key, action:'register', email, buildingName }
 */
function handleRegister(body) {
  const email        = ((body.email || '') + '').trim().toLowerCase();
  const buildingName = ((body.buildingName || '') + '').trim();
  if (!email)        return jsonResponse({ ok: false, message: 'חסר מייל.' });
  if (!buildingName) return jsonResponse({ ok: false, message: 'חסר שם בניין.' });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return jsonResponse({ ok: false, message: 'המערכת עסוקה כרגע. נסה שוב בעוד רגע.' });
  }
  try {
    const sheet = SpreadsheetApp.openById(LICENSE_SHEET_ID).getSheetByName(SHEET_TAB_NAME);
    ensureRegistrationTrackingColumns(sheet);
    const data  = sheet.getDataRange().getValues();
    const header = data[0].map(h => (h || '').toString().trim());
    const emailIdx = header.indexOf('Email');
    const buildingIdx = header.indexOf('שם בניין או עסק');
    const expiryIdx = header.indexOf('תאריך תפוגה');
    const statusIdx = header.indexOf('סטטוס');
    const guideSentIdx = header.indexOf('מדריך נשלח');
    const guideSentAtIdx = header.indexOf('תאריך שליחה');
    const guideStatusIdx = header.indexOf('סטטוס שליחה');
    if (emailIdx === -1 || buildingIdx === -1 || expiryIdx === -1 || statusIdx === -1) {
      return jsonResponse({ ok: false, message: 'מבנה גיליון הרישיונות אינו תקין.' });
    }
    // Don't create a duplicate row if this email already exists (trial, active, or expired).
    for (let i = 1; i < data.length; i++) {
      const rowEmail = ((data[i][emailIdx] || '') + '').trim().toLowerCase();
      if (rowEmail === email) {
        return jsonResponse({ ok: false, message: 'חשבון זה כבר רשום במערכת.' });
      }
    }
    // No expiry is set on purpose right now — new customers get free access
    // with no time limit until a decision is made to switch to paid billing.
    // A blank expiry cell already means "never expires" (see doGet above,
    // which only treats an account as expired when the cell has a date).
    const newRow = new Array(header.length).fill('');
    newRow[emailIdx] = email;
    newRow[buildingIdx] = buildingName;
    newRow[expiryIdx] = '';
    newRow[statusIdx] = 'ניסיון';
    newRow[guideSentIdx] = 'לא';
    newRow[guideStatusIdx] = 'ממתין לשליחה';
    sheet.appendRow(newRow);
    SpreadsheetApp.flush();
    const newRowNumber = sheet.getLastRow();
    // Keep the lock until the tracking row is updated: deletion can shift row numbers.
    // ההרשמה נשארת תקינה גם אם שליחת המייל נכשלת.
    try {
      sendWelcomeEmail(email, buildingName);
      sheet.getRange(newRowNumber, guideSentIdx + 1).setValue('כן');
      sheet.getRange(newRowNumber, guideSentAtIdx + 1).setValue(new Date());
      sheet.getRange(newRowNumber, guideStatusIdx + 1).setValue('נשלח בהצלחה');
    } catch (mailErr) {
      sheet.getRange(newRowNumber, guideSentIdx + 1).setValue('לא');
      sheet.getRange(newRowNumber, guideStatusIdx + 1)
        .setValue('נכשל: ' + mailErr.message);
    }
    notifyRoi(
      'נרשם לקוח חדש - קבקליק ' + String.fromCodePoint(0x1F389),
      'לקוח חדש נרשם (ללא הגבלת זמן כרגע):\n' +
      'מייל: ' + email + '\n' +
      'בניין: ' + buildingName
    );
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, message: 'שגיאת שרת בהרשמה: ' + err.message });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
/**
 * Run automatically once a day (via a time-driven trigger — see setup step 10
 * above). Finds every customer whose trial/subscription ends in exactly 7
 * days and sends: (a) a reminder email to the customer, (b) a heads-up to
 * you (email + WhatsApp) so you know who to reach out to personally.
 */
function checkExpiringTrials() {
  const sheet = SpreadsheetApp.openById(LICENSE_SHEET_ID).getSheetByName(SHEET_TAB_NAME);
  const data  = sheet.getDataRange().getValues();
  const header = data[0].map(h => (h || '').toString().trim());
  const emailIdx    = header.indexOf('Email');
  const buildingIdx = header.indexOf('שם בניין או עסק');
  const expiryIdx   = header.indexOf('תאריך תפוגה');
  const statusIdx   = header.indexOf('סטטוס');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 1; i < data.length; i++) {
    const row    = data[i];
    const status = ((row[statusIdx] || '') + '').trim();
    if (status !== 'ניסיון' && status !== 'פעיל') continue; // skip rows already marked inactive
    const expiry = parseExpiryDate(row[expiryIdx]);
    if (!expiry) continue;
    expiry.setHours(0, 0, 0, 0);
    const daysLeft = Math.round((expiry - today) / (1000 * 60 * 60 * 24));
    if (daysLeft !== 7) continue;
    const email        = row[emailIdx];
    const buildingName = row[buildingIdx] || '';
    const expiryStr     = Utilities.formatDate(expiry, Session.getScriptTimeZone(), 'dd/MM/yyyy');
    // Remind the customer directly.
    try {
      GmailApp.sendEmail(
        email,
        'תזכורת - התוקף שלך בקבקליק מסתיים בעוד שבוע',
        'שלום,\n\n' +
        'התוקף עבור "' + buildingName + '" יסתיים בעוד שבוע, בתאריך ' + expiryStr + '.\n' +
        'להמשך שימוש באפליקציה, יש ליצור קשר עם ספק האפליקציה.\n\n' +
        'תודה,\nקבקליק'
      );
    } catch (err) {
      // Non-fatal — still notify Roi below even if the customer email failed.
    }
    // Notify Roi so he can follow up personally.
    notifyRoi(
      'תזכורת: לקוח מתקרב לסיום תוקף - קבקליק',
      'ללקוח הבא נותרו 7 ימים עד תום התוקף:\n' +
      'מייל: ' + email + '\n' +
      'בניין: ' + buildingName + '\n' +
      'תאריך סיום: ' + expiryStr
    );
  }
}
function handleSendReceipt(body) {
  const to = ((body.to || '') + '').trim();
  if (!to) return jsonResponse({ ok: false, message: 'חסרה כתובת מייל.' });
  if (!body.pdfBase64) return jsonResponse({ ok: false, message: 'חסר קובץ PDF.' });
  try {
    const pdfBlob = Utilities.newBlob(
      Utilities.base64Decode(body.pdfBase64),
      'application/pdf',
      body.filename || 'קבלה.pdf'
    );
    const buildingName = body.buildingName || 'ועד הבית';
    const residentName = body.residentName || '';
    const total = body.total != null ? body.total : '';
    const subject = `קבלה לדמי ועד - ${buildingName}`;
    const message =
      `שלום ${residentName},\n\n` +
      `מצורפת קבלה על תשלום דמי ועד בית בסך ${total} ₪.\n\n` +
      `תודה רבה,\n${buildingName}`;
    GmailApp.sendEmail(to, subject, message, { attachments: [pdfBlob] });
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, message: 'שגיאה בשליחת המייל: ' + err.message });
  }
}
function handleSendReminder(body) {
  const to = ((body.to || '') + '').trim();
  if (!to) return jsonResponse({ ok: false, message: 'חסרה כתובת מייל.' });
  try {
    const buildingName    = body.buildingName || 'ועד הבית';
    const residentName    = body.residentName || '';
    const lastPaidMonth   = body.lastPaidMonth || null; // e.g. "אוגוסט", or null if never paid
    const subject = `תזכורת תשלום דמי ועד בית - ${buildingName}`;
    const statusLine = lastPaidMonth
      ? `בהתאם לרישומינו, התשלום האחרון שהתקבל ממך עבור דמי ועד הבית הינו עד לחודש ${lastPaidMonth} (כולל).`
      : `בהתאם לרישומינו, טרם התקבל ממך תשלום עבור דמי ועד הבית השנה.`;
    const message =
      `שלום ${residentName},\n\n` +
      `${statusLine}\n\n` +
      `נבקשך להשלים את התשלום עבור החודשים העוקבים בהקדם האפשרי.\n\n` +
      `לבירורים או לתיאום התשלום, ניתן לפנות לוועד הבית.\n\n` +
      `בכבוד רב,\n` +
      `ועד הבית - ${buildingName}`;
    const safeResidentName = escapeHtml(residentName);
    const safeBuildingName = escapeHtml(buildingName);
    const safeStatusLine = escapeHtml(statusLine);
    const htmlBody =
      `<div style="font-family:Arial,Heebo,sans-serif;direction:rtl;text-align:right;max-width:520px;margin:0 auto;">` +
        `<div style="background:#2563EB;color:#fff;padding:18px 24px;border-radius:10px 10px 0 0;">` +
          `<h2 style="margin:0;font-size:18px;">תזכורת תשלום דמי ועד בית</h2>` +
        `</div>` +
        `<div style="border:1px solid #E3E9F0;border-top:none;border-radius:0 0 10px 10px;padding:24px;color:#101828;line-height:1.7;">` +
          `<p>שלום <b>${safeResidentName}</b>,</p>` +
          `<p>${safeStatusLine}</p>` +
          `<p>נבקשך להשלים את התשלום עבור החודשים העוקבים בהקדם האפשרי.</p>` +
          `<p>לבירורים או לתיאום התשלום, ניתן לפנות לוועד הבית.</p>` +
          `<p style="margin-top:24px;color:#667085;">בכבוד רב,<br>ועד הבית - ${safeBuildingName}</p>` +
        `</div>` +
      `</div>`;
    GmailApp.sendEmail(to, subject, message, { htmlBody: htmlBody });
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, message: 'שגיאה בשליחת התזכורת: ' + err.message });
  }
}
function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
/**
 * Run this ONCE manually from the Apps Script editor (not from the app) to
 * trigger Google's permission prompt for Gmail access. It doesn't send any
 * email — it just touches GmailApp so Google asks you to approve the scope.
 */
function authorizeGmailAccess() {
  GmailApp.getInboxUnreadCount();
}
/**
 * בדיקה ידנית חד-פעמית לפני הפריסה.
 * שולח לחשבון קבקליק מייל לדוגמה עם מדריך ה-PDF המצורף.
 */
function testWelcomeEmail() {
  sendWelcomeEmail('welcome.kabclick@gmail.com', 'חשבון בדיקה');
}
/**
 * מוסיף לגיליון עמודות תיעוד לשליחת מדריך, אם הן אינן קיימות עדיין.
 */
function ensureRegistrationTrackingColumns(sheet) {
  const requiredHeaders = ['מדריך נשלח', 'תאריך שליחה', 'סטטוס שליחה'];
  const lastColumn = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0]
    .map(h => (h || '').toString().trim());
  requiredHeaders.forEach(function(headerName) {
    if (headers.indexOf(headerName) === -1) {
      headers.push(headerName);
      sheet.getRange(1, headers.length).setValue(headerName);
    }
  });
}
/**
 * שולח למשתמש החדש מייל ברוכים הבאים ומצרף את מדריך ה-PDF.
 * השולח בפועל הוא החשבון שמפעיל את פריסת ה-Web App.
 */
function sendWelcomeEmail(to, buildingName) {
  const pdfFile = DriveApp.getFileById(WELCOME_PDF_FILE_ID);
  const pdfBlob = pdfFile.getBlob().setName(WELCOME_PDF_NAME);
  const safeName = escapeHtml(buildingName);
  const subject = 'ברוכים הבאים לקבקליק - מתחילים להפיק קבלות בקלות';
  const plainTextBody =
    'שלום,\n\n' +
    'ברוכים הבאים לקבקליק!\n\n' +
    'ההרשמה הושלמה בהצלחה והמערכת מוכנה לשימוש.\n\n' +
    'איך מתחילים?\n' +
    '1. נכנסים לקבקליק באמצעות חשבון Google.\n' +
    '2. משלימים את פרטי הבניין או העסק במסך ההגדרות.\n' +
    '3. מוסיפים דיירים או לקוחות.\n' +
    '4. מפיקים קבלה ושולחים אותה ישירות למקבל.\n' +
    '5. עוקבים אחר הקבלות, ההכנסות וההוצאות במקום אחד.\n\n' +
    'לכניסה לקבקליק:\nhttps://kabclick.app/\n\n' +
    'משתמשים באייפון?\n' +
    'פתחו את קבקליק ב-Safari, לחצו על כפתור השיתוף, בחרו "הוספה למסך הבית" ולחצו "הוספה".\n\n' +
    'למייל זה מצורף גם מדריך התחלה מהירה.\n\n' +
    'בברכה,\nצוות קבקליק\nhttps://kabclick.app/';
  const htmlBody =
    '<div dir="rtl" style="font-family:Arial,Heebo,sans-serif;max-width:620px;margin:0 auto;color:#172033;line-height:1.7;text-align:right;">' +
      '<div style="background:#1469e8;color:#fff;padding:24px 28px;border-radius:14px 14px 0 0;">' +
        '<div style="font-size:27px;font-weight:700;">ברוכים הבאים לקבקליק</div>' +
        '<div style="font-size:16px;margin-top:4px;">מפיקים קבלות בקלות ובמהירות</div>' +
      '</div>' +
      '<div style="border:1px solid #dce6f5;border-top:0;padding:28px;border-radius:0 0 14px 14px;background:#fff;">' +
        '<p style="margin-top:0;">שלום,</p>' +
        '<p>ההרשמה שלך לאפליקציית <strong>קבקליק</strong> הושלמה בהצלחה והמערכת מוכנה לשימוש.</p>' +
        (safeName ? '<p>שם החשבון שנרשם: <strong>' + safeName + '</strong></p>' : '') +
        '<p>קבקליק מאפשרת לנהל קבלות, אנשי קשר, הכנסות והוצאות בצורה פשוטה ונוחה. המידע נשמר בחשבון Google שלך ונשאר בשליטתך.</p>' +
        '<h3 style="margin:24px 0 10px;font-size:18px;">איך מתחילים?</h3>' +
        '<ol style="margin:0;padding-right:22px;">' +
          '<li>נכנסים לקבקליק באמצעות חשבון Google.</li>' +
          '<li>משלימים את פרטי הבניין או העסק במסך ההגדרות.</li>' +
          '<li>מוסיפים דיירים או לקוחות.</li>' +
          '<li>מפיקים קבלה ושולחים אותה ישירות למקבל.</li>' +
          '<li>עוקבים אחר הקבלות, ההכנסות וההוצאות במקום אחד.</li>' +
        '</ol>' +
        '<div style="text-align:center;margin:25px 0;">' +
          '<a href="https://kabclick.app/" style="display:inline-block;background:#1469e8;color:#fff;text-decoration:none;font-weight:700;padding:12px 28px;border-radius:9px;">כניסה לקבקליק</a>' +
        '</div>' +
        '<div style="background:#f4f8ff;border-right:4px solid #1469e8;padding:16px 18px;margin:22px 0;border-radius:8px;">' +
          '<strong>למייל מצורף מדריך התחלה מהירה</strong><br>' +
          'המדריך יסייע לך ביצירת הגיליון והתיקייה, הגדרת פרטי העסק או ועד הבית והפקת הקבלה הראשונה.' +
        '</div>' +
        '<div style="background:#f3f8f5;border:1px solid #cfe8d8;padding:18px;margin:22px 0;border-radius:10px;">' +
          '<div style="font-size:18px;font-weight:700;color:#16794a;margin-bottom:8px;">משתמשים באייפון? 📱</div>' +
          '<p style="margin:0 0 10px;">אין צורך להוריד את קבקליק מה-App Store. אפשר להוסיף אותה למסך הבית ולהשתמש בה כמו באפליקציה רגילה:</p>' +
          '<ol style="margin:0;padding-right:22px;">' +
            '<li>פתחו את <a href="https://kabclick.app/" style="color:#1469e8;font-weight:700;">קבקליק</a> בדפדפן Safari.</li>' +
            '<li>לחצו על כפתור השיתוף - ריבוע עם חץ כלפי מעלה.</li>' +
            '<li>גללו ובחרו <strong>"הוספה למסך הבית"</strong>.</li>' +
            '<li>אם מופיעה האפשרות <strong>"פתיחה כיישום אינטרנט"</strong>, ודאו שהיא מסומנת.</li>' +
            '<li>לחצו <strong>"הוספה"</strong>.</li>' +
          '</ol>' +
          '<p style="margin:10px 0 0;">סמל קבקליק יופיע במסך הבית ומעכשיו ניתן לפתוח את המערכת בלחיצה אחת.</p>' +
        '</div>' +
        '<div style="background:#fff8e8;border-right:4px solid #f0a500;padding:14px 18px;margin:22px 0;border-radius:8px;">' +
          '<strong>טיפ קטן</strong><br>' +
          'מומלץ להשלים את ההדרכה הקצרה שמופיעה בכניסה הראשונה. היא כוללת שישה מסכים קצרים שיסייעו לך להתחיל לעבוד במהירות.' +
        '</div>' +
        '<p style="margin-bottom:0;margin-top:26px;">בברכה,<br><strong>צוות קבקליק</strong></p>' +
        '<p style="margin-top:4px;"><a href="https://kabclick.app/" style="color:#1469e8;">https://kabclick.app/</a></p>' +
      '</div>' +
    '</div>';
  GmailApp.sendEmail(to, subject, plainTextBody, {
    htmlBody: htmlBody,
    attachments: [pdfBlob],
    name: WELCOME_SENDER_NAME,
    replyTo: 'welcome.kabclick@gmail.com'
  });
}
function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Delete all registration rows for the verified token owner, including expired accounts.
 * User-owned Drive documents are deliberately not touched by this owner-run service.
 * Safe to retry after a lost response; absent registrations are already deleted.
 */
function handleDeleteAccount(email) {
  if (!email) return jsonResponse({ok:false, message:'חסר חשבון מאומת.'});
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return jsonResponse({ok:false, message:'המערכת עסוקה. נסה שוב.'});
  try {
    const sheet = SpreadsheetApp.openById(LICENSE_SHEET_ID).getSheetByName(SHEET_TAB_NAME);
    if (!sheet) throw new Error('Missing license sheet');
    const rows = sheet.getDataRange().getValues();
    const emailIdx = rows[0].map(h => String(h || '').trim()).indexOf('Email');
    if (emailIdx < 0) throw new Error('Missing Email column');
    for (let i = rows.length - 1; i >= 1; i--) {
      if (String(rows[i][emailIdx] || '').trim().toLowerCase() === email) sheet.deleteRow(i + 1);
    }
    SpreadsheetApp.flush();
    return jsonResponse({ok:true, deleted:true});
  } catch (err) {
    return jsonResponse({ok:false, message:'מחיקת החשבון לא הושלמה. נסה שוב.'});
  } finally {
    lock.releaseLock();
  }
}
