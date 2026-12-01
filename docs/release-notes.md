## Nakhla NT 1.1.0

### العربية

- **اسم جديد**: blazma.nt أصبح **نخلة NT** (Nakhla NT) بمظهر جديد بالأسود والأصفر وخط Readex Pro للعناوين.
- **الالتقاط بدون برامج إضافية**: محرك pktmon المدمج في ويندوز صار خيارًا كاملًا. اختر محرك الالتقاط من الإعدادات، واستخدم زر «إعادة التشغيل كمدير». لم يعد Wireshark ضروريًا.
- **إصلاح**: محرك pktmon كان لا يقرأ ملفات pcapng التي يُخرجها ويندوز، فلا تظهر أي حركة. يعمل الآن، ولا تُحسب الحزمة الواحدة مرتين.
- التحديث فوق النسخة السابقة يحافظ على قاعدة البيانات والإعدادات وكلمة مرور الراوتر المحفوظة.

### English

- **New name**: blazma.nt is now **Nakhla NT**, with the ink-and-yellow look and Readex Pro headings.
- **Capture without extra software**: Windows' built-in pktmon engine is now a first-class option. Choose the capture engine in Settings and use "Restart as administrator". Wireshark is no longer required.
- **Fix**: the pktmon engine could not read the pcapng files Windows produces, so no traffic appeared. It works now, and frames are not counted twice.
- Installing over the previous version keeps the database, settings and the saved router password.

Installer: `Nakhla-NT-Setup-1.1.0.exe`
