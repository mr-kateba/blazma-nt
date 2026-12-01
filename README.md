<p align="center">
  <img src="branding/logo.svg" width="96" alt="Nakhla NT">
</p>

<h1 align="center">Nakhla NT</h1>

<p align="center">
  مراقبة الشبكة وتحليل حركة البيانات على ويندوز<br>
  Network monitoring and traffic analysis for Windows
</p>

<p align="center">
  <a href="#العربية">العربية</a> · <a href="#english">English</a>
</p>

---

<div dir="rtl">

## العربية

**نخلة NT** يعرض لك ما يحدث في شبكتك: الأجهزة المتصلة، وإلى أين تتصل، والبروتوكولات المستخدمة، وأي حركة تمر **بدون تشفير**. المراقبة سلبية وللقراءة فقط، ويمكنه أيضًا التحكم براوتر Huawei عبر واجهته الرسمية.

كان اسمه سابقًا blazma.nt.

<p align="center">
  <img alt="لوحة المعلومات" src="docs/screenshots/dashboard.png" width="90%">
</p>

### التحميل

- آخر نسخة: [صفحة الإصدارات](https://github.com/mr-kateba/blazma-nt/releases/latest) ← `Nakhla-NT-Setup-<الإصدار>.exe`
- أو من مشغّل نخلة: [Nakhla Launcher](https://github.com/mr-kateba/blazma-launcher-releases/releases/latest)

التحديث فوق النسخة القديمة يحافظ على كل بياناتك وكلمة مرور الراوتر المحفوظة.

> قد يظهر تحذير SmartScreen لأن المثبّت غير موقّع. اضغط «More info» ثم «Run anyway».

### ماذا يفعل

- **لوحة المعلومات**: رسم مباشر للحركة، أكثر الأجهزة والوجهات والبروتوكولات.
- **الأجهزة**: IP وMAC والشركة المصنّعة وأول وآخر ظهور والاستهلاك.
- **الحركة المباشرة والاتصالات**: جدول لحظي وسجل قابل للبحث.
- **البروتوكولات وDNS وHTTPS/TLS**: من محتوى الحزم لا من رقم المنفذ، بدون فك أي تشفير.
- **الحركة غير المشفّرة**: تنبيه مع حذف كلمات المرور والكوكيز تلقائيًا.
- **التنبيهات والتحليلات**: جهاز جديد، ارتفاع مفاجئ، فحص منافذ… وتصدير CSV / JSON / PDF.
- **التحكم بالراوتر (Huawei)**: حظر جهاز، تغيير DNS، إعادة التشغيل.
- **التقاط PCAP** لفتحه في Wireshark.

<p align="center">
  <img alt="الوضع الفاتح" src="docs/screenshots/dashboard-light.png" width="45%">
  <img alt="التحكم بالراوتر" src="docs/screenshots/router-control.png" width="45%">
</p>

### محرك الالتقاط

اختره من الإعدادات ← الالتقاط:

- **pktmon (مدمج في ويندوز)**: لا يحتاج تثبيت أي شيء. يحتاج صلاحيات المدير، وزر «إعادة التشغيل كمدير» موجود في الإعدادات. الحركة تظهر على دفعات كل بضع ثوانٍ.
- **Npcap + dumpcap**: التقاط مباشر لحظي. ثبّت [Npcap](https://npcap.com/#download) مع خيار «WinPcap API-compatible Mode»، و[Wireshark](https://www.wireshark.org/) الذي يوفّر `dumpcap.exe`.
- **تلقائي** (الافتراضي): Npcap إن وُجد، وإلا pktmon.

بدون أي محرك يعمل البرنامج بوضع محدود (الأجهزة والاتصالات وعدّادات النظام) ويخبرك بما ينقص.

### الخصوصية

- لا قياس استخدام ولا اتصال بأي خادم. كل البيانات تبقى على جهازك في `%APPDATA%\blazma.nt`.
- الحزم الخام لا تُحفظ؛ قاعدة البيانات فيها بيانات وصفية فقط.
- وضع الخصوصية يوقف تسجيل DNS وبيانات HTTP وأسماء المواقع.
- كلمة مرور الراوتر مشفّرة بمخزن مفاتيح ويندوز.
- راقب فقط الشبكات التي تملكها أو لديك إذن بمراقبتها.

### البناء من المصدر

```powershell
npm ci
npm test
npm run build
npm run dist   # → release\Nakhla-NT-Setup-<version>.exe
```

### الرخصة

MIT — انظر [LICENSE](LICENSE). الخطوط: IBM Plex Sans Arabic وReadex Pro برخصة OFL-1.1.

</div>

---

## English

**Nakhla NT** shows what is happening on your network: which devices are connected, where they connect, which protocols they use, and which traffic travels **unencrypted**. Monitoring is passive and read-only. It can also control a Huawei router through the router's own API.

Formerly blazma.nt.

<p align="center">
  <img alt="Settings" src="docs/screenshots/settings.png" width="90%">
</p>

### Download

- Latest release: [Releases](https://github.com/mr-kateba/blazma-nt/releases/latest) → `Nakhla-NT-Setup-<version>.exe`
- Or through the [Nakhla launcher](https://github.com/mr-kateba/blazma-launcher-releases/releases/latest)

Installing over an older version keeps all your data and the saved router password.

### Features

Dashboard, device discovery with vendor lookup, live traffic, searchable connections, protocol detection by packet content, DNS log, HTTPS/TLS (SNI, no decryption), unencrypted-traffic warnings with automatic redaction of passwords and cookies, alerts, analytics with CSV/JSON/PDF export, Huawei router control (block devices, DNS, reboot) and PCAP capture. Arabic (RTL) and English, dark and light themes.

### Capture engine

Pick it in Settings → Capture:

- **pktmon (built into Windows)**: nothing to install. Needs Administrator; Settings has a "Restart as administrator" button. Traffic arrives in batches every few seconds.
- **Npcap + dumpcap**: instant live capture. Install [Npcap](https://npcap.com/#download) with "WinPcap API-compatible Mode" and [Wireshark](https://www.wireshark.org/), which provides `dumpcap.exe`.
- **Automatic** (default): Npcap when present, otherwise pktmon.

`node scripts/test-pktmon.mjs` (as Administrator) runs one pktmon cycle and reports what it captured.

### Privacy

No telemetry and no network calls of its own. Data stays in `%APPDATA%\blazma.nt` (the folder keeps its original name so upgrades keep your history). Raw packets are never stored unless you start a PCAP capture. Privacy Mode stops recording DNS, HTTP metadata and server names. The router password is encrypted with the Windows keystore. Monitor only networks you own or are authorised to monitor.

### Build from source

```powershell
npm ci
npm test
npm run build
npm run dist   # → release\Nakhla-NT-Setup-<version>.exe
```

Design notes: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Licence

MIT — see [LICENSE](LICENSE). Fonts: IBM Plex Sans Arabic and Readex Pro, OFL-1.1.
