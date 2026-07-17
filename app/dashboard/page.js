"use client";
import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { FOODS } from "@/lib/foods";
import { targetMacros, ACTIVITY_LEVELS, GOALS } from "@/lib/calc";

/* ---------- أدوات ---------- */
async function api(payload) {
  const res = await fetch("/api/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

/* حلقة السعرات */
function CalorieRing({ eaten, target }) {
  const pct = Math.min(eaten / Math.max(target, 1), 1);
  const over = eaten > target;
  const r = 82, c = 2 * Math.PI * r;
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 190 190" width="190" height="190">
        <circle cx="95" cy="95" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="13" />
        <circle cx="95" cy="95" r={r} fill="none"
          stroke={over ? "var(--bad)" : "var(--gold)"} strokeWidth="13" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          transform="rotate(-90 95 95)" style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.2,0.8,0.2,1)" }} />
      </svg>
      <div className="ring-center">
        <div className="stat-num" style={{ color: over ? "var(--bad)" : "var(--gold)" }}>{Math.round(eaten)}</div>
        <div className="muted">من {target} سعرة</div>
      </div>
    </div>
  );
}

/* شريط ماكرو */
function MacroBar({ label, value, target, color }) {
  const pct = Math.min((value / Math.max(target, 1)) * 100, 100);
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div className="row between">
        <span style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</span>
        <span className="muted">{Math.round(value)} / {target} غم</span>
      </div>
      <div className="macro-bar"><div className="macro-fill" style={{ width: pct + "%", background: color }} /></div>
    </div>
  );
}

/* رسم خطي SVG */
function LineChart({ points, unit = "", color = "var(--gold)" }) {
  if (!points || points.length < 2) return <div className="muted" style={{ padding: 20, textAlign: "center" }}>سجّل أكثر من قراءة حتى يظهر الرسم</div>;
  const w = 560, h = 150, pad = 10;
  const vals = points.map((p) => p.v);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (v) => h - pad - ((v - min) / span) * (h - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.v)}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: "block" }}>
        <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.v)} r="3.5" fill={color} />)}
      </svg>
      <div className="row between muted" style={{ fontSize: 12 }}>
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label} — آخر قراءة: {vals[vals.length - 1]}{unit}</span>
      </div>
    </div>
  );
}

/* ============================================================ */
export default function Dashboard() {
  const router = useRouter();
  const [player, setPlayer] = useState(null);
  const [tab, setTab] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const p = localStorage.getItem("player");
    if (!p) { router.replace("/"); return; }
    setPlayer(JSON.parse(p));
  }, [router]);

  const refreshSummary = useCallback(async (pid) => {
    try { setSummary(await api({ action: "summary", playerId: pid })); } catch {}
  }, []);

  useEffect(() => { if (player) refreshSummary(player.id); }, [player, refreshSummary]);

  function flash(t) { setMsg(t); setTimeout(() => setMsg(""), 2500); }
  function logout() { localStorage.removeItem("player"); router.replace("/"); }

  if (!player) return null;
  const macros = targetMacros(player);

  return (
    <div className="container" style={{ padding: "26px 20px 80px" }}>
      {/* الهيدر */}
      <div className="row between wrap" style={{ marginBottom: 26 }}>
        <div>
          <h1 style={{ fontSize: 34 }}>هلا، <span style={{ color: "var(--gold)" }}>{player.name}</span></h1>
          <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
            <span className="chip">{player.height_cm} سم</span>
            <span className="chip">{player.weight_kg} كغم</span>
            <span className="chip gold">{GOALS.find((g) => g.value === player.goal)?.label}</span>
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={logout}>خروج</button>
      </div>

      <div className="tabs" style={{ marginBottom: 22 }}>
        {[["overview", "نظرة عامة"], ["nutrition", "التغذية"], ["workout", "التمارين"]].map(([k, l]) => (
          <button key={k} className={`tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {msg && <div className="chip good" style={{ marginBottom: 16 }}>{msg}</div>}

      {tab === "overview" && <Overview player={player} setPlayer={setPlayer} summary={summary} refresh={() => refreshSummary(player.id)} flash={flash} />}
      {tab === "nutrition" && <Nutrition player={player} macros={macros} summary={summary} refresh={() => refreshSummary(player.id)} flash={flash} />}
      {tab === "workout" && <Workout player={player} summary={summary} refresh={() => refreshSummary(player.id)} flash={flash} />}
    </div>
  );
}

/* ============ نظرة عامة ============ */
function Overview({ player, setPlayer, summary, refresh, flash }) {
  const [w, setW] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(player);

  async function logWeight() {
    if (!w) return;
    await api({ action: "logWeight", playerId: player.id, weight_kg: Number(w) });
    const updated = { ...player, weight_kg: Number(w) };
    localStorage.setItem("player", JSON.stringify(updated));
    setPlayer(updated); setW(""); refresh(); flash("انحفظ الوزن ✓");
  }

  async function saveProfile() {
    const { player: p } = await api({
      action: "updateProfile", playerId: player.id,
      gender: form.gender, age: Number(form.age), height_cm: Number(form.height_cm),
      weight_kg: Number(form.weight_kg), activity: Number(form.activity), goal: form.goal,
    });
    localStorage.setItem("player", JSON.stringify(p));
    setPlayer(p); setEditing(false); refresh(); flash("انحدثت المعلومات ✓");
  }

  if (!summary) return <div className="muted">جاري التحميل...</div>;
  const s = summary;
  const expected = s.expectedChangeKg;

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="grid g4">
        <div className="card"><div className="muted">احتياجك اليومي (TDEE)</div><div className="stat-num" style={{ marginTop: 8 }}>{s.tdee}</div><div className="muted">سعرة / يوم</div></div>
        <div className="card"><div className="muted">هدفك اليومي</div><div className="stat-num" style={{ marginTop: 8 }}>{s.targetCalories}</div><div className="muted">سعرة / يوم</div></div>
        <div className="card"><div className="muted">حجم تمرين الأسبوع</div><div className="stat-num" style={{ marginTop: 8 }}>{s.weeklyVolume.toLocaleString()}</div><div className="muted">كغم × عدة</div></div>
        <div className="card"><div className="muted">تمرين اليوم المقترح</div><div className="stat-num" style={{ marginTop: 8, fontSize: 26 }}>{s.suggestedDay || "—"}</div><div className="muted">{s.suggestedDay ? "حسب دورة برنامجك" : "ضيف برنامجك من تبويب التمارين"}</div></div>
      </div>

      <div className="card gold-edge">
        <h2 style={{ fontSize: 22, marginBottom: 4 }}>حصيلة الأسبوع</h2>
        <p className="muted" style={{ marginBottom: 18 }}>آخر 7 أيام — حرقك مقابل أكلك، وشنو المفروض يصير بوزنك</p>
        <div className="grid g4">
          <div><div className="muted">حرقت</div><div style={{ fontSize: 24, fontWeight: 700 }}>{s.burned.toLocaleString()}</div><div className="muted">منها {s.cardioBurn} كارديو</div></div>
          <div><div className="muted">أكلت</div><div style={{ fontSize: 24, fontWeight: 700 }}>{s.eaten.toLocaleString()}</div><div className="muted">سعرة</div></div>
          <div><div className="muted">{s.deficit >= 0 ? "عجز" : "فائض"}</div><div style={{ fontSize: 24, fontWeight: 700, color: s.deficit >= 0 ? "var(--good)" : "var(--carbs)" }}>{Math.abs(s.deficit).toLocaleString()}</div><div className="muted">سعرة</div></div>
          <div><div className="muted">المفروض {expected >= 0 ? "تنزل" : "تزيد"}</div><div style={{ fontSize: 24, fontWeight: 700, color: "var(--gold)" }}>{Math.abs(expected)} كغم</div>
            <div className="muted">{s.actualChangeKg === null ? "سجّل وزنك حتى نقارن" : `فعليا ${s.actualChangeKg >= 0 ? "نزلت" : "زدت"} ${Math.abs(s.actualChangeKg)} كغم`}</div>
          </div>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2 style={{ fontSize: 20, marginBottom: 12 }}>منحنى وزنك</h2>
          <LineChart points={s.weights.map((x) => ({ label: x.date.slice(5), v: x.kg }))} unit=" كغم" />
          <div className="row" style={{ marginTop: 14 }}>
            <input type="number" placeholder="وزنك اليوم بالكغم" value={w} onChange={(e) => setW(e.target.value)} />
            <button className="btn btn-gold btn-sm" onClick={logWeight}>سجّل</button>
          </div>
        </div>

        <div className="card">
          <div className="row between">
            <h2 style={{ fontSize: 20 }}>معلوماتك</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => { setForm(player); setEditing(!editing); }}>{editing ? "إلغاء" : "تعديل"}</button>
          </div>
          {!editing ? (
            <div className="grid g2" style={{ marginTop: 14 }}>
              <div><div className="muted">العمر</div><b>{player.age} سنة</b></div>
              <div><div className="muted">الطول</div><b>{player.height_cm} سم</b></div>
              <div><div className="muted">الوزن</div><b>{player.weight_kg} كغم</b></div>
              <div><div className="muted">النشاط</div><b>{ACTIVITY_LEVELS.find((a) => a.value === Number(player.activity))?.label || player.activity}</b></div>
            </div>
          ) : (
            <div className="grid g2" style={{ marginTop: 14, gap: 12 }}>
              <div className="field"><label>العمر</label><input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></div>
              <div className="field"><label>الطول</label><input type="number" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} /></div>
              <div className="field"><label>الوزن</label><input type="number" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} /></div>
              <div className="field"><label>الجنس</label>
                <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="male">ذكر</option><option value="female">أنثى</option>
                </select>
              </div>
              <div className="field"><label>النشاط</label>
                <select value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })}>
                  {ACTIVITY_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
              <div className="field"><label>الهدف</label>
                <select value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}>
                  {GOALS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </div>
              <button className="btn btn-gold" style={{ gridColumn: "1 / -1" }} onClick={saveProfile}>حفظ</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============ التغذية ============ */
function Nutrition({ player, macros, summary, refresh, flash }) {
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");
  const [grams, setGrams] = useState(100);
  const [custom, setCustom] = useState({ name: "", cal: "", p: "", c: "", f: "" });
  const [cardio, setCardio] = useState({ minutes: "", calories: "" });

  const load = useCallback(async () => {
    const { items } = await api({ action: "getDayFood", playerId: player.id });
    setItems(items);
  }, [player.id]);
  useEffect(() => { load(); }, [load]);

  const results = useMemo(() => {
    if (!q.trim()) return [];
    return FOODS.filter((f) => f.name.includes(q.trim())).slice(0, 6);
  }, [q]);

  const totals = items.reduce((s, r) => ({
    cal: s.cal + Number(r.calories), p: s.p + Number(r.protein),
    c: s.c + Number(r.carbs), f: s.f + Number(r.fat),
  }), { cal: 0, p: 0, c: 0, f: 0 });

  async function addFood(f) {
    const g = Number(grams) || 100;
    const k = g / 100;
    await api({
      action: "addFood", playerId: player.id, food_name: f.name, grams: g,
      calories: +(f.cal * k).toFixed(1), protein: +(f.p * k).toFixed(1),
      carbs: +(f.c * k).toFixed(1), fat: +(f.f * k).toFixed(1),
    });
    setQ(""); load(); refresh(); flash(`انضاف ${f.name} ✓`);
  }

  async function addCustom() {
    if (!custom.name || !custom.cal) return;
    await api({
      action: "addFood", playerId: player.id, food_name: custom.name,
      grams: Number(grams) || 100, calories: Number(custom.cal),
      protein: Number(custom.p) || 0, carbs: Number(custom.c) || 0, fat: Number(custom.f) || 0,
    });
    setCustom({ name: "", cal: "", p: "", c: "", f: "" }); load(); refresh(); flash("انضاف ✓");
  }

  async function del(id) { await api({ action: "deleteFood", playerId: player.id, id }); load(); refresh(); }

  async function addCardio() {
    if (!cardio.calories) return;
    await api({ action: "addCardio", playerId: player.id, minutes: Number(cardio.minutes) || 0, calories: Number(cardio.calories) });
    setCardio({ minutes: "", calories: "" }); refresh(); flash("انضاف الكارديو — انضاف حرقه على حساب أسبوعك ✓");
  }

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="grid g2">
        <div className="card gold-edge" style={{ display: "grid", gap: 18 }}>
          <h2 style={{ fontSize: 20 }}>سعرات اليوم</h2>
          <CalorieRing eaten={totals.cal} target={macros.calories} />
          <div className="grid" style={{ gap: 12 }}>
            <MacroBar label="بروتين" value={totals.p} target={macros.protein} color="var(--protein)" />
            <MacroBar label="كارب" value={totals.c} target={macros.carbs} color="var(--carbs)" />
            <MacroBar label="دهون" value={totals.f} target={macros.fat} color="var(--fat)" />
          </div>
        </div>

        <div className="card" style={{ display: "grid", gap: 14, alignContent: "start" }}>
          <h2 style={{ fontSize: 20 }}>ضيف أكلة</h2>
          <div className="row">
            <input placeholder="دوّر: تفاحة، صدر دجاج، تمن..." value={q} onChange={(e) => setQ(e.target.value)} />
            <input type="number" value={grams} onChange={(e) => setGrams(e.target.value)} style={{ maxWidth: 90 }} title="غرام" />
            <span className="muted">غم</span>
          </div>
          {results.length > 0 && (
            <div className="grid" style={{ gap: 8 }}>
              {results.map((f) => (
                <button key={f.name} className="btn btn-ghost" style={{ textAlign: "right", display: "flex", justifyContent: "space-between" }} onClick={() => addFood(f)}>
                  <span>{f.name}</span>
                  <span className="muted">{Math.round(f.cal * (Number(grams) || 100) / 100)} سعرة</span>
                </button>
              ))}
            </div>
          )}
          <details>
            <summary className="muted" style={{ cursor: "pointer" }}>أكلة مو موجودة؟ أدخلها يدوي</summary>
            <div className="grid g2" style={{ gap: 10, marginTop: 12 }}>
              <input placeholder="اسم الأكلة" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} style={{ gridColumn: "1 / -1" }} />
              <input type="number" placeholder="سعرات" value={custom.cal} onChange={(e) => setCustom({ ...custom, cal: e.target.value })} />
              <input type="number" placeholder="بروتين غم" value={custom.p} onChange={(e) => setCustom({ ...custom, p: e.target.value })} />
              <input type="number" placeholder="كارب غم" value={custom.c} onChange={(e) => setCustom({ ...custom, c: e.target.value })} />
              <input type="number" placeholder="دهون غم" value={custom.f} onChange={(e) => setCustom({ ...custom, f: e.target.value })} />
              <button className="btn btn-gold" style={{ gridColumn: "1 / -1" }} onClick={addCustom}>إضافة</button>
            </div>
          </details>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14 }}>
            <h3 style={{ fontSize: 17, marginBottom: 10 }}>كارديو اليوم</h3>
            <div className="row">
              <input type="number" placeholder="دقائق" value={cardio.minutes} onChange={(e) => setCardio({ ...cardio, minutes: e.target.value })} />
              <input type="number" placeholder="سعرات محروقة" value={cardio.calories} onChange={(e) => setCardio({ ...cardio, calories: e.target.value })} />
              <button className="btn btn-gold btn-sm" onClick={addCardio}>سجّل</button>
            </div>
            <p className="muted" style={{ marginTop: 8 }}>حرق الكارديو ينضاف تلقائيا على حساب عجزك الأسبوعي.</p>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: 20, marginBottom: 12 }}>أكل اليوم</h2>
        {items.length === 0 ? <p className="muted">بعدك ما ضفت شي اليوم — دوّر فوق وضيف أول أكلة.</p> : (
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>الأكلة</th><th>الكمية</th><th>سعرات</th><th>بروتين</th><th>كارب</th><th>دهون</th><th></th></tr></thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td>{r.food_name}</td><td>{r.grams} غم</td><td><b>{Math.round(r.calories)}</b></td>
                    <td style={{ color: "var(--protein)" }}>{Math.round(r.protein)}</td>
                    <td style={{ color: "var(--carbs)" }}>{Math.round(r.carbs)}</td>
                    <td style={{ color: "var(--fat)" }}>{Math.round(r.fat)}</td>
                    <td><button className="btn btn-danger btn-sm" onClick={() => del(r.id)}>حذف</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {summary && (
        <div className="card">
          <h2 style={{ fontSize: 20, marginBottom: 12 }}>سعرات آخر 7 أيام</h2>
          <div className="row" style={{ alignItems: "flex-end", gap: 10, height: 120 }}>
            {Object.entries(summary.dayCals).map(([d, v]) => {
              const max = Math.max(...Object.values(summary.dayCals), summary.targetCalories);
              return (
                <div key={d} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <div style={{ width: "100%", borderRadius: 8, background: v > summary.targetCalories ? "var(--bad)" : "var(--gold)", height: Math.max((v / max) * 90, 3), transition: "height 0.5s" }} />
                  <span className="muted" style={{ fontSize: 11 }}>{d.slice(8)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============ التمارين ============ */
function Workout({ player, summary, refresh, flash }) {
  const [program, setProgram] = useState([]);
  const [building, setBuilding] = useState(false);
  const [draft, setDraft] = useState([]);
  const [newEx, setNewEx] = useState({ day_name: "Push", exercise_name: "", target_sets: 3, target_reps: "8-12" });
  const [activeDay, setActiveDay] = useState(null);
  const [todayLogs, setTodayLogs] = useState([]);
  const [setInputs, setSetInputs] = useState({});

  const load = useCallback(async () => {
    const [{ exercises }, { items }] = await Promise.all([
      api({ action: "getProgram", playerId: player.id }),
      api({ action: "getDayWorkout", playerId: player.id }),
    ]);
    setProgram(exercises); setTodayLogs(items);
    if (!activeDay && exercises.length) {
      setActiveDay(summary?.suggestedDay || exercises[0].day_name);
    }
  }, [player.id, summary, activeDay]);
  useEffect(() => { load(); }, [load]);

  const days = [...new Set(program.map((e) => e.day_name))];
  const dayExercises = program.filter((e) => e.day_name === activeDay);

  function startBuild() { setDraft(program.map((e) => ({ ...e }))); setBuilding(true); }
  function addDraft() {
    if (!newEx.exercise_name.trim()) return;
    setDraft([...draft, { ...newEx, sort_order: draft.length }]);
    setNewEx({ ...newEx, exercise_name: "" });
  }
  async function saveProgram() {
    await api({
      action: "saveProgram", playerId: player.id,
      exercises: draft.map((e, i) => ({
        day_name: e.day_name, exercise_name: e.exercise_name,
        target_sets: Number(e.target_sets), target_reps: String(e.target_reps), sort_order: i,
      })),
    });
    setBuilding(false); load(); refresh(); flash("انحفظ البرنامج ✓");
  }

  async function logSet(ex) {
    const inp = setInputs[ex.exercise_name] || {};
    if (!inp.weight || !inp.reps) return;
    const done = todayLogs.filter((l) => l.exercise_name === ex.exercise_name).length;
    await api({
      action: "logSet", playerId: player.id, day_name: ex.day_name,
      exercise_name: ex.exercise_name, set_number: done + 1,
      weight: Number(inp.weight), reps: Number(inp.reps),
    });
    load(); refresh(); flash(`سيت ${done + 1} — ${ex.exercise_name} ✓`);
  }

  return (
    <div className="grid" style={{ gap: 16 }}>
      {summary?.suggestedDay && (
        <div className="card gold-edge row between wrap">
          <div>
            <div className="muted">تمرين اليوم المقترح حسب دورتك</div>
            <div className="display" style={{ fontSize: 30, color: "var(--gold)" }}>{summary.suggestedDay}</div>
          </div>
          <button className="btn btn-gold" onClick={() => setActiveDay(summary.suggestedDay)}>ابدأ التمرين</button>
        </div>
      )}

      {/* البرنامج */}
      <div className="card">
        <div className="row between wrap">
          <h2 style={{ fontSize: 20 }}>برنامجك (الكورس)</h2>
          {!building && <button className="btn btn-ghost btn-sm" onClick={startBuild}>{program.length ? "تعديل البرنامج" : "أنشئ برنامجك"}</button>}
        </div>

        {!building && program.length === 0 && <p className="muted" style={{ marginTop: 10 }}>بعدك ما أدخلت كورسك — أنشئه هسه حتى الموقع يقترحلك تمرين كل يوم ويتابع تطورك.</p>}

        {!building && program.length > 0 && (
          <div className="grid g3" style={{ marginTop: 14 }}>
            {days.map((d) => (
              <div key={d} style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 14, padding: 14 }}>
                <div className="display" style={{ fontSize: 20, color: "var(--gold)", marginBottom: 8 }}>{d}</div>
                {program.filter((e) => e.day_name === d).map((e) => (
                  <div key={e.id || e.exercise_name} className="row between" style={{ padding: "5px 0", fontSize: 13.5 }}>
                    <span>{e.exercise_name}</span>
                    <span className="muted">{e.target_sets}×{e.target_reps}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {building && (
          <div className="grid" style={{ gap: 12, marginTop: 14 }}>
            <div className="grid g4" style={{ gap: 10 }}>
              <input placeholder="اليوم — Push / Pull / Legs..." value={newEx.day_name} onChange={(e) => setNewEx({ ...newEx, day_name: e.target.value })} />
              <input placeholder="اسم التمرين — صدر علوي بار..." value={newEx.exercise_name} onChange={(e) => setNewEx({ ...newEx, exercise_name: e.target.value })} />
              <input type="number" placeholder="سيتات" value={newEx.target_sets} onChange={(e) => setNewEx({ ...newEx, target_sets: e.target.value })} />
              <div className="row">
                <input placeholder="عدات — 8-12" value={newEx.target_reps} onChange={(e) => setNewEx({ ...newEx, target_reps: e.target.value })} />
                <button className="btn btn-gold btn-sm" onClick={addDraft}>+</button>
              </div>
            </div>
            {draft.map((e, i) => (
              <div key={i} className="row between" style={{ background: "var(--bg)", borderRadius: 10, padding: "8px 14px" }}>
                <span><b style={{ color: "var(--gold)" }}>{e.day_name}</b> — {e.exercise_name} <span className="muted">({e.target_sets}×{e.target_reps})</span></span>
                <button className="btn btn-danger btn-sm" onClick={() => setDraft(draft.filter((_, j) => j !== i))}>حذف</button>
              </div>
            ))}
            <div className="row">
              <button className="btn btn-gold" onClick={saveProgram}>حفظ البرنامج</button>
              <button className="btn btn-ghost" onClick={() => setBuilding(false)}>إلغاء</button>
            </div>
          </div>
        )}
      </div>

      {/* تسجيل اليوم */}
      {days.length > 0 && (
        <div className="card">
          <div className="row between wrap" style={{ marginBottom: 14 }}>
            <h2 style={{ fontSize: 20 }}>سجّل تمرين اليوم</h2>
            <div className="tabs">
              {days.map((d) => <button key={d} className={`tab ${activeDay === d ? "active" : ""}`} onClick={() => setActiveDay(d)}>{d}</button>)}
            </div>
          </div>
          <div className="grid" style={{ gap: 12 }}>
            {dayExercises.map((ex) => {
              const done = todayLogs.filter((l) => l.exercise_name === ex.exercise_name);
              return (
                <div key={ex.id} style={{ background: "var(--bg)", border: "1px solid var(--line)", borderRadius: 14, padding: 14 }}>
                  <div className="row between wrap">
                    <div>
                      <b>{ex.exercise_name}</b>
                      <span className="muted" style={{ marginRight: 8 }}> الهدف {ex.target_sets}×{ex.target_reps}</span>
                    </div>
                    <span className={`chip ${done.length >= ex.target_sets ? "good" : ""}`}>{done.length} / {ex.target_sets} سيت</span>
                  </div>
                  {done.length > 0 && (
                    <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
                      {done.map((l) => <span key={l.id} className="chip">{l.weight} كغم × {l.reps}</span>)}
                    </div>
                  )}
                  <div className="row" style={{ marginTop: 10 }}>
                    <input type="number" placeholder="الوزن كغم" value={setInputs[ex.exercise_name]?.weight || ""}
                      onChange={(e) => setSetInputs({ ...setInputs, [ex.exercise_name]: { ...setInputs[ex.exercise_name], weight: e.target.value } })} />
                    <input type="number" placeholder="العدات" value={setInputs[ex.exercise_name]?.reps || ""}
                      onChange={(e) => setSetInputs({ ...setInputs, [ex.exercise_name]: { ...setInputs[ex.exercise_name], reps: e.target.value } })} />
                    <button className="btn btn-gold btn-sm" onClick={() => logSet(ex)}>سجّل سيت</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* تطورك */}
      {summary?.progress?.length > 0 && (
        <div className="card gold-edge">
          <h2 style={{ fontSize: 20, marginBottom: 4 }}>تطور قوتك</h2>
          <p className="muted" style={{ marginBottom: 14 }}>أفضل 1RM تقديري لكل تمرين — هذا الأسبوع مقارنة بالأسابيع السابقة</p>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th>التمرين</th><th>أفضل 1RM</th><th>حجم الأسبوع</th><th>التغيير</th></tr></thead>
              <tbody>
                {summary.progress.map((p, i) => (
                  <tr key={p.name}>
                    <td>{i === 0 && p.change > 0 ? "🏆 " : ""}{p.name}</td>
                    <td><b>{p.best1RM} كغم</b></td>
                    <td>{p.volume.toLocaleString()}</td>
                    <td>{p.change === null ? <span className="muted">جديد</span> :
                      <span className={`chip ${p.change >= 0 ? "good" : "bad"}`}>{p.change >= 0 ? "+" : ""}{p.change}%</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

