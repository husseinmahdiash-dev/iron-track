"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ACTIVITY_LEVELS, GOALS } from "@/lib/calc";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "", pin: "", gender: "male", age: 22, height_cm: 175, weight_kg: 75,
    activity: 1.375, goal: "cut",
  });
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("player")) router.replace("/dashboard");
  }, [router]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit() {
    setErr(""); setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          ...form,
          age: Number(form.age), height_cm: Number(form.height_cm),
          weight_kg: Number(form.weight_kg), activity: Number(form.activity),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem("player", JSON.stringify(data.player));
      router.push("/dashboard");
    } catch (e) { setErr(e.message); }
    setLoading(false);
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <div className="container" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "60px 20px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 40, maxWidth: 920, width: "100%" }} className="hero-grid">
          <div className="fade-in" style={{ textAlign: "center" }}>
            <div className="chip gold" style={{ marginBottom: 18 }}>منصة متابعة التطور الرياضي</div>
            <h1 className="hero-title">حديدك يحكي<br />أرقامك تثبت</h1>
            <p className="muted" style={{ fontSize: 16, marginTop: 14, lineHeight: 1.8 }}>
              سجّل أكلك، دوّن سيتاتك، وخلي الأرقام تكَلك شكد تطورت.
              <br />سعراتك، ماكروزك، أوزانك — كلها بمكان واحد.
            </p>
          </div>

          <div className="card gold-edge fade-in" style={{ maxWidth: 440, width: "100%", margin: "0 auto" }}>
            <div className="tabs" style={{ width: "100%", marginBottom: 20 }}>
              <button className={`tab ${mode === "login" ? "active" : ""}`} style={{ flex: 1 }} onClick={() => setMode("login")}>تسجيل دخول</button>
              <button className={`tab ${mode === "register" ? "active" : ""}`} style={{ flex: 1 }} onClick={() => setMode("register")}>لاعب جديد</button>
            </div>

            <div className="grid" style={{ gap: 14 }}>
              <div className="field">
                <label>الاسم (بالعربي)</label>
                <input placeholder="مثلا: حسين مهدي" value={form.name} onChange={(e) => set("name", e.target.value)} />
              </div>
              <div className="field">
                <label>الباسورد — 4 أرقام</label>
                <input placeholder="••••" inputMode="numeric" maxLength={4} value={form.pin}
                  onChange={(e) => set("pin", e.target.value.replace(/\D/g, ""))} type="password" />
              </div>

              {mode === "register" && (
                <>
                  <div className="grid g2" style={{ gap: 14 }}>
                    <div className="field">
                      <label>الجنس</label>
                      <select value={form.gender} onChange={(e) => set("gender", e.target.value)}>
                        <option value="male">ذكر</option>
                        <option value="female">أنثى</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>العمر</label>
                      <input type="number" value={form.age} onChange={(e) => set("age", e.target.value)} />
                    </div>
                    <div className="field">
                      <label>الطول (سم)</label>
                      <input type="number" value={form.height_cm} onChange={(e) => set("height_cm", e.target.value)} />
                    </div>
                    <div className="field">
                      <label>الوزن (كغم)</label>
                      <input type="number" value={form.weight_kg} onChange={(e) => set("weight_kg", e.target.value)} />
                    </div>
                  </div>
                  <div className="field">
                    <label>مستوى النشاط</label>
                    <select value={form.activity} onChange={(e) => set("activity", e.target.value)}>
                      {ACTIVITY_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>الهدف</label>
                    <select value={form.goal} onChange={(e) => set("goal", e.target.value)}>
                      {GOALS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                    </select>
                  </div>
                </>
              )}

              {err && <div className="chip bad" style={{ justifyContent: "center" }}>{err}</div>}

              <button className="btn btn-gold" disabled={loading} onClick={submit}>
                {loading ? "لحظة..." : mode === "login" ? "دخول" : "إنشاء حساب والبدء"}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="container" style={{ padding: "0 20px 24px", textAlign: "center" }}>
        <a href="/admin" className="muted" style={{ textDecoration: "none", fontSize: 12.5 }}>دخول المدير</a>
      </div>
    </div>
  );
}
