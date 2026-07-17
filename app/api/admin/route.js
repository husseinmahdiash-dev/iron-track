import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { estimate1RM } from "@/lib/calc";

function checkAdmin(body) {
  const u = process.env.ADMIN_USER || "usiu";
  const p = process.env.ADMIN_PASS || "malak1128";
  return body.adminUser === u && body.adminPass === p;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

export async function POST(req) {
  try {
    const body = await req.json();
    if (!checkAdmin(body)) {
      return NextResponse.json({ error: "بيانات المدير غير صحيحة" }, { status: 401 });
    }
    const { action } = body;

    if (action === "login") return NextResponse.json({ ok: true });

    if (action === "listPlayers") {
      const since = daysAgo(27);
      const [players, weights, workouts] = await Promise.all([
        db().from("players").select("*").order("created_at"),
        db().from("weight_logs").select("*").order("logged_at"),
        db().from("workout_logs").select("*").gte("log_date", since),
      ]);

      const rows = (players.data || []).map((pl) => {
        const w = (weights.data || []).filter((x) => x.player_id === pl.id);
        const startW = w.length ? Number(w[0].weight_kg) : Number(pl.weight_kg);
        const nowW = w.length ? Number(w[w.length - 1].weight_kg) : Number(pl.weight_kg);
        const weightChange = Number((nowW - startW).toFixed(1)); // موجب = زاد

        const logs = (workouts.data || []).filter((x) => x.player_id === pl.id);
        const half = daysAgo(13);
        const best = { now: {}, before: {} };
        logs.forEach((r) => {
          const bucket = r.log_date >= half ? "now" : "before";
          const rm = estimate1RM(Number(r.weight), Number(r.reps));
          best[bucket][r.exercise_name] = Math.max(best[bucket][r.exercise_name] || 0, rm);
        });
        let strengthGain = 0, counted = 0;
        Object.keys(best.now).forEach((ex) => {
          if (best.before[ex]) {
            strengthGain += ((best.now[ex] - best.before[ex]) / best.before[ex]) * 100;
            counted++;
          }
        });
        strengthGain = counted ? strengthGain / counted : 0;

        // نقاط التطور: القوة + اتجاه الوزن حسب الهدف
        const goalDir = pl.goal === "bulk" ? 1 : pl.goal === "cut" ? -1 : 0;
        const weightScore = goalDir === 0 ? Math.max(0, 5 - Math.abs(weightChange) * 2) : weightChange * goalDir * 5;
        const score = Number((strengthGain + weightScore + Math.min(logs.length, 30) * 0.5).toFixed(1));

        const { pin, ...safe } = pl;
        return {
          ...safe,
          weightChange,
          strengthGain: Number(strengthGain.toFixed(1)),
          setsLast4w: logs.length,
          score,
        };
      }).sort((a, b) => b.score - a.score);

      return NextResponse.json({ players: rows });
    }

    if (action === "addPlayer") {
      const { name, pin, gender, age, height_cm, weight_kg, activity, goal } = body;
      if (!name || !/^\d{4}$/.test(pin || "")) {
        return NextResponse.json({ error: "الاسم مطلوب والباسورد 4 أرقام" }, { status: 400 });
      }
      const { data, error } = await db().from("players")
        .insert({ name: name.trim(), pin, gender: gender || "male", age: age || 20, height_cm: height_cm || 170, weight_kg: weight_kg || 70, activity: activity || 1.375, goal: goal || "cut" })
        .select().single();
      if (error) throw error;
      await db().from("weight_logs").insert({ player_id: data.id, weight_kg: data.weight_kg });
      return NextResponse.json({ ok: true });
    }

    if (action === "deletePlayer") {
      await db().from("players").delete().eq("id", body.id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "action غير معروف" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message || "خطأ في السيرفر" }, { status: 500 });
  }
}
