import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

export async function POST(req) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === "register") {
      const { name, pin, gender, age, height_cm, weight_kg, activity, goal } = body;
      if (!name || !/^\d{4}$/.test(pin || "")) {
        return NextResponse.json({ error: "الاسم مطلوب والباسورد لازم يكون 4 أرقام" }, { status: 400 });
      }
      const { data: exists } = await db().from("players").select("id").eq("name", name.trim()).maybeSingle();
      if (exists) return NextResponse.json({ error: "هذا الاسم مسجل من قبل، جرب تسجيل دخول" }, { status: 400 });

      const { data, error } = await db()
        .from("players")
        .insert({ name: name.trim(), pin, gender, age, height_cm, weight_kg, activity, goal })
        .select()
        .single();
      if (error) throw error;

      await db().from("weight_logs").insert({ player_id: data.id, weight_kg });
      const { pin: _p, ...player } = data;
      return NextResponse.json({ player });
    }

    if (action === "login") {
      const { name, pin } = body;
      const { data, error } = await db()
        .from("players")
        .select("*")
        .eq("name", (name || "").trim())
        .eq("pin", pin || "")
        .maybeSingle();
      if (error) throw error;
      if (!data) return NextResponse.json({ error: "الاسم أو الباسورد غلط" }, { status: 401 });
      const { pin: _p, ...player } = data;
      return NextResponse.json({ player });
    }

    return NextResponse.json({ error: "action غير معروف" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message || "خطأ في السيرفر" }, { status: 500 });
  }
}
