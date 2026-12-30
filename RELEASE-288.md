# קבקליק Build 288

תאריך הכנה: 30.12.2026. מבוסס על חבילת Capacitor המאוחדת Build 287 וענף unified-build-286 בגיטהב.

בכל פריסה חודשית ניתן לבחור תאריך תשלום ראשון. במצב ועד בית ברירת המחדל היא הראשון בחודש השירות הראשון שנבחר, ואפשר לשנות לכל תאריך. מספר התשלומים נגזר ממספר חודשי השירות. בעסק עצמאי מספר התשלומים נשאר לבחירת המשתמש.

כל מועד מחושב מהתאריך המקורי: 31 בינואר, 28 או 29 בפברואר, 31 במרץ. תאריך עתידי אינו יוצר הכנסה מוקדמת. תכניות קיימות, ובכללן התכנית של רות, לא תוקנו אוטומטית. אין להפיק קבלה כפולה כדי לתקן תכנית קיימת.

APP_BUILD: 288. Android: versionName 1.0.7, ברירת מחדל versionCode 7. יש לבדוק ב-Play Console שהמספר גבוה מכל מספר שכבר הועלה; אפשר להעביר ‎-PkabclickVersionCode=NUMBER‎ לבנייה. מזהה החבילה ומנגנון Google המקורי נשמרו.

## הכנה ב-Windows

חלץ לתיקייה חדשה. לפני שילוב בפרויקט הקיים, הרץ git status ו-git log -1 --oneline ושמור כל שינוי מקומי. אין להחליף מפתחות או local.properties.

```powershell
npm ci
npm test
npm run sync:android
npm run open:android
```

ב-Android Studio בדוק במכשיר את Google, Drive, Sheets, מעבר מצבים, הפקת PDF, מספור, שמירה ושיתוף. לתכנית ניסיון של 12 תשלומים החל מ-10.1.2027, לפני התאריך יש לצפות ל-12 תשלומים עתידיים וללא הכנסה מהתכנית. ב-10.1 נותרו 11. אין לשנות את שעון המכשיר בחשבון אמיתי כדי להדמות זאת.

לאחר הבדיקות בחר Build > Generate Signed App Bundle / APK > Android App Bundle, עם מפתח ההעלאה הקיים. לבניית Gradle אפשר להשתמש במשתני החתימה המקומיים KABCLICK_UPLOAD_STORE, KABCLICK_UPLOAD_STORE_PASSWORD, KABCLICK_UPLOAD_ALIAS, KABCLICK_UPLOAD_KEY_PASSWORD המוגדרים בפרויקט, ללא שיתוף סיסמאות בצ'אט.

```powershell
cd android
.\gradlew.bat :app:bundleRelease -PkabclickVersionCode=7
```

התוצר הצפוי: android/app/build/outputs/bundle/release/app-release.aab. יש לוודא שהוא חתום במפתח הקיים לפני העלאה ל-Play Console.

## בדיקות בסביבת ההכנה

14 קובצי בדיקות Node עברו, לרבות Google מדומה, הפרדת פלטפורמות, שמירת קוד מקורי, תאריכים עתידיים ומעבר שנה. סנכרון Android והעתקת נכסי iOS עברו. בדיקות Google אמיתיות ומכשיר פיזי טרם בוצעו. קומפילציית Android נעצרה לפני תחילתה: לא ניתן להוריד Gradle עקב חסימת רשת. SDK ומפתח חתימה אינם זמינים כאן. אין AAB חתום חדש ואין פרסום לחנות או לאתר.
