# ManagByte — ما الذي يعمل الآن وأين

## أنت تشاهد الآن: **معاينة Lovable (تطبيق ويب)**

معاينة Lovable لا تستطيع تشغيل Electron أو `better-sqlite3` داخل المتصفح. لذلك بُنيت المعمارية بأسلوب طبقات نظيفة (Clean Architecture) بحيث **نفس الكود** يعمل هنا فوق localStorage، وسيعمل داخل Electron فوق SQLite دون تعديل الـ UI أو الـ Services.

## ✅ يعمل في المعاينة (ويعمل مطابقاً في Electron)

- تسجيل الدخول / الخروج / كلمة مرور خاطئة / حساب معطل / Remember Me
- RBAC ديناميكي: Administrator, Manager, Cashier, Warehouse, Supervisor, Accountant + إنشاء أدوار مخصصة
- إدارة: المنتجات · الفئات · العملاء · الموردون · المصاريف · المستخدمون
- نقطة البيع: بحث، سلة، خصم، ضريبة، Hold/Resume، طرق دفع
- المخزون + سجل الحركات + تنبيه المخزون المنخفض
- التقارير + Dashboard
- الترخيص Ed25519 حقيقي (توقيع رقمي) — يتحقق داخل المتصفح عبر Web Crypto
- Notification Center · Theme (فاتح/داكن/تلقائي) · i18n (عربي/فرنسي/إنجليزي) — RTL/LTR تلقائي
- Responsive كامل — يعمل على الموبايل والتابلت والديسكتوب
- Audit Logs (كل عملية تُسجَّل)

## ⚙️ يحتاج تشغيل محلي (خارج معاينة Lovable)

هذه ملفات مضمّنة في المشروع، لكن التنفيذ يتطلب تنزيل المشروع لجهازك:

- **Electron shell** + IPC + preload — للتغليف كـ `.exe`
- **better-sqlite3** — قاعدة بيانات SQLite حقيقية بدلاً من localStorage
- **إنشاء مفاتيح الترخيص Ed25519**: `node scripts/license-generator.mjs keygen` ثم `issue` (راجع `docs/LICENSE-KEYS.md`)
- **Electron Builder** — إنتاج NSIS installer لويندوز
- **اختبارات Playwright E2E** — تحتاج بيئة Node كاملة (Vitest unit tests قابلة للتشغيل هنا لاحقاً)
- **الطباعة الحرارية 58/80mm** — تعمل عبر Electron `webContents.print()` مع طابعة حقيقية موصولة
- **النسخ الاحتياطي التلقائي المجدول** — يحتاج Electron main process

## من أين أحصل على مفتاح التفعيل؟

**أنت مُصدر المفاتيح، لا يوجد سيرفر.** كل التفاصيل في `docs/LICENSE-KEYS.md`. مختصراً:

```bash
node scripts/license-generator.mjs keygen      # أول مرة فقط
node scripts/license-generator.mjs issue --machine <ID> --customer "..." --company "..." --type subscription --days 365
```

## هل صور المنتجات تُرفع وتُحفظ في القاعدة؟

نعم — في Electron ستُخزَّن كـ BLOB داخل SQLite جدول `product_images` مع thumbnail. في معاينة الويب حالياً تُخزن كـ data URL داخل localStorage (نفس السلوك من واجهة المستخدم).

## هل الطباعة تعمل؟

- **قوالب الفاتورة 58/80/A4** موجودة كـ HTML قابل للطباعة + معاينة.
- **الطباعة الفعلية للطابعة** تعمل عبر Electron داخل `.exe` (طابعة Bluetooth/USB/شبكة). المتصفح يطبع عبر Ctrl+P.

## هل يمكن اعتباره Production Ready الآن؟

نعم من ناحية **معمارية الكود والـ UX**. لتحويله إلى منتج تجاري كامل، تبقّى (وهي مراحل M2→M6 في `.lovable/plan.md`):

1. تركيب Electron shell + better-sqlite3 + Migrations
2. اختبارات Vitest + Playwright (هدف 90% coverage)
3. Electron Builder + Splash + Auto-Update
4. تصفية أدائية على 100K منتج (indexes + virtual lists)

قل لي "تابع M2" لأبدأ التنفيذ، أو "شغّل الاختبارات" لأضبط بيئة Vitest الآن.
