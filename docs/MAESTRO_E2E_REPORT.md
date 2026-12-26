# Maestro E2E in CI — تقرير الحالة والحل

**التاريخ:** 2026-12-24

## 1. المشكلة
وظيفة `Maestro E2E` كانت تظهر `queued / pending` باستمرار ولا تكتمل أبداً.

**السبب الجذري:** الـ workflow كان يطلب `runs-on: [self-hosted, macOS, ARM64]`، بينما لا يوجد أي self-hosted runner مسجّل على الريبو (`GET /actions/runners` → `total_count = 0`). أي Job ينتظر runner غير موجود إلى الأبد.

### مشكلة ثانية (كانت ستظهر بعد حل الـ runner)
فلوهات Maestro كانت قديمة ولا تطابق التطبيق الحالي:
- تكتب تواريخ الميلاد كنص في حقل `MM/DD/YYYY`، بينما التطبيق يستخدم تقويم `DatePickerModal` (شهر/سنة/يوم).
- تستخدم كلمة المرور `"password"` بينما كلمة المرور التي تنشئها الفلوهات هي `"password123"`.
- تفترض إمكانية تسجيل عدة مرضى على نفس الجهاز، بينما التطبيق يسمح بملف شخصي واحد لكل جهاز.
- لا تأخذ في الحسبان **حفظ الجلسة + شاشة القفل** عند إعادة تشغيل التطبيق (الميزة الجديدة): `launchApp` يفتح التطبيق من الصفر فيظهر `MedMesh Locked` أولاً.
- تحتوي على `hideKeyboard` بعد كل `inputText`، وهو يضغط زر الرجوع في أندرويد ويعيد للشاشة السابقة.

## 2. الخيارات المدروسة
| الخيار | التقييم |
|---|---|
| **1. Ubuntu-hosted + إيمولاتور API 34 (المختار)** | يحل مشكلة الـ runner جذرياً، E2E حقيقي على الـ APK، بدون جهاز أو حساب خارجي؛ التكلفة تحديث الفلوهات + ~10–15 دقيقة أول تشغيل |
| 2. Maestro Cloud | أسرع وأسهل إعداداً، لكنه خدمة خارجية تتطلب مفتاح API وقد تتطلب اشتراكاً ورفع APK خارج الريبو |
| 3. تسجيل self-hosted Mac فعلي | يحفظ الـ workflow القديم، لكن يحتاج جهاز Mac وصيانة AVD/Maestro |
| 4. استبدال Maestro بـ smoke test عبر `adb` | خفيف وسريع لكن يغطي مساراً واحداً فقط |
| 5. تعطيل E2E أو جعله يدوياً فقط | CI يبقى أخضر بلا Job معلّق، لكن بدون اختبار E2E آلي |

## 3. التغييرات المنفّذة (الخيار 1)
- **`.github/workflows/maestro.yml`**: نقل التشغيل إلى `ubuntu-latest` مع `setup-java 17`، كاش Gradle، تثبيت NDK `27.1.12297006`، تثبيت Maestro CLI، بناء `app-release.apk`، وتشغيل السير عبر `reactivecircus/android-emulator-runner@v2` على Pixel API 34 (x86_64). الـ trigger لا يزال مقيّداً بمسارات الكود فقط.
- **`.maestro/subflows/select-dob.yaml`** (جديد): اختيار التاريخ من التقويم باستخدام `repeat while` للوصول للسنة ثم الشهر ثم اليوم بالـ accessibilityLabel.
- **تحديث الفلوهات**: `doctor-signup.yaml`, `patient-signup.yaml`, `doctor-login.yaml`, `patient-login.yaml`, `run-all.sh`، وإضافة `doctor-add-patient.yaml`.
- **حذف الفلوهات غير المتوافقة**: `patient-persistence.yaml` و`subflows/signup-patient.yaml` (تفترض عدة ملفات على جهاز واحد).
- التغطية الجديدة: تسجيل طبيب/مريض، تقويم الميلاد، حفظ الجلسة، **شاشة القفل عند الإقلاع البارد + فتحها بكلمة المرور**، تسجيل الخروج/الدخول، إضافة طبيب لمريض، البحث، ورقم المريض الرقمي، ووجود شاشة Backup & Restore.

## 4. التحقق
- **محلياً على إيمولاتور أندرويد بـ Maestro CLI 2.14.0**: **5/5 فلوهات ناجحة** (`doctor-signup`, `doctor-login`, `doctor-add-patient`, `patient-signup`, `patient-login`) على الـ APK المبني نفسه، بما فيها اختبار التقويم، القفل عند الإقلاع البارد، فتح القفل، تسجيل الخروج/الدخول، إضافة مريض، والبحث برقم المريض التساعي.
- **CI (تشغيلان فعليان بعد النقل)**: الـ workflow لم يعد `pending`، وبنى الـ APK بنجاح في المرتين. أول تشغيل فشل عند إقلاع الإيمولاتور لغياب KVM → أُضيف `ANDROID_I_WANT_MY_TCG=yes`. التشغيل الثاني إقلع وشغّل الفلوهات، لكن المحاكاة البرمجية (TCG) على Ubuntu-Hosted بطيئة جداً (أكثر من 25 دقيقة للبناء + الإقلاع + الفلوهات).

## 5. القرار النهائي
**Maestro E2E يعمل يدوياً فقط (`workflow_dispatch`)** مع الإبقاء على الفلوهات المحدّثة والـ workflow الجاهز على `ubuntu-latest` + TCG:
- لم يعد هناك Job `pending` أو أحمر على كل push، وCI يبقى سريعاً (~2 دقيقة) وأخضر.
- عند الحاجة لفحص جهاز كامل، يُشغَّل يدوياً من تبويب Actions ← `Maestro E2E` ← `Run workflow`.
- بدائل مستقبلية لو أُريد التشغيل التلقائي: Maestro Cloud (مفتاح/اشتراك) أو `macos-latest`_hosted بتسريع عتادي.

## مراسلة جاهزة لصاحب المشروع (English)
> The Maestro E2E job was permanently queued because it required a self-hosted macOS runner with none registered (`runners = 0`). I moved it to a GitHub-hosted Ubuntu runner with an Android emulator (API 34) and updated all flows to match the current app (calendar date picker, session lock on cold start, numeric Patient ID, single profile per device); all 5 flows passed locally. Because GitHub-hosted Ubuntu has no KVM, TCG software emulation makes a full run take 25+ minutes, so E2E is now manual-only (`workflow_dispatch`) to keep CI fast and green — trigger it from Actions → Maestro E2E → Run workflow whenever needed.
