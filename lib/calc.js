// حسابات السعرات — معادلة Mifflin-St Jeor

export function bmr({ gender, weight_kg, height_cm, age }) {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return gender === "female" ? base - 161 : base + 5;
}

export function tdee(player) {
  return Math.round(bmr(player) * (player.activity || 1.375));
}

// السعرات المستهدفة حسب الهدف
export function targetCalories(player) {
  const t = tdee(player);
  if (player.goal === "cut") return t - 500;
  if (player.goal === "bulk") return t + 300;
  return t;
}

// توزيع الماكروز المستهدف (غرام)
export function targetMacros(player) {
  const cals = targetCalories(player);
  const protein = Math.round(player.weight_kg * 2);      // 2غم بروتين لكل كغم
  const fat = Math.round((cals * 0.25) / 9);              // 25% دهون
  const carbs = Math.round((cals - protein * 4 - fat * 9) / 4);
  return { calories: cals, protein, fat, carbs: Math.max(carbs, 0) };
}

// 1RM تقديري (معادلة Epley)
export function estimate1RM(weight, reps) {
  if (!weight || !reps) return 0;
  return Math.round(weight * (1 + reps / 30));
}

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: "خامل — بدون تمرين" },
  { value: 1.375, label: "خفيف — تمرين 1-3 أيام" },
  { value: 1.55, label: "متوسط — تمرين 3-5 أيام" },
  { value: 1.725, label: "عالي — تمرين 6-7 أيام" },
];

export const GOALS = [
  { value: "cut", label: "تنشيف (نزول وزن)" },
  { value: "maintain", label: "محافظة" },
  { value: "bulk", label: "تضخيم (زيادة وزن)" },
];
