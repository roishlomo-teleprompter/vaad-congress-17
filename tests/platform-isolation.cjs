const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
// Git may check out text with CRLF on Windows; binary assets remain byte-exact.
const assetBytes = name => /\.(?:xml|java|gradle|json|html|js|css|txt)$/i.test(name)
  ? Buffer.from(read(name), 'utf8')
  : fs.readFileSync(path.join(root, name));
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const baseline = JSON.parse(read('tests/android-baseline.json'));

// Undo only the explicitly reviewed integration points. Everything else must
// match the released Android source, including every original CSS rule.
let html = read('www/index.html');
// Exact reviewed Build 290 reminder edits; preserve the original baseline checks.
for(const edit of JSON.parse(read('tests/renewal-reminder-reviewed.json'))){
  assert.equal(html.split(edit.after).length-1,1,'Reviewed renewal edit missing or duplicated');
  html=html.replace(edit.after,edit.before);
}
// Reverse only the exact reviewed Build 288 payment-date edits before checking
// the original Android baseline; unexpected edits still fail the hash check.
for(const edit of JSON.parse(read('tests/payment-start-reviewed.json'))){
  assert.equal(html.split(edit.after).length-1,1,'Reviewed payment-date edit missing or duplicated');
  html=html.replace(edit.after,edit.before);
}

html=html.replace("const file=new File([lastPdfBlob],lastFileName,{type:'application/pdf'});","const file=new File([lastPdfBlob],asciiSafeFilename(),{type:'application/pdf'});");
// Reviewed account deletion, policy links, finance presentation and approved Build 287 tutorial UI.
html = html.replace("<style id=\"unified-ui-build286\">\n#accountMenuSignOutBtn{border-color:#F4B000;background:linear-gradient(90deg,#fffdf5,#fff8df);}\n#accountMenuSignOutBtn:hover{background:#fff4cb;}\n#accountMenuSignOutBtn .account-card-title{color:#855500;}\n#accountMenuSignOutBtn .logout-card-icon{background:#fff1b5;}\n#accountMenuSignOutBtn .logout-card-icon img{filter:hue-rotate(45deg);}\n#accountMenuDeleteBtn{border:2px solid #F04444;background:linear-gradient(90deg,#fff,#fff3f3);}\n.account-action-card{box-sizing:border-box;}\n#financeFormModalBg #fin-amount:not(.finance-edit-locked-field){font-size:22px;font-weight:600;text-align:center;color:#252b35;background:#fdfcfc;border:1px solid #dfb9bf;box-shadow:none;}\n#financeFormModalBg:has(#financeFormTitle.income) #fin-amount:not(.finance-edit-locked-field){background:#fcfdfc;border-color:#b5d3bf;}\n#financeFormModalBg #fin-amount::placeholder{font-size:16px;font-weight:400;color:#89909a;}\n#financeFormModalBg #fin-amount:focus-visible{outline:2px solid #667eb5;outline-offset:2px;}\n#financeFormModalBg label[for=\"fin-amount\"]{font-weight:600;color:#344054;}\n\n.delete-account-card{border:2px solid #F04444;background:linear-gradient(90deg,#fff,#fff3f3);}\n.android-preview .account-modal{overflow-y:auto;}\n.android-preview .account-modal-hr{min-height:1px;}\n@media(max-height:700px){\n.android-preview .account-modal-icon{width:40px;height:40px;min-height:40px;margin-bottom:4px;}\n.android-preview .account-modal-title{font-size:24px;}\n.android-preview .account-modal-subtitle{margin-bottom:10px;}\n.android-preview .account-action-card{min-height:88px;padding:10px 12px;}\n.android-preview .account-action-card:not(:last-of-type){margin-bottom:10px;}\n.android-preview .account-card-title{font-size:17px;}\n.android-preview .account-card-sub{font-size:12px;line-height:1.35;}\n.android-preview .logout-card-icon{width:48px;height:48px;}\n}\n</style>\n", '');
html = html.replace("    <!-- ACCOUNT_DELETE_CARD -->\n    <button type=\"button\" class=\"account-action-card delete-account-card\" id=\"accountMenuDeleteBtn\">\n      <div class=\"account-card-text\">\n        <div class=\"account-card-title account-card-title-danger\">מחיקת חשבון</div>\n        <div class=\"account-card-sub\">מחיקת ההרשמה לקבקליק והנתונים המקומיים במכשיר זה</div>\n      </div>\n      <div aria-hidden=\"true\">🗑️</div>\n    </button>\n    <!-- /ACCOUNT_DELETE_CARD -->\n\n", '');
html = html.replace("<div style=\"display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:20px;padding:12px 0;font-size:14px;\"><a href=\"https://www.kabclick.app/privacy.html\" target=\"_blank\" rel=\"noopener\">מדיניות פרטיות</a><a href=\"https://www.kabclick.app/terms.html\" target=\"_blank\" rel=\"noopener\">תנאי שימוש</a></div>", "<div style=\"display:flex;justify-content:center;gap:16px;padding:8px;font-size:12px\"><a href=\"https://www.kabclick.app/privacy.html\" target=\"_blank\" rel=\"noopener\">מדיניות פרטיות</a><a href=\"mailto:Rsh.team1@gmail.com?subject=KabClick%20account%20and%20data%20deletion%20request\">בקשת מחיקת חשבון ונתונים</a></div>");
html = html.replace(/\/\/ Account deletion is separate from sign-out[\s\S]*?(?=document.getElementById\('accountMenuSwitchModeBtn'\))/, '');
html = html.replace('<label for="fin-amount">סכום (₪)</label>', '<label>סכום (₪)</label>');

html = html.replace('<script src="google-rest-methods.js"></script>\n<script src="google-bootstrap.js"></script>',
  '<script src="https://accounts.google.com/gsi/client" async defer></script>\n<script src="https://apis.google.com/js/api.js"></script>');
html = html.replace("const APP_BUILD = '287';", "const APP_BUILD = '276';");
html = html.replace("typeof gapi!=='undefined' && (kabclickPlatform === 'ios' || (typeof google!=='undefined' && google.accounts?.oauth2))",
  "typeof gapi!=='undefined' && typeof google!=='undefined' && google.accounts?.oauth2");
html = html.replace("\n    if(kabclickPlatform === 'ios') alert('החיבור ל-Google עדיין לא מוכן. בדוק חיבור לאינטרנט ונסה שוב.');", '');
assert.equal(hash(html), baseline.tutorial287IndexSha256, 'Unreviewed Android layout or business-logic change');
for (const [name, expected] of Object.entries(baseline.nativeFiles)) {
  let bytes=assetBytes(name);
  if(name==='android/app/build.gradle'){
    const actual=bytes.toString();
    assert(actual.includes('?: "11"') && actual.includes('versionName "1.0.9"'));
    bytes=Buffer.from(actual.replace('?: "11"','?: "6"').replace('versionName "1.0.9"','versionName "1.0.6"'));
  }
  assert.equal(hash(bytes),expected,'Android native changed: '+name);
}
// Policy wording was explicitly updated; check the intended current bytes.
const reviewedPolicies = {"privacy.html":"<!DOCTYPE html>\n<html lang=\"he\" dir=\"rtl\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>מדיניות פרטיות - קבקליק</title>\n<link rel=\"icon\" type=\"image/png\" sizes=\"32x32\" href=\"favicon-32.png\">\n<link href=\"https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@700;900&family=Heebo:wght@300;400;500;600;700&display=swap\" rel=\"stylesheet\">\n<style>\n:root{\n  --ink:#101828; --ink-soft:#3a3a3a;\n  --gold:#2563EB; --gold-soft:#EAF1FE;\n  --paper:#FFFFFF; --paper-dark:#F5F8FB;\n  --line:#E3E9F0; --slate:#667085;\n}\n*{box-sizing:border-box;}\nhtml,body{margin:0;background:var(--paper-dark);color:var(--ink);font-family:'Heebo',sans-serif;min-height:100vh;}\n.wrap{max-width:760px;margin:0 auto;padding:40px 20px 80px;}\n.card{background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 32px -12px rgba(0,0,0,.2);padding:36px 32px;}\nh1{font-family:'Frank Ruhl Libre',serif;font-weight:900;font-size:26px;margin:0 0 4px;color:var(--ink);}\n.updated{font-size:12.5px;color:var(--slate);margin:0 0 28px;}\nh2{font-family:'Frank Ruhl Libre',serif;font-size:17px;font-weight:700;margin:28px 0 8px;color:var(--ink);border-bottom:2px solid var(--paper-dark);padding-bottom:6px;}\np,li{font-size:14px;line-height:1.8;color:var(--ink-soft);}\nul{margin:8px 0;padding-inline-start:22px;}\nli{margin-bottom:6px;}\na{color:var(--gold);font-weight:600;text-decoration:none;}\na:hover{text-decoration:underline;}\n.back{display:inline-block;margin-bottom:20px;font-size:13px;color:var(--slate);text-decoration:none;}\n.contact-box{background:var(--paper-dark);border-radius:10px;padding:14px 16px;margin-top:8px;font-size:14px;}\n</style>\n</head>\n<body>\n<div class=\"wrap\">\n  <a class=\"back\" href=\"./\">← חזרה לאפליקציה</a>\n  <div class=\"card\">\n    <h1>מדיניות פרטיות - קבקליק</h1>\n    <p class=\"updated\">עדכון אחרון: 28 בנובמבר 2026</p>\n\n    <p>קבקליק (\"האפליקציה\") היא כלי להפקת קבלות דמי ועד בית, המחובר ישירות לחשבון ה-Google של המשתמש. מדיניות זו מסבירה אילו נתונים האפליקציה ניגשת אליהם, כיצד הם נשמרים, ומי יכול לראות אותם.</p>\n\n    <h2>1. עקרון מפתח: אין שרת מרכזי לנתונים העסקיים שלכם</h2>\n    <p>קבקליק היא אפליקציה לכל דבר - ניתנת להתקנה על מסך הבית של הטלפון או המחשב ופועלת כמו כל אפליקציה אחרת. ההבדל הטכני הוא שהיא אינה נשענת על שרת מרכזי או מסד נתונים לניהול הנתונים העסקיים שלכם: הנתונים העסקיים, ובהם רשימות דיירים, קבלות וקבצי PDF, נשמרים ב-Google Sheets וב-Google Drive <strong>של המשתמש עצמו</strong>. נתונים והגדרות מסוימים נשמרים גם במכשיר לצורך תפעול האפליקציה וגישה לנתונים שנשמרו במטמון. יש חריג מצומצם אחד לעיקרון הזה - שרת קטן לבדיקת רישיון ושליחת מיילים - המתואר בפירוט בסעיף 4 למטה.</p>\n\n    <h2>2. אילו הרשאות Google האפליקציה מבקשת, ולמה</h2>\n    <p>קבקליק מבקשת את שתי ההרשאות הבאות בלבד - שתיהן מהסוג המצומצם ביותר האפשרי עבור התפקוד הנדרש:</p>\n    <ul>\n      <li><strong>Google Drive - קבצים שנוצרו על ידי האפליקציה בלבד (drive.file)</strong> - האפליקציה יוצרת עבור המשתמש, בלחיצת כפתור אחת, גיליון Google Sheets ייעודי ותיקיית Drive ייעודית. הרשאה זו מאפשרת לאפליקציה לקרוא ולכתוב <strong>רק</strong> לקבצים שהיא עצמה יצרה (רשימת הדיירים/לקוחות, לשונית הקבלות, וקובצי ה-PDF שנוצרים) - היא <strong>אינה</strong> מאפשרת גישה לשום קובץ אחר ב-Drive של המשתמש, כולל גיליונות או תיקיות שהמשתמש יצר בעצמו באופן עצמאי. אין אפשרות בקבקליק לחבר גיליון קיים באמצעות הדבקת קישור.</li>\n      <li><strong>כתובת המייל של המשתמש (userinfo.email)</strong> - משמשת אך ורק לזיהוי החשבון לצורך בקרת גישה (בדיקה אם מדובר בלקוח רשום ופעיל).</li>\n    </ul>\n\n    <h2>3. הגנה על המידע</h2>\n    <ul>\n      <li><strong>הצפנה בתעבורה</strong> - כל התקשורת בין הדפדפן שלכם לבין שרתי Google (Sheets API, Drive API) מתבצעת דרך HTTPS מוצפן בלבד.</li>\n      <li><strong>ללא אחסון מרכזי</strong> - כאמור בסעיף 1, אין לקבקליק שרת או מסד נתונים משלה; אין \"עותק\" של הנתונים שלכם שיושב אצל מפתח האפליקציה ועלול לדלוף משם.</li>\n      <li><strong>טוקן גישה מוגבל בזמן</strong> - אסימון ההרשאה (access token) שמאפשר לאפליקציה לפעול מול חשבון ה-Google שלכם מאוחסן מקומית בדפדפן שלכם בלבד (לא בשרת), ופג תוקף באופן אוטומטי לאחר פרק זמן קצר; חידושו דורש אישור Google מחדש.</li>\n      <li><strong>הרשאה מצומצמת לפי עיצוב (least privilege)</strong> - כפי שפורט למעלה, ההרשאות המבוקשות מוגבלות לקבצים שהאפליקציה יצרה בעצמה, ואינן מקנות גישה רחבה יותר ל-Drive או ל-Sheets של המשתמש.</li>\n    </ul>\n\n    <h2>4. שרת בדיקת רישיון ושליחת מיילים</h2>\n    <p>מעבר לחיבור הישיר בין הדפדפן שלכם לבין Google Sheets/Drive (המתואר למעלה), יש לקבקליק שרת קטן ונפרד (Google Apps Script, בבעלות מפתח האפליקציה) המשמש לשני צרכים בלבד:</p>\n    <ul>\n      <li><strong>בדיקת רישיון פעיל</strong> - בכל התחברות, כתובת המייל שלכם נשלחת לשרת זה כדי לוודא שאתם לקוח רשום ופעיל. השרת שומר רשימת לקוחות (מייל, שם בניין/עסק, תאריך תפוגה, סטטוס) - פרטי רישום אלה נשמרים לצורך תפעול השירות. לגבי מידע הנכלל בשליחת הודעות, ראו להלן.</li>\n      <li><strong>שליחת מיילים (קבלות ותזכורות)</strong> - אם תבחרו לשלוח קבלה או תזכורת תשלום במייל, פרטי הקבלה (שם, סכום, כתובת מייל של הנמען, קובץ ה-PDF) עוברים דרך שרת זה לצורך השליחה בלבד - ייתכן שתוכן ההודעות והקבצים המצורפים יישמר במסגרת שירות הדואר המשמש לשליחה, לרבות בתיקיית הדואר שנשלח. אין להסיק מכך שהמידע אינו מעובד או נשמר מחוץ לחשבון המשתמש.</li>\n    </ul>\n    <p>תעבורה זו מוצפנת (HTTPS), והשרת רץ תחת דומיין Google (script.google.com).</p>\n\n    <h2>5. מי רואה את הנתונים שלך</h2>\n    <p>הנתונים שאתה מזין (שמות דיירים, טלפונים, סכומים, קבלות) נשמרים ב-Google Sheets וב-Drive שלך, ועשויים להישמר גם במטמון מקומי במכשיר. מפתח האפליקציה <strong>אינו</strong> מקבל, שומר, או ניגש לנתונים האלה במהלך השימוש הרגיל באפליקציה - למעט העיבוד והאחסון המתוארים בסעיף 4 לעיל לצורך הרשמה, בקרת גישה ושליחת הודעות.</p>\n\n    <h2>אחריות המשתמש וניהול המידע</h2>\n    <p>הנתונים העסקיים והקבלות נשמרים בחשבון Google של המשתמש, והגדרות ונתונים מסוימים נשמרים גם במכשירו. המשתמש אחראי לתוכן שהוא מזין, להרשאות השיתוף, לאבטחת חשבונו ולגיבוי מסמכיו. מידע מסוים מעובד לצורך הרשמה, בקרת גישה ושליחת הודעות, כמפורט במדיניות זו. אין באמור לגרוע מאחריות מפעיל האפליקציה לפי דין.</p>\n\n    <h2>6. אחסון מקומי בדפדפן</h2>\n    <p>האפליקציה שומרת בדפדפן שלך (ב-localStorage, מקומי למכשיר) הגדרות כמו שם הבניין, קישורי הגיליון והתיקייה, וטוקן גישה זמני ל-Google (על מנת לא לדרוש התחברות מחדש בכל טעינה). מידע זה לא נשלח לשום שרת חיצוני.</p>\n\n    <h2>7. שיתוף עם צדדים שלישיים</h2>\n    <p>האפליקציה אינה מוכרת, משתפת, או מעבירה את נתוני המשתמשים לצדדים שלישיים למטרות פרסום, שיווק, או כל מטרה אחרת שאינה הפעלת האפליקציה עצמה.</p>\n\n    <h2>8. מחיקת נתונים וביטול גישה</h2>\n    <p>יש לכם כמה דרכים לשלוט במידע שלכם, בלי צורך לבטל את כל הגישה:</p>\n    <ul>\n      <li><strong>מחיקת פריט ספציפי</strong> - ניתן למחוק דייר/לקוח, קבלה, או תנועת הוצאה/הכנסה בודדת ישירות מתוך האפליקציה (או ישירות בגיליון Google Sheets) בכל עת - זה לא דורש מחיקת החשבון או ביטול ההרשאה כולה.</li>\n      <li><strong>מחיקת כל הנתונים העסקיים</strong> - מכיוון שהם מאוחסנים אך ורק ב-Google Sheets וב-Drive שלכם, מחיקתם נעשית ישירות משם (מחיקת הגיליון/התיקייה, או ריקון סל המיחזור ב-Drive).</li>\n      <li><strong>ביטול גישת האפליקציה לחשבון Google</strong> - בכל עת דרך <a href=\"https://myaccount.google.com/permissions\" target=\"_blank\" rel=\"noopener\">הגדרות ההרשאות של Google</a>.</li>\n      <li><strong>מחיקה מרשימת הרישיונות</strong> (הפריט היחיד שנשמר אצל מפתח האפליקציה, ראו סעיף 4) - בתפריט החשבון, מתחת להתנתקות, ניתן לבחור ״מחיקת חשבון״ ולאשר מחיקה לצמיתות. הרשומה בגיליון הרישיונות והנתונים המקומיים במכשיר נמחקים. קבצים שבבעלותכם ב-Google Drive וב-Sheets נשארים ברשותכם ואינם נמחקים. חשבון Google אינו נמחק.</li>\n    </ul>\n\n    <h2>9. יצירת קשר</h2>\n    <div class=\"contact-box\">\n      לשאלות בנוגע למדיניות פרטיות זו, ניתן ליצור קשר בכתובת:<br>\n      <a href=\"mailto:Rsh.team1@gmail.com\">Rsh.team1@gmail.com</a>\n    </div>\n  </div>\n</div>\n</body>\n</html>\n","terms.html":"<!DOCTYPE html>\n<html lang=\"he\" dir=\"rtl\">\n<head>\n<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>תנאי שימוש - קבקליק</title>\n<link rel=\"icon\" type=\"image/png\" sizes=\"32x32\" href=\"favicon-32.png\">\n<link href=\"https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@700;900&family=Heebo:wght@300;400;500;600;700&display=swap\" rel=\"stylesheet\">\n<style>\n:root{\n  --ink:#101828; --ink-soft:#3a3a3a;\n  --gold:#2563EB; --gold-soft:#EAF1FE;\n  --paper:#FFFFFF; --paper-dark:#F5F8FB;\n  --line:#E3E9F0; --slate:#667085;\n}\n*{box-sizing:border-box;}\nhtml,body{margin:0;background:var(--paper-dark);color:var(--ink);font-family:'Heebo',sans-serif;min-height:100vh;}\n.wrap{max-width:760px;margin:0 auto;padding:40px 20px 80px;}\n.card{background:#fff;border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 32px -12px rgba(0,0,0,.2);padding:36px 32px;}\nh1{font-family:'Frank Ruhl Libre',serif;font-weight:900;font-size:26px;margin:0 0 4px;color:var(--ink);}\n.updated{font-size:12.5px;color:var(--slate);margin:0 0 28px;}\nh2{font-family:'Frank Ruhl Libre',serif;font-size:17px;font-weight:700;margin:28px 0 8px;color:var(--ink);border-bottom:2px solid var(--paper-dark);padding-bottom:6px;}\np,li{font-size:14px;line-height:1.8;color:var(--ink-soft);}\nul{margin:8px 0;padding-inline-start:22px;}\nli{margin-bottom:6px;}\na{color:var(--gold);font-weight:600;text-decoration:none;}\na:hover{text-decoration:underline;}\n.back{display:inline-block;margin-bottom:20px;font-size:13px;color:var(--slate);text-decoration:none;}\n.contact-box{background:var(--paper-dark);border-radius:10px;padding:14px 16px;margin-top:8px;font-size:14px;}\n</style>\n</head>\n<body>\n<div class=\"wrap\">\n  <a class=\"back\" href=\"./\">← חזרה לאפליקציה</a>\n  <div class=\"card\">\n    <h1>תנאי שימוש - קבקליק</h1>\n    <p class=\"updated\">עדכון אחרון: 28 בנובמבר 2026</p>\n\n    <p>השימוש באפליקציית קבקליק (\"האפליקציה\") כפוף לתנאים המפורטים להלן. שימוש באפליקציה מהווה הסכמה לתנאים אלו.</p>\n\n    <h2>1. מהות השירות</h2>\n    <p>קבקליק היא כלי להפקת קבלות דמי ועד בית, המתחבר לחשבון ה-Google של המשתמש לצורך קריאת רשימת דיירים ושמירת קבלות. האפליקציה אינה מהווה שירות הנהלת חשבונות, ייעוץ משפטי, או ייעוץ מס, ואינה מחליפה התייעצות עם רואה חשבון או עורך דין במידת הצורך.</p>\n\n    <h2>2. אחריות המשתמש</h2>\n    <ul>\n      <li>המשתמש אחראי בלעדית לדיוק הנתונים המוזנים (שמות, סכומים, פרטי תשלום) ולתקינות הקבלות המופקות.</li>\n      <li>המשתמש אחראי לוודא שהשימוש בקבלות שהופקו עומד בדרישות החוק והתקנון הרלוונטיים לוועד הבית שהוא מייצג.</li>\n      <li>המשתמש אחראי לשמירה על אבטחת חשבון ה-Google שלו, שדרכו ניתנת הגישה לאפליקציה.</li>\n    </ul>\n\n    <p>הנתונים העסקיים והקבלות נשמרים בחשבון Google של המשתמש, והגדרות ונתונים מסוימים נשמרים גם במכשירו. המשתמש אחראי לתוכן שהוא מזין, להרשאות השיתוף, לאבטחת חשבונו ולגיבוי מסמכיו. מידע מסוים מעובד לצורך הרשמה, בקרת גישה ושליחת הודעות, כמפורט במדיניות הפרטיות. אין באמור לגרוע מאחריות מפעיל האפליקציה לפי דין.</p>\n\n    <h2>3. זמינות השירות</h2>\n    <p>האפליקציה מסופקת \"כמות שהיא\" (AS IS), ללא התחייבות לזמינות רציפה. ייתכנו הפסקות שירות עקב תחזוקה, שינויים, או תלות בזמינות שירותי Google (Sheets, Drive, Gmail) שהאפליקציה נסמכת עליהם.</p>\n\n    <h2>4. הגבלת אחריות</h2>\n    <p>מפתח האפליקציה לא יישא באחריות לכל נזק ישיר או עקיף שייגרם כתוצאה משימוש באפליקציה, לרבות אך לא רק: אובדן נתונים, טעויות בקבלות שהופקו, או אי-זמינות זמנית של השירות. הגבלת האחריות כפופה להוראות הדין ואינה גורעת מאחריות שלא ניתן להתנות עליה על פי דין.</p>\n\n    <h2>5. שינויים בשירות</h2>\n    <p>מפתח האפליקציה רשאי לעדכן, לשנות, או להפסיק את השירות (כולו או חלקו) בכל עת, ללא הודעה מוקדמת, ככל שהדבר נדרש לצורך תחזוקה, שיפור, או מכל סיבה אחרת.</p>\n\n    <h2>6. תשלום עבור השירות</h2>\n    <p>השירות מוצע כיום ללא תשלום. מפעיל האפליקציה רשאי להציע בעתיד שירותים או מסלולים בתשלום, בהודעה מראש ובכפוף לדין ולכללי חנויות האפליקציות. המחיר ותנאי התשלום יוצגו לפני הרכישה, ולא יבוצע חיוב ללא הסכמה מפורשת של המשתמש.</p>\n\n    <h2>7. קניין רוחני</h2>\n    <p>כל הזכויות בקוד, בעיצוב, ובמיתוג של קבקליק שייכות למפתח האפליקציה. אין להעתיק, לשכפל, או להפיץ את קוד האפליקציה ללא אישור מפורש.</p>\n\n    <h2>8. יצירת קשר</h2>\n    <div class=\"contact-box\">\n      לשאלות בנוגע לתנאי שימוש אלו, ניתן ליצור קשר בכתובת:<br>\n      <a href=\"mailto:Rsh.team1@gmail.com\">Rsh.team1@gmail.com</a>\n    </div>\n  </div>\n</div>\n</body>\n</html>\n"};
for (const [name, expected] of Object.entries(baseline.assets)) {
  if (Object.hasOwn(reviewedPolicies, name)) {
    assert.equal(read('www/'+name), reviewedPolicies[name], 'Policy differs from reviewed update: '+name);
    continue;
  }
  assert.equal(hash(assetBytes('www/'+name)), expected, 'Asset changed: '+name);
}
const adapter = read('www/native-adapter.js');
const bootstrap = read('www/google-bootstrap.js');

function environment(platform) {
  const classes = new Set(), styles = [], writes = [], events = new Map(), external = [], auth = [];
  const native = {
    authorize: async options => {auth.push(options);return {access_token:'test-token',scope:options.scope};},
    openExternal: async options => {external.push(options.url);},
    shareFile: async () => {}
  };
  const stored = new Map();
  const document = {
    documentElement:{classList:{add:(...names)=>names.forEach(n=>classes.add(n))}},
    head:{appendChild:node=>styles.push(node.href)}, createElement:()=>({}),
    write:s=>writes.push(s), addEventListener:(name,callback)=>events.set(name,callback)
  };
  const cap = {getPlatform:()=>platform,isNativePlatform:()=>platform!=='web',registerPlugin:()=>native};
  const context = {console,URL,queueMicrotask,document,window:{Capacitor:cap},navigator:{},
    localStorage:{getItem:k=>stored.get(k)||null,removeItem:k=>stored.delete(k)},
    location:{origin:platform==='ios'?'capacitor://localhost':'https://localhost'},
    google:{accounts:{oauth2:{initTokenClient:()=>({web:true})}}},
    capacitorExports:{CapacitorHttp:{request:async()=>{throw Error('Unexpected native HTTP request');}}}
  };
  vm.createContext(context);
  vm.runInContext(read('www/google-rest-methods.js'),context);
  vm.runInContext(adapter,context);
  vm.runInContext(bootstrap,context);
  return {context,classes,styles,writes,events,external,auth};
}

(async()=>{
  for (const platform of ['android','ios','web']) {
    const e=environment(platform);
    assert.equal(e.classes.has('ios-native'), platform==='ios');
    assert.equal(e.styles.includes('ios-native.css'), platform==='ios');
    assert.equal(e.classes.has('android-preview'), platform!=='web');
    assert.equal(e.writes.length, platform==='ios'?0:2);
    assert.equal(Boolean(e.context.window.gapi?.client), platform==='ios');
    if(platform==='web') continue;
    let callback;
    e.context.result=r=>{callback=r;};
    vm.runInContext("kabclickInitTokenClient({scope:'https://www.googleapis.com/auth/drive.file',callback:result}).requestAccessToken()",e.context);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(callback.access_token,'test-token');
    assert.equal(e.auth.length,1);
    for(const href of ['https://docs.google.com/spreadsheets/d/test','mailto:test@example.com']) {
      let prevented=false;
      e.events.get('click')({target:{closest:()=>({href})},preventDefault:()=>{prevented=true;}});
      assert.equal(prevented,href.startsWith('https:') || platform==='ios');
    }
  }
  // iOS intentionally skips GIS loading; Android still waits for real GIS.
  const extract = read('www/index.html').match(/^function waitForGoogleLibraries\([^]*?^\}/m)[0];
  for(const platform of ['android','ios']) {
    const context={Date,Promise,setTimeout:fn=>fn(),gapi:{},kabclickPlatform:platform};
    vm.createContext(context);vm.runInContext(extract,context);
    if(platform==='ios') await vm.runInContext('waitForGoogleLibraries(0)',context);
    else await assert.rejects(vm.runInContext('waitForGoogleLibraries(0)',context));
  }
  console.log('Platform isolation PASS: Android HTML/CSS/business source, 40 native files, assets, native authorization, links, and iOS-only bootstrap/styles.');
})().catch(error=>{console.error(error);process.exit(1);});
