import { createClient } from "./client";
import type { RoleDefinition } from "@/lib/whatif";
import type { LearningTask } from "@/lib/roadmap";
import type { StudentSkillRatingMap } from "@/store/useStudent";

export interface AssessmentHistoryPoint {
  week: string;
  score: number;
}

export interface SupabaseStudentSnapshot {
  userId: string;
  email: string;
  fullName: string;
  usn: string;
  userRole: "student" | "lecturer";
  classSection: string;
  selectedRoleId: string;
  classBudgetMinutes: number;
  selfStudyBudgetMinutes: number;
  customResumeText: string;
  extractedSkills: string[];
  assessmentCompleted: boolean;
  ratings: StudentSkillRatingMap | null;
  completedTaskIds: string[];
  rolesCatalog: RoleDefinition[] | null;
  tasksCatalog: LearningTask[] | null;
  assessmentHistory: AssessmentHistoryPoint[];
}

export async function fetchStudentBootstrap(): Promise<SupabaseStudentSnapshot | null> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const [
    profileRes,
    ratingsRes,
    completionsRes,
    attemptsRes,
    rolesRes,
    roleSkillsRes,
    tasksRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("student_skill_ratings")
      .select("skill_id, measured_level, self_level")
      .eq("user_id", user.id),
    supabase
      .from("student_task_completions")
      .select("task_id")
      .eq("user_id", user.id),
    supabase
      .from("assessment_attempts")
      .select("readiness_score, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(10),
    supabase.from("roles").select("*").order("title"),
    supabase.from("role_skills").select("*"),
    supabase.from("learning_tasks").select("*"),
  ]);

  let profile = profileRes.data;
  if (!profile) {
    const fallbackName =
      (user.user_metadata?.full_name as string | undefined) ||
      user.email?.split("@")[0] ||
      "Student";
    const fallbackUsn =
      (user.user_metadata?.usn as string | undefined)?.toUpperCase() || null;

    const { data: inserted } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email || "",
        full_name: fallbackName,
        usn: fallbackUsn,
      })
      .select("*")
      .single();
    profile = inserted;
  }

  let ratings: StudentSkillRatingMap | null = null;
  if (ratingsRes.data && ratingsRes.data.length > 0) {
    ratings = {};
    for (const row of ratingsRes.data) {
      ratings[row.skill_id] = {
        measured: row.measured_level,
        self: row.self_level,
      };
    }
  }

  const completedTaskIds = (completionsRes.data ?? []).map((r) => r.task_id);

  let rolesCatalog: RoleDefinition[] | null = null;
  if (rolesRes.data && rolesRes.data.length > 0 && roleSkillsRes.data) {
    rolesCatalog = rolesRes.data.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      description: r.description,
      iconName: r.icon_name,
      onetCode: r.onet_code,
      skills: roleSkillsRes.data
        .filter((s) => s.role_id === r.id)
        .map((s) => ({
          id: s.skill_id,
          name: s.name,
          category: s.category,
          requiredLevel: s.required_level,
          weight: Number(s.weight),
        })),
    }));
  }

  let tasksCatalog: LearningTask[] | null = null;
  if (tasksRes.data && tasksRes.data.length > 0) {
    tasksCatalog = tasksRes.data.map((t) => ({
      id: t.id,
      skillId: t.skill_id,
      skillName: t.skill_name,
      title: t.title,
      description: t.description,
      category: t.category as "Class" | "Self-study",
      durationMinutes: t.duration_minutes,
      levelGain: t.level_gain,
      difficulty: t.difficulty as LearningTask["difficulty"],
      resourceType: t.resource_type as LearningTask["resourceType"],
      llmRationale: t.llm_rationale,
    }));
  }

  const assessmentHistory: AssessmentHistoryPoint[] = (attemptsRes.data ?? []).map(
    (attempt, index) => ({
      week: `Attempt ${index + 1}`,
      score: attempt.readiness_score,
    })
  );

  const extractedSkills = Array.isArray(profile?.extracted_skills)
    ? profile.extracted_skills.filter((s): s is string => typeof s === "string")
    : [];

  return {
    userId: user.id,
    email: profile?.email ?? user.email ?? "",
    fullName: profile?.full_name || "Student",
    usn: profile?.usn || "UNASSIGNED",
    userRole: profile?.role === "lecturer" ? "lecturer" : "student",
    classSection: profile?.class_section || "BCS506-A",
    selectedRoleId: profile?.selected_role_id || "data-analyst",
    classBudgetMinutes: profile?.class_budget_minutes ?? 45,
    selfStudyBudgetMinutes: profile?.self_study_budget_minutes ?? 60,
    customResumeText: profile?.custom_resume_text ?? "",
    extractedSkills,
    assessmentCompleted: profile?.assessment_completed ?? false,
    ratings,
    completedTaskIds,
    rolesCatalog,
    tasksCatalog,
    assessmentHistory,
  };
}

export async function syncProfileFields(
  userId: string,
  fields: {
    full_name?: string;
    usn?: string | null;
    class_section?: string;
    selected_role_id?: string;
    class_budget_minutes?: number;
    self_study_budget_minutes?: number;
    custom_resume_text?: string;
    extracted_skills?: string[];
    assessment_completed?: boolean;
  }
): Promise<{ error: string | null }> {
  const supabase = createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      ...fields,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (error) {
    console.error("Failed to sync profile to Supabase:", error.message);
    return { error: error.message };
  }
  return { error: null };
}

export async function upsertSkillRatingsBatch(
  userId: string,
  ratings: StudentSkillRatingMap
): Promise<{ error: string | null }> {
  const rows = Object.entries(ratings).map(([skill_id, val]) => ({
    user_id: userId,
    skill_id,
    measured_level: Math.max(0, Math.min(100, Math.round(val.measured))),
    self_level: Math.max(0, Math.min(100, Math.round(val.self))),
    updated_at: new Date().toISOString(),
  }));

  if (rows.length === 0) return { error: null };

  const supabase = createClient();
  const { error } = await supabase
    .from("student_skill_ratings")
    .upsert(rows, { onConflict: "user_id,skill_id" });
  if (error) {
    console.error("Failed to upsert skill ratings to Supabase:", error.message);
    return { error: error.message };
  }
  return { error: null };
}

export async function upsertSingleSkillRating(
  userId: string,
  skillId: string,
  measured: number,
  self: number
) {
  const supabase = createClient();
  const { error } = await supabase.from("student_skill_ratings").upsert(
    {
      user_id: userId,
      skill_id: skillId,
      measured_level: Math.max(0, Math.min(100, Math.round(measured))),
      self_level: Math.max(0, Math.min(100, Math.round(self))),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,skill_id" }
  );
  if (error) {
    console.error("Failed to upsert skill rating to Supabase:", error.message);
  }
}

export async function toggleTaskCompletionInDb(
  userId: string,
  taskId: string,
  shouldComplete: boolean
) {
  const supabase = createClient();
  if (shouldComplete) {
    const { error } = await supabase
      .from("student_task_completions")
      .upsert({ user_id: userId, task_id: taskId }, { onConflict: "user_id,task_id" });
    if (error) {
      console.error("Failed to mark task complete in Supabase:", error.message);
    }
  } else {
    const { error } = await supabase
      .from("student_task_completions")
      .delete()
      .eq("user_id", userId)
      .eq("task_id", taskId);
    if (error) {
      console.error("Failed to remove task completion in Supabase:", error.message);
    }
  }
}

export async function recordAssessmentAttemptInDb(
  userId: string,
  roleId: string,
  readinessScore: number,
  calibrationScore: number,
  answers: Record<string, number>
): Promise<{ error: string | null }> {
  const supabase = createClient();
  const { error } = await supabase.from("assessment_attempts").insert({
    user_id: userId,
    role_id: roleId,
    readiness_score: readinessScore,
    calibration_score: calibrationScore,
    answers,
  });
  if (error) {
    console.error("Failed to record assessment attempt in Supabase:", error.message);
    return { error: error.message };
  }
  return { error: null };
}

export async function resetStudentDataInDb(
  userId: string,
  defaultRatings: StudentSkillRatingMap
) {
  const supabase = createClient();
  await Promise.all([
    supabase
      .from("profiles")
      .update({
        selected_role_id: "data-analyst",
        class_budget_minutes: 45,
        self_study_budget_minutes: 60,
        assessment_completed: true,
      })
      .eq("id", userId),
    supabase.from("student_task_completions").delete().eq("user_id", userId),
    upsertSkillRatingsBatch(userId, defaultRatings),
  ]);
}
