"use client";
import { useState, useEffect, useCallback } from "react";
import { GOALS, ACTIVITY_LEVELS } from "@/lib/calc";

async function adminApi(creds, payload) {
  const res = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adminUser: creds.u, adminPass: creds.p, ...payload }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

export default function AdminPage() {
  const [creds, setCreds] = useState({ u: "", p: "" });
  const [authed, setAuthed] = useState(false);
  const [players, setPlayers] = useState([]);
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", pin: "", gender: "male", age: 20, height_cm: 170, weight_kg: 70, activity: 1.375, goal: "cut" });

  const load = useCallback(async (c) => {
    const { players } = await adminApi(c, { action: "listPlayers" });
    setPlayers(players);
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem("admin");
    if (saved) {
      const c = JSON.parse(saved);
      setCreds(c); setAuthed(true); load(c).catch(() => setAuthed(false));
    }
  }, [load]);

  async function login() {
    setErr("");
    try {
      await adminApi(creds, { action: "login" });
      sessionStorage.setItem("admin", JSON.stringify(creds));
      setAuthed(true); load(creds);
    } catch (e) { setErr(e.message); }
  }

  async function addPlayer() {
    setErr("");
    try {
      await adminApi(creds, {
        action: "addPlayer", ...form,
        age: Number(form.age), height_cm: Number(form.height_cm),
        weight_kg: Number(form.weight_kg), activity: Number(form.activity),
      });
      setAdding(false);
      setForm({ name: "", pin: "", gender: "male", age: 20, height_cm: 170, weight_kg: 70, activity: 1.375, goal: "cut" });
      load(creds);
    } catch (e) { setErr(e.message); }
  }

  async function delPlayer(pl) {
    if (!confirm(`متأكد من حذف ${pl.name}؟ راح تنحذف كل بياناته.`)) return;
    await adminApi(creds, { action: "deletePlayer", id: pl.id });
    load(creds);
  }

  if (!authed) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div className="card gold-edge fade-in" style={{ maxWidth: 380, width: "100%" }}>
          <h1 style={{ fontSize: 28, marginBottom: 4 }}>لوحة المدير</h1>
          <p className="muted" style={{ marginBottom: 18 }}>دخول خاص بالإدارة فقط</p>
          <div className="grid" style={{ gap: 12 }}>
            <div className="field"><label>اسم المستخدم</label><input value={creds.u} onChange={(e) => setCreds({ ...creds, u: e.target.value })} /></div>
            <div className="field"><label>الباسورد</label><input type="password" value={creds.p} onChange={(e) => setCreds({ ...creds, p: e.target.value })} /></div>
            {err && <div className="chip bad" style={{ justifyContent: "center" }}>{err}</div>}
            <button className="btn btn-gold" onClick={login}>دخول</button>
            <a href="/" className="muted" style={{ textAlign: "center", textDecoration: "none", fontSize: 13 }}>رجوع لصفحة اللاعبين</a>
          </div>
        </div>
      </div>
    );
  }

  const best = players[0];

  return (
    <div className="container" style={{ padding: "26px 20px 80px" }}>
      <div className="row between wrap" style={{ marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 32 }}>لوحة <span style={{ color: "var(--gold)" }}>المدير</span></h1>
          <p className="muted">{players.length} لاعب مسجل</p>
        </div>
        <div className="row">
          <button className="btn btn-gold btn-sm" onClick={() => setAdding(!adding)}>{adding ? "إلغاء" : "+ لاعب جديد"}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { sessionStorage.removeItem("admin"); setAuthed(false); }}>خروج</button>
        </div>
      </div>

      {best && (
        <div className="card gold-edge row between wrap fade-in" style={{ marginBottom: 16 }}>
          <div>
            <div className="chip gold" style={{ marginBottom: 8 }}>🏆 أكثر لاعب تطورا</div>
            <div className="display" style={{ fontSize: 30 }}>{best.name}</div>
            <div className="muted">قوة {best.strengthGain >= 0 ? "+" : ""}{best.strengthGain}% • وزن {best.weightChange >= 0 ? "+" : ""}{best.weightChange} كغم • {best.setsLast4w} سيت بآخر 4 أسابيع</div>
          </div>
          <div className="stat-num" style={{ fontSize: 46 }}>{best.score}<span style={{ fontSize: 16, color: "var(--muted)" }}> نقطة</span></div>
        </div>
      )}

      {adding && (
        <div className="card fade-in" style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: 20, marginBottom: 12 }}>إضافة لاعب</h2>
          <div className="grid g4" style={{ gap: 12 }}>
            <div className="field"><label>الاسم</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>باسورد 4 أرقام</label><input maxLength={4} value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "") })} /></div>
            <div className="field"><label>العمر</label><input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></div>
            <div className="field"><label>الجنس</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="male">ذكر</option><option value="female">أنثى</option>
              </select>
            </div>
            <div className="field"><label>الطول سم</label><input type="number" value={form.height_cm} onChange={(e) => setForm({ ...form, height_cm: e.target.value })} /></div>
            <div className="field"><label>الوزن كغم</label><input type="number" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} /></div>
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
          </div>
          {err && <div className="chip bad" style={{ marginTop: 12 }}>{err}</div>}
          <button className="btn btn-gold" style={{ marginTop: 14 }} onClick={addPlayer}>إضافة اللاعب</button>
        </div>
      )}

      <div className="card">
        <h2 style={{ fontSize: 20, marginBottom: 12 }}>كل اللاعبين — مرتبين حسب التطور</h2>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>#</th><th>الاسم</th><th>الهدف</th><th>الوزن</th><th>تغير الوزن</th>
                <th>تطور القوة</th><th>سيتات 4 أسابيع</th><th>النقاط</th><th></th>
              </tr>
            </thead>
            <tbody>
              {players.map((p, i) => (
                <tr key={p.id}>
                  <td className="muted">{i + 1}</td>
                  <td><b>{p.name}</b></td>
                  <td><span className="chip">{GOALS.find((g) => g.value === p.goal)?.label}</span></td>
                  <td>{p.weight_kg} كغم</td>
                  <td><span className={`chip ${(p.goal === "cut" ? p.weightChange <= 0 : p.weightChange >= 0) ? "good" : "bad"}`}>{p.weightChange >= 0 ? "+" : ""}{p.weightChange}</span></td>
                  <td><span className={`chip ${p.strengthGain >= 0 ? "good" : "bad"}`}>{p.strengthGain >= 0 ? "+" : ""}{p.strengthGain}%</span></td>
                  <td>{p.setsLast4w}</td>
                  <td><b style={{ color: "var(--gold)" }}>{p.score}</b></td>
                  <td><button className="btn btn-danger btn-sm" onClick={() => delPlayer(p)}>حذف</button></td>
                </tr>
              ))}
              {players.length === 0 && <tr><td colSpan={9} className="muted">بعد ماكو لاعبين مسجلين</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
