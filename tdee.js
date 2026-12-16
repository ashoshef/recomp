/* Rough energy estimate used by the coach's first-time intro (server) and the scripted demo (browser).
 *
 * Deterministic on purpose: the model collects the answers, but the arithmetic is done here so the
 * numbers are consistent, testable and safe. Equation: Mifflin-St Jeor (BMR) x an activity factor,
 * then a modest, bounded adjustment for the goal.
 *
 * This is a population-average ESTIMATE, not medical advice. Real needs vary by roughly +/-10-15%.
 */

export const SEXES = ["female", "male", "unspecified"];
export const GOALS = ["lose_fat", "recomp", "build_muscle", "maintain"];
export const ACTIVITY = {
  sedentary: { factor: 1.2, label: "Sedentary: desk job, little intentional exercise" },
  light: { factor: 1.375, label: "Lightly active: 1-3 workouts a week" },
  moderate: { factor: 1.55, label: "Moderately active: 3-5 workouts a week" },
  very_active: { factor: 1.725, label: "Very active: 6-7 hard workouts a week or a physical job" },
  extra_active: { factor: 1.9, label: "Extremely active: athlete-level training or a very physical job plus training" },
};
export const ACTIVITY_LEVELS = Object.keys(ACTIVITY);

export const LIMITS = { height_in: [48, 96], weight_lb: [70, 700], age_years: [18, 100] };

// Share of maintenance calories to eat for each goal (negative = deficit). Deliberately gentle.
const ADJUSTMENT = { lose_fat: -0.2, recomp: -0.1, build_muscle: 0.1, maintain: 0 };
// Never suggest eating below these (kcal/day) when cutting. "unspecified" uses the midpoint.
export const CALORIE_FLOOR = { female: 1200, male: 1500, unspecified: 1350 };
const SEX_TERM = { male: 5, female: -161, unspecified: -78 };   // Mifflin-St Jeor constant (midpoint when unspecified)

const round = (n, step = 1) => Math.round(n / step) * step;

/** @returns {{ok:true, ...}|{ok:false, minor?:boolean, error:string}} */
export function estimateEnergy({ height_in, weight_lb, sex_at_birth, age_years, activity_level, goal_type }) {
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  if (![height_in, weight_lb, age_years].every(num)) return { ok: false, error: "height, weight and age must be numbers." };
  if (!SEXES.includes(sex_at_birth)) return { ok: false, error: `sex_at_birth must be one of ${SEXES.join(", ")}.` };
  if (!ACTIVITY[activity_level]) return { ok: false, error: `activity_level must be one of ${ACTIVITY_LEVELS.join(", ")}.` };
  if (!GOALS.includes(goal_type)) return { ok: false, error: `goal_type must be one of ${GOALS.join(", ")}.` };

  if (age_years < LIMITS.age_years[0]) {
    return {
      ok: false, minor: true,
      error: "Under 18: do NOT give calorie or macro targets. Kind and brief: needs change a lot during growth, so a parent/guardian and a pediatrician or registered dietitian should guide this. You can still chat about general healthy habits and food logging.",
    };
  }
  for (const [k, [lo, hi]] of Object.entries(LIMITS)) {
    const v = { height_in, weight_lb, age_years }[k];
    if (v < lo || v > hi) return { ok: false, error: `${k} looks implausible (${v}); expected between ${lo} and ${hi}. Double-check the units with the user.` };
  }

  const kg = weight_lb / 2.20462, cm = height_in * 2.54;
  const bmr = 10 * kg + 6.25 * cm - 5 * age_years + SEX_TERM[sex_at_birth];
  const tdee = bmr * ACTIVITY[activity_level].factor;
  const adjustment = ADJUSTMENT[goal_type];
  const raw = tdee * (1 + adjustment);

  // Safety floor only applies to deficits, and never pushes a cut above maintenance.
  const floor = CALORIE_FLOOR[sex_at_birth];
  const calories = round(adjustment < 0 ? Math.max(raw, Math.min(floor, tdee)) : raw, 10);
  const floorApplied = adjustment < 0 && calories > round(raw, 10);

  // Protein ~1 g per lb of bodyweight (a bit less when building), capped at 35% of calories.
  const protein_g = round(Math.min(weight_lb * (goal_type === "build_muscle" ? 0.9 : 1), (calories * 0.35) / 4), 5);
  const fat_g = round((calories * 0.27) / 9, 5);
  const carbs_g = Math.max(50, round((calories - protein_g * 4 - fat_g * 9) / 4, 5));

  return {
    ok: true,
    bmr: round(bmr), tdee: round(tdee),
    tdee_range: { low: round(tdee * 0.9, 10), high: round(tdee * 1.1, 10) },
    goal_type, adjustment_pct: Math.round(adjustment * 100),
    calories, protein_g, carbs_g, fat_g,
    floor_applied: floorApplied,
    confidence: sex_at_birth === "unspecified" ? "lower (sex not given, so the midpoint of the equation was used)" : "typical for this method (about +/-10-15%)",
    activity: ACTIVITY[activity_level].label,
  };
}
