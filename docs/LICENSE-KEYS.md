# ManagByte — نظام الترخيص Ed25519

مفاتيح التفعيل تُنتَج **محلياً عندك** فقط، بلا سيرفر خارجي.

---

## ✅ مفتاح التطوير (يعمل على أي جهاز)

```
MB1.eyJjdXN0b21lciI6IkRldmVsb3BlciIsImNvbXBhbnkiOiJNYW5hZ0J5dGUgRGV2IiwibWFjaGluZUlkIjoiKiIsInR5cGUiOiJsaWZldGltZSIsImlzc3VlZEF0IjoiMjAyNi0wNy0wNlQxMTo1NzozNi42MzZaIiwiZmVhdHVyZXMiOlsicG9zIiwicmVwb3J0cyIsImJhY2t1cCIsInByaW50aW5nIiwibXVsdGktYnJhbmNoIl0sIm5vbmNlIjoiUVgzaFJ5NVRxSTQifQ.85jjkjQFsg8HQgMWRj-GFs7Hd95P6ClfbTqAIkbcT1P2WYNmaUNnv8mvS-HHvfvqSZqcOgy73RIDW6iWr96pCw
```

النوع: `lifetime` — يعمل بـ `machineId = "*"` (أي جهاز، للتطوير فقط).

---

## أول مرة: أنشئ زوج مفاتيحك الخاص

المفاتيح في `~/.managbyte/keys/` تم إنشاؤها مسبقاً على هذا الجهاز.  
المفتاح العام المضمّن في التطبيق حالياً:

```
MCowBQYDK2VwAyEACnDx_Rpnp--0Jabnknb5911Ept4meiPELkC7NPwdCEA
```

موجود في `src/core/license.ts` → `VENDOR_PUBLIC_KEY_B64URL`.

لإنشاء زوج مفاتيح جديد (على جهازك الآخر):
```bash
node scripts/license-generator.mjs keygen
# ثم ضع المفتاح العام المطبوع في src/core/license.ts
```

⚠️ احفظ `~/.managbyte/keys/private.pem` في مكان آمن — بدونه لا يمكن إصدار رخص جديدة.

---

## إصدار مفتاح لعميل

### الخطوات:

1. **العميل** يفتح التطبيق → صفحة `/activate` → ينسخ **Machine ID** (HWID)
   - في المتصفح: رقم عشوائي محفوظ في localStorage
   - في Electron: بصمة الجهاز الفعلية (CPU + hostname)

2. **أنت** تُشغّل:
```bash
node scripts/license-generator.mjs issue \
  --machine   "1A3C72956371D459" \
  --customer  "أحمد علي" \
  --company   "شركة النور للتجارة" \
  --type      subscription \
  --days      365 \
  --features  pos,reports,backup,printing
```

3. ترسل للعميل السلسلة `MB1.xxxx.yyyy` (واتساب / إيميل)

4. العميل يلصقها في حقل "مفتاح الترخيص" ويضغط **تحقق وتفعيل**

---

## أنواع الترخيص

| النوع | `--days` | الوصف |
|---|---|---|
| `trial` | نعم (30 مثلاً) | فترة تجريبية |
| `subscription` | نعم (365 مثلاً) | يُجدَّد سنوياً |
| `lifetime` | لا | مدى الحياة على نفس الجهاز |
| `enterprise` | لا | مدى الحياة + جميع الميزات |

---

## الميزات المتاحة (--features)

```
pos, reports, backup, printing, multi-branch
```

قائمة مفصولة بفواصل. يمكن قراءتها في التطبيق لتفعيل/إخفاء وحدات معينة.

---

## الأمان

- **تزوير مفتاح**: مستحيل بدون المفتاح الخاص (Ed25519)
- **مشاركة رخصة**: مرفوض لأن `machineId` مدمج في الحمولة الموقّعة
- **`machineId = "*"`**: للتطوير فقط — لا تستخدمه مع عملاء حقيقيين
