# 🏋️ IRON TRACK — منصة متابعة التطور الرياضي

موقع متكامل للاعبين: تسجيل بالاسم العربي وباسورد 4 أرقام، حساب السعرات والماكروز تلقائيا، تسجيل الأكل والتمارين والكارديو، متابعة التطور أسبوعيا، ولوحة مدير كاملة.

---

## ⚙️ خطوات التنصيب (من الصفر للنشر)

### 1️⃣ إنشاء قاعدة البيانات (Supabase — مجاني)

1. افتح [supabase.com](https://supabase.com) وسوّي حساب.
2. اضغط **New Project** — سمّيه شنو ما تريد وخلي باسورد قوي للداتا بيس.
3. بعد ما يخلص الإنشاء، روح إلى **SQL Editor** من القائمة اليسرى.
4. افتح ملف `supabase/schema.sql` من هذا المشروع، انسخ محتواه كامل، الصقه بالمحرر واضغط **Run**.
5. روح إلى **Project Settings → API** وخذ منها قيمتين:
   - `Project URL` (يبدأ بـ https://xxxx.supabase.co)
   - `service_role` key (من قسم Project API keys — **لا تشاركه مع أحد**)

### 2️⃣ الرفع على GitHub

1. سوّي حساب على [github.com](https://github.com) إذا ما عندك.
2. اضغط **New repository** — سمّيه مثلا `iron-track` وخليه Private.
3. ارفع كل ملفات هذا المشروع (تكدر بالسحب والإفلات من صفحة الريبو: **uploading an existing file**).
   - أو من التيرمنال:
   ```bash
   git init
   git add .
   git commit -m "iron track"
   git branch -M main
   git remote add origin https://github.com/اسمك/iron-track.git
   git push -u origin main
   ```

### 3️⃣ النشر على Vercel

1. افتح [vercel.com](https://vercel.com) وسجّل دخول بحساب GitHub.
2. اضغط **Add New → Project** واختر ريبو `iron-track`.
3. قبل ما تضغط Deploy، افتح قسم **Environment Variables** وضيف:

   | الاسم | القيمة |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | رابط مشروعك من Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | مفتاح service_role |
   | `ADMIN_USER` | `usiu` |
   | `ADMIN_PASS` | `malak1128` |

4. اضغط **Deploy** — بعد دقيقة يطلعلك رابط موقعك الجاهز 🎉

### 4️⃣ التشغيل محليا (اختياري — للتطوير)

```bash
npm install
cp .env.example .env.local   # وعدّل القيم بيه
npm run dev
```
افتح http://localhost:3000

---

## 🗺️ صفحات الموقع

| الرابط | الوصف |
|---|---|
| `/` | تسجيل دخول / إنشاء حساب لاعب |
| `/dashboard` | بروفايل اللاعب: نظرة عامة + تغذية + تمارين |
| `/admin` | لوحة المدير (يوزر `usiu` — باسورد `malak1128`) |

## 🧮 شلون يحسب؟

- **BMR** بمعادلة Mifflin-St Jeor حسب الطول والوزن والعمر والجنس.
- **TDEE** = BMR × معامل النشاط، وحرق الكارديو ينضاف فوقه.
- **الهدف اليومي:** تنشيف = TDEE − 500 | تضخيم = TDEE + 300.
- **النزول المتوقع أسبوعيا** = العجز ÷ 7700 (سعرات الكيلو غرام الواحد).
- **تطور القوة** = مقارنة أفضل 1RM تقديري (معادلة Epley) أسبوع بأسبوع.
- **نقاط المدير** = تطور القوة + اتجاه الوزن حسب الهدف + الالتزام بالتمرين.

## ✏️ تعديلات سريعة

- تغيير يوزر/باسورد المدير: من Environment Variables في Vercel.
- إضافة أطعمة جديدة: عدّل `lib/foods.js`.
- تغيير الألوان: عدّل المتغيرات أعلى `app/globals.css`.

بالموفقية 💪
