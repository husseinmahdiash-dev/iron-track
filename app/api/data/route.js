import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { tdee, targetCalories, estimate1RM } from "@/lib/calc";

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}
const today = () => new Date().toISOString().slice(0, 10);

export async function POST(req) {
  try {
    const body = await req.json();
    const { action, playerId } = body;
    if (!playerId) return NextResponse.json({ error: "playerId مطلوب" }, { status: 400 });

    const { data: player } = await db().from("players").select("*").eq("id", playerId).maybeSingle();
    if (!player) return NextResponse.json({ error: "اللاعب غير موجود" }, { status: 404 });

    // ---------- التغذية ----------
    if (action === "addFood") {
      const { food_name, grams, calories, protein, carbs, fat, log_date } = body;
      const { error } = await db().from("food_logs").insert({
        player_id: playerId, food_name, grams, calories, protein, carbs, fat,
        log_date: log_date || today(),
      });
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (action === "deleteFood") {
      await db().from("food_logs").delete().eq("id", body.id).eq("player_id", playerId);
      return NextResponse.json({ ok: true });
    }

    if (action === "getDayFood") {
      const d = body.date || today();
      const { data } = await db().from("food_logs").select("*")
        .eq("player_id", playerId).eq("log_date", d).order("created_at");
      return NextResponse.json({ items: data || [] });
    }

    // ---------- الكارديو ----------
    if (action === "addCardio") {
      const { minutes, calories, activity_name } = body;
      await db().from("cardio_logs").insert({
        player_id: playerId, minutes, calories, activity_name: activity_name || "كارديو",
      });
      return NextResponse.json({ ok: true });
    }

    // ---------- الوزن ----------
    if (action === "logWeight") {
      await db().from("weight_logs").insert({ player_id: playerId, weight_kg: body.weight_kg });
      await db().from("players").update({ weight_kg: body.weight_kg }).eq("id", playerId);
      return NextResponse.json({ ok: true });
    }

    if (action === "updateProfile") {
      const { gender, age, height_cm, weight_kg, activity, goal } = body;
      const { data, error } = await db().from("players")
        .update({ gender, age, height_cm, weight_kg, activity, goal })
        .eq("id", playerId).select().single();
      if (error) throw error;
      const { pin: _p, ...p } = data;
      return NextResponse.json({ player: p });
    }

    // ---------- برنامج التمارين ----------
    if (action === "saveProgram") {
      // exercises: [{day_name, exercise_name, target_sets, target_reps, sort_order}]
      await db().from("program_exercises").delete().eq("player_id", playerId);
      if (body.exercises?.length) {
        const rows = body.exercises.map((e) => ({ ...e, player_id: playerId }));
        const { error } = await db().from("program_exercises").insert(rows);
        if (error) throw error;
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "getProgram") {
      const { data } = await db().from("program_exercises").select("*")
        .eq("player_id", playerId).order("sort_order");
      return NextResponse.json({ exercises: data || [] });
    }

    if (action === "logSet") {
      const { day_name, exercise_name, set_number, weight, reps } = body;
      await db().from("workout_logs").insert({
        player_id: playerId, day_name, exercise_name, set_number, weight, reps,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "getDayWorkout") {
      const d = body.date || today();
      const { data } = await db().from("workout_logs").select("*")
        .eq("player_id", playerId).eq("log_date", d).order("created_at");
      return NextResponse.json({ items: data || [] });
    }

    // ---------- الملخص الشامل ----------
    if (action === "summary") {
      const since = daysAgo(6); // آخر 7 أيام
      const since28 = daysAgo(27);

      const [foods, cardio, workouts, weights, program] = await Promise.all([
        db().from("food_logs").select("*").eq("player_id", playerId).gte("log_date", since),
        db().from("cardio_logs").select("*").eq("player_id", playerId).gte("log_date", since),
        db().from("workout_logs").select("*").eq("player_id", playerId).gte("log_date", since28),
        db().from("weight_logs").select("*").eq("player_id", playerId).order("logged_at"),
        db().from("program_exercises").select("*").eq("player_id", playerId).order("sort_order"),
      ]);

      const foodRows = foods.data || [];
      const cardioRows = cardio.data || [];
      const workoutRows = workouts.data || [];
      const weightRows = weights.data || [];
      const programRows = program.data || [];

      // سعرات الأسبوع
      const eaten = foodRows.reduce((s, r) => s + Number(r.calories), 0);
      const cardioBurn = cardioRows.reduce((s, r) => s + Number(r.calories), 0);
      const dailyTdee = tdee(player);
      const burned = dailyTdee * 7 + cardioBurn;
      const deficit = burned - eaten;
      const expectedChangeKg = deficit / 7700; // موجب = نزول متوقع

      // مقارنة بالوزن الفعلي
      let actualChangeKg = null;
      if (weightRows.length >= 2) {
        const last = weightRows[weightRows.length - 1];
        const weekAgo = weightRows.filter((w) => w.logged_at <= daysAgo(6));
        const ref = weekAgo.length ? weekAgo[weekAgo.length - 1] : weightRows[0];
        actualChangeKg = Number(ref.weight_kg) - Number(last.weight_kg);
      }

      // أيام هذا الأسبوع (سعرات يومية)
      const dayCals = {};
      for (let i = 6; i >= 0; i--) dayCals[daysAgo(i)] = 0;
      foodRows.forEach((r) => { if (r.log_date in dayCals) dayCals[r.log_date] += Number(r.calories); });

      // تطور التمارين: أفضل 1RM تقديري لكل تمرين، هذا الأسبوع مقابل الأسابيع السابقة
      const byExercise = {};
      workoutRows.forEach((r) => {
        const wk = r.log_date >= since ? "now" : "before";
        const rm = estimate1RM(Number(r.weight), Number(r.reps));
        byExercise[r.exercise_name] = byExercise[r.exercise_name] || { now: 0, before: 0, volumeNow: 0 };
        byExercise[r.exercise_name][wk] = Math.max(byExercise[r.exercise_name][wk], rm);
        if (wk === "now") byExercise[r.exercise_name].volumeNow += Number(r.weight) * Number(r.reps);
      });
      const progress = Object.entries(byExercise).map(([name, v]) => ({
        name,
        best1RM: v.now || v.before,
        change: v.before ? Math.round(((v.now - v.before) / v.before) * 100) : null,
        volume: Math.round(v.volumeNow),
      })).sort((a, b) => (b.change ?? -999) - (a.change ?? -999));

      // اقتراح تمرين اليوم: أقل يوم من البرنامج تم تنفيذه مؤخرا
      const days = [...new Set(programRows.map((e) => e.day_name))];
      let suggestedDay = null;
      if (days.length) {
        const lastDone = {};
        workoutRows.forEach((r) => {
          if (!lastDone[r.day_name] || r.log_date > lastDone[r.day_name]) lastDone[r.day_name] = r.log_date;
        });
        suggestedDay = days.sort((a, b) => (lastDone[a] || "0").localeCompare(lastDone[b] || "0"))[0];
      }

      const weeklyVolume = workoutRows
        .filter((r) => r.log_date >= since)
        .reduce((s, r) => s + Number(r.weight) * Number(r.reps), 0);

      return NextResponse.json({
        tdee: dailyTdee,
        targetCalories: targetCalories(player),
        eaten: Math.round(eaten),
        burned: Math.round(burned),
        cardioBurn: Math.round(cardioBurn),
        deficit: Math.round(deficit),
        expectedChangeKg: Number(expectedChangeKg.toFixed(2)),
        actualChangeKg: actualChangeKg === null ? null : Number(actualChangeKg.toFixed(2)),
        dayCals,
        progress,
        suggestedDay,
        weeklyVolume: Math.round(weeklyVolume),
        weights: weightRows.map((w) => ({ date: w.logged_at, kg: Number(w.weight_kg) })),
      });
    }

    return NextResponse.json({ error: "action غير معروف" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message || "خطأ في السيرفر" }, { status: 500 });
  }
}
