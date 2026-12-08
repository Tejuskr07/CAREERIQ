import { create } from "zustand";
import { persist } from "zustand/middleware";
import rolesData from "@/data/roles.json";
import tasksData from "@/data/tasks.json";
import { RoleDefinition } from "@/lib/whatif";
import { LearningTask } from "@/lib/roadmap";
import { calculateReadiness, ReadinessResult } from "@/lib/scoring";
import { calculateCalibration, CalibrationReport } from "@/lib/calibration";
import {
  AssessmentHistoryPoint,
  fetchStudentBootstrap,
  recordAssessmentAttemptInDb,
  resetStudentDataInDb,
  syncProfileFields,
  toggleTaskCompletionInDb,
  upsertSingleSkillRating,
  upsertSkillRatingsBatch,
} from "@/lib/supabase/student-sync";

export interface StudentSkillRatingMap {
  [skillId: string]: {
    measured: number;
    self: number;
  };
}

export interface CompleteOnboardingPayload {
  selectedRoleId: string;
  resumeText: string;
  extractedSkills: string[];
  matchedSkillLevels: Record<string, number>;
  classBudgetMinutes: number;
  selfStudyBudgetMinutes: number;
}

export interface UpdateProfilePayload {
  fullName: string;
  usn: string;
  classSection: string;
  classBudgetMinutes: number;
  selfStudyBudgetMinutes: number;
}

export interface StudentState {
  // Auth & Supabase sync metadata
  userId: string | null;
  userEmail: string | null;
  userRole: "student" | "lecturer";
  classSection: string;
  isHydrating: boolean;
  isHydrated: boolean;

  // Profile & Target Role
  studentName: string;
  studentUsn: string;
  selectedRoleId: string;
  customResumeText: string;
  extractedSkills: string[];

  // Time budgets in minutes
  classBudgetMinutes: number;
  selfStudyBudgetMinutes: number;

  // Skill ratings
  ratings: StudentSkillRatingMap;

  // Completed tasks tracking
  completedTaskIds: string[];

  // Quiz history & progress
  quizAnswers: Record<string, number>;
  assessmentCompleted: boolean;
  assessmentHistory: AssessmentHistoryPoint[];

  // Catalogs (hydrated from Supabase with static JSON fallback)
  rolesCatalog: RoleDefinition[];
  tasksCatalog: LearningTask[];

  // Actions
  hydrateFromSupabase: (force?: boolean) => Promise<void>;
  clearAuthSession: () => void;
  setSelectedRole: (roleId: string) => void;
  updateSkillRating: (skillId: string, measured: number, self?: number) => void;
  setSelfRating: (skillId: string, self: number) => void;
  setMeasuredRating: (skillId: string, measured: number) => void;
  setMeasuredRatingsBatch: (updates: Record<string, number>) => Promise<void>;
  setTimeBudgets: (classMin: number, selfStudyMin: number) => void;
  setCustomResumeText: (text: string, extractedSkills: string[]) => void;
  completeOnboarding: (payload: CompleteOnboardingPayload) => Promise<{ ok: boolean; error?: string }>;
  updateProfileDetails: (payload: UpdateProfilePayload) => Promise<{ ok: boolean; error?: string }>;
  toggleTaskCompletion: (taskId: string) => void;
  recordQuizAnswer: (questionId: string, answerIndex: number) => void;
  completeAssessment: (answers?: Record<string, number>) => Promise<void>;
  resetToDefaults: () => void;

  // Computed getters
  getCurrentRole: () => RoleDefinition;
  getReadiness: () => ReadinessResult;
  getCalibration: () => CalibrationReport;
  getAllRoles: () => RoleDefinition[];
  getAllTasks: () => LearningTask[];
}

export const DEFAULT_RATINGS: StudentSkillRatingMap = {
  sql: { measured: 40, self: 65 },
  python: { measured: 50, self: 50 },
  "data-viz": { measured: 45, self: 40 },
  statistics: { measured: 20, self: 20 },
  "frontend-dev": { measured: 55, self: 60 },
  "backend-apis": { measured: 45, self: 50 },
  "system-design": { measured: 30, self: 40 },
  "docker-k8s": { measured: 35, self: 40 },
  "cloud-aws": { measured: 40, self: 45 },
  cicd: { measured: 50, self: 50 },
  "linux-shell": { measured: 60, self: 60 },
  "network-sec": { measured: 40, self: 40 },
  "threat-analysis": { measured: 30, self: 35 },
  "incident-response": { measured: 25, self: 30 },
  "ml-theory": { measured: 45, self: 55 },
  mlops: { measured: 30, self: 35 },
};

export const useStudentStore = create<StudentState>()(
  persist(
    (set, get) => ({
      userId: null,
      userEmail: null,
      userRole: "student",
      classSection: "BCS506-A",
      isHydrating: false,
      isHydrated: false,

      studentName: "Aarav Sharma",
      studentUsn: "1BY23CS042",
      selectedRoleId: "data-analyst",
      customResumeText: "",
      extractedSkills: ["Python", "SQL Basics", "Tableau", "Git"],
      classBudgetMinutes: 45,
      selfStudyBudgetMinutes: 60,
      ratings: DEFAULT_RATINGS,
      completedTaskIds: [],
      quizAnswers: {},
      assessmentCompleted: false,
      assessmentHistory: [],
      rolesCatalog: rolesData as RoleDefinition[],
      tasksCatalog: tasksData as LearningTask[],

      hydrateFromSupabase: async (force = false) => {
        if (get().isHydrating) return;
        if (get().isHydrated && !force) return;

        set({ isHydrating: true });
        try {
          const snapshot = await fetchStudentBootstrap();
          if (!snapshot) {
            set({ isHydrating: false, isHydrated: false, userId: null, userEmail: null });
            return;
          }

          set({
            userId: snapshot.userId,
            userEmail: snapshot.email,
            userRole: snapshot.userRole,
            classSection: snapshot.classSection,
            studentName: snapshot.fullName,
            studentUsn: snapshot.usn,
            selectedRoleId: snapshot.selectedRoleId,
            classBudgetMinutes: snapshot.classBudgetMinutes,
            selfStudyBudgetMinutes: snapshot.selfStudyBudgetMinutes,
            customResumeText: snapshot.customResumeText,
            extractedSkills: snapshot.extractedSkills,
            assessmentCompleted: snapshot.assessmentCompleted,
            ratings: snapshot.ratings ?? {},
            completedTaskIds: snapshot.completedTaskIds,
            rolesCatalog: snapshot.rolesCatalog ?? (rolesData as RoleDefinition[]),
            tasksCatalog: snapshot.tasksCatalog ?? (tasksData as LearningTask[]),
            assessmentHistory: snapshot.assessmentHistory,
            isHydrating: false,
            isHydrated: true,
          });
        } catch (err) {
          console.error("Supabase hydration error:", err);
          set({ isHydrating: false });
        }
      },

      clearAuthSession: () =>
        set({
          userId: null,
          userEmail: null,
          userRole: "student",
          classSection: "BCS506-A",
          studentName: "Aarav Sharma",
          studentUsn: "1BY23CS042",
          selectedRoleId: "data-analyst",
          customResumeText: "",
          extractedSkills: [],
          classBudgetMinutes: 45,
          selfStudyBudgetMinutes: 60,
          ratings: DEFAULT_RATINGS,
          completedTaskIds: [],
          quizAnswers: {},
          assessmentCompleted: false,
          assessmentHistory: [],
          isHydrated: false,
          isHydrating: false,
        }),

      setSelectedRole: (roleId: string) => {
        set({ selectedRoleId: roleId });
        const userId = get().userId;
        if (userId) {
          void syncProfileFields(userId, { selected_role_id: roleId });
        }
      },

      updateSkillRating: (skillId: string, measured: number, self?: number) => {
        const nextSelf =
          self !== undefined ? self : get().ratings[skillId]?.self ?? measured;
        set((state) => ({
          ratings: {
            ...state.ratings,
            [skillId]: {
              measured,
              self: nextSelf,
            },
          },
        }));
        const userId = get().userId;
        if (userId) {
          void upsertSingleSkillRating(userId, skillId, measured, nextSelf);
        }
      },

      setSelfRating: (skillId: string, self: number) => {
        const measured = get().ratings[skillId]?.measured ?? 0;
        set((state) => ({
          ratings: {
            ...state.ratings,
            [skillId]: {
              measured,
              self,
            },
          },
        }));
        const userId = get().userId;
        if (userId) {
          void upsertSingleSkillRating(userId, skillId, measured, self);
        }
      },

      setMeasuredRating: (skillId: string, measured: number) => {
        const self = get().ratings[skillId]?.self ?? measured;
        set((state) => ({
          ratings: {
            ...state.ratings,
            [skillId]: {
              self,
              measured,
            },
          },
        }));
        const userId = get().userId;
        if (userId) {
          void upsertSingleSkillRating(userId, skillId, measured, self);
        }
      },

      setMeasuredRatingsBatch: async (updates: Record<string, number>) => {
        const currentRatings = get().ratings;
        const nextRatings: StudentSkillRatingMap = { ...currentRatings };
        const changedSubset: StudentSkillRatingMap = {};

        for (const [skillId, measured] of Object.entries(updates)) {
          const clamped = Math.max(0, Math.min(100, Math.round(measured)));
          const existingSelf = currentRatings[skillId]?.self ?? clamped;
          const entry = { measured: clamped, self: existingSelf };
          nextRatings[skillId] = entry;
          changedSubset[skillId] = entry;
        }

        set({ ratings: nextRatings });
        const userId = get().userId;
        if (userId) {
          await upsertSkillRatingsBatch(userId, changedSubset);
        }
      },

      setTimeBudgets: (classMin: number, selfStudyMin: number) => {
        set({ classBudgetMinutes: classMin, selfStudyBudgetMinutes: selfStudyMin });
        const userId = get().userId;
        if (userId) {
          void syncProfileFields(userId, {
            class_budget_minutes: classMin,
            self_study_budget_minutes: selfStudyMin,
          });
        }
      },

      setCustomResumeText: (text: string, extractedSkills: string[]) => {
        set({ customResumeText: text, extractedSkills });
        const userId = get().userId;
        if (userId) {
          void syncProfileFields(userId, {
            custom_resume_text: text,
            extracted_skills: extractedSkills,
          });
        }
      },

      completeOnboarding: async (payload: CompleteOnboardingPayload) => {
        if (!get().userId) {
          await get().hydrateFromSupabase(true);
        }

        const currentRatings = get().ratings;
        const allRoles = get().rolesCatalog;
        const targetRole =
          allRoles.find((r) => r.id === payload.selectedRoleId) ?? allRoles[0];

        // Seed baseline skill ratings from parsed resume without overwriting higher assessed skills
        const nextRatings: StudentSkillRatingMap = { ...currentRatings };
        const newRatingsToPersist: StudentSkillRatingMap = {};

        for (const [skillId, parsedLevel] of Object.entries(payload.matchedSkillLevels)) {
          const existing = currentRatings[skillId];
          if (!existing || !get().assessmentCompleted) {
            const measured = Math.max(existing?.measured ?? 0, parsedLevel);
            const self = Math.max(existing?.self ?? 0, parsedLevel);
            nextRatings[skillId] = { measured, self };
            newRatingsToPersist[skillId] = { measured, self };
          }
        }

        if (targetRole) {
          for (const skill of targetRole.skills) {
            if (!nextRatings[skill.id]) {
              nextRatings[skill.id] = { measured: 20, self: 25 };
              newRatingsToPersist[skill.id] = { measured: 20, self: 25 };
            }
          }
        }

        set({
          selectedRoleId: payload.selectedRoleId,
          customResumeText: payload.resumeText,
          extractedSkills: payload.extractedSkills,
          classBudgetMinutes: payload.classBudgetMinutes,
          selfStudyBudgetMinutes: payload.selfStudyBudgetMinutes,
          ratings: nextRatings,
        });

        const userId = get().userId;
        if (!userId) {
          return { ok: false, error: "Not signed in. Please log in to save your onboarding." };
        }

        const [profileRes, ratingsRes] = await Promise.all([
          syncProfileFields(userId, {
            selected_role_id: payload.selectedRoleId,
            custom_resume_text: payload.resumeText,
            extracted_skills: payload.extractedSkills,
            class_budget_minutes: payload.classBudgetMinutes,
            self_study_budget_minutes: payload.selfStudyBudgetMinutes,
          }),
          Object.keys(newRatingsToPersist).length > 0
            ? upsertSkillRatingsBatch(userId, newRatingsToPersist)
            : Promise.resolve({ error: null }),
        ]);

        const err = profileRes.error ?? ratingsRes.error;
        if (err) {
          return { ok: false, error: err };
        }
        return { ok: true };
      },

      updateProfileDetails: async (payload: UpdateProfilePayload) => {
        if (!get().userId) {
          await get().hydrateFromSupabase(true);
        }

        const trimmedName = payload.fullName.trim() || "Student";
        const normalizedUsn = payload.usn.trim().toUpperCase() || "UNASSIGNED";
        const trimmedSection = payload.classSection.trim() || "BCS506-A";

        set({
          studentName: trimmedName,
          studentUsn: normalizedUsn,
          classSection: trimmedSection,
          classBudgetMinutes: payload.classBudgetMinutes,
          selfStudyBudgetMinutes: payload.selfStudyBudgetMinutes,
        });

        const userId = get().userId;
        if (!userId) {
          return { ok: false, error: "Not signed in." };
        }

        const { error } = await syncProfileFields(userId, {
          full_name: trimmedName,
          usn: normalizedUsn === "UNASSIGNED" ? null : normalizedUsn,
          class_section: trimmedSection,
          class_budget_minutes: payload.classBudgetMinutes,
          self_study_budget_minutes: payload.selfStudyBudgetMinutes,
        });

        return error ? { ok: false, error } : { ok: true };
      },

      toggleTaskCompletion: (taskId: string) => {
        const isDone = get().completedTaskIds.includes(taskId);
        set((state) => ({
          completedTaskIds: isDone
            ? state.completedTaskIds.filter((id) => id !== taskId)
            : [...state.completedTaskIds, taskId],
        }));
        const userId = get().userId;
        if (userId) {
          void toggleTaskCompletionInDb(userId, taskId, !isDone);
        }
      },

      recordQuizAnswer: (questionId: string, answerIndex: number) =>
        set((state) => ({
          quizAnswers: {
            ...state.quizAnswers,
            [questionId]: answerIndex,
          },
        })),

      completeAssessment: async (answers?: Record<string, number>) => {
        const mergedAnswers = answers ?? get().quizAnswers;
        const readiness = get().getReadiness();
        const calibration = get().getCalibration();
        const roleId = get().selectedRoleId;

        set((state) => ({
          assessmentCompleted: true,
          quizAnswers: mergedAnswers,
          assessmentHistory: [
            ...state.assessmentHistory,
            {
              week: `Attempt ${state.assessmentHistory.length + 1}`,
              score: readiness.readinessScore,
            },
          ],
        }));

        const userId = get().userId;
        if (userId) {
          await Promise.all([
            syncProfileFields(userId, { assessment_completed: true }),
            recordAssessmentAttemptInDb(
              userId,
              roleId,
              readiness.readinessScore,
              calibration.calibrationScore,
              mergedAnswers
            ),
          ]);
        }
      },

      resetToDefaults: () => {
        set({
          selectedRoleId: "data-analyst",
          ratings: DEFAULT_RATINGS,
          classBudgetMinutes: 45,
          selfStudyBudgetMinutes: 60,
          completedTaskIds: [],
          quizAnswers: {},
          assessmentCompleted: true,
        });
        const userId = get().userId;
        if (userId) {
          void resetStudentDataInDb(userId, DEFAULT_RATINGS);
        }
      },

      getCurrentRole: () => {
        const roles = get().rolesCatalog;
        const role = roles.find((r) => r.id === get().selectedRoleId);
        return role || roles[0];
      },

      getReadiness: () => {
        const currentRole = get().getCurrentRole();
        return calculateReadiness(currentRole.skills, get().ratings);
      },

      getCalibration: () => {
        const currentRole = get().getCurrentRole();
        const skillsList = currentRole.skills.map((s) => ({ id: s.id, name: s.name }));
        return calculateCalibration(skillsList, get().ratings);
      },

      getAllRoles: () => get().rolesCatalog,

      getAllTasks: () => get().tasksCatalog,
    }),
    {
      name: "careeriq-student-storage",
      partialize: (state) => ({
        studentName: state.studentName,
        studentUsn: state.studentUsn,
        selectedRoleId: state.selectedRoleId,
        customResumeText: state.customResumeText,
        extractedSkills: state.extractedSkills,
        classBudgetMinutes: state.classBudgetMinutes,
        selfStudyBudgetMinutes: state.selfStudyBudgetMinutes,
        ratings: state.ratings,
        completedTaskIds: state.completedTaskIds,
        quizAnswers: state.quizAnswers,
        assessmentCompleted: state.assessmentCompleted,
      }),
    }
  )
);
