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
  setTimeBudgets: (classMin: number, selfStudyMin: number) => void;
  setCustomResumeText: (text: string, extractedSkills: string[]) => void;
  toggleTaskCompletion: (taskId: string) => void;
  recordQuizAnswer: (questionId: string, answerIndex: number) => void;
  completeAssessment: (answers?: Record<string, number>) => void;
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
      assessmentCompleted: true,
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

          let resolvedRatings = snapshot.ratings;
          if (!resolvedRatings) {
            // Migrate any locally configured ratings into Postgres on first sign-in
            const localState = get();
            resolvedRatings =
              Object.keys(localState.ratings).length > 0
                ? localState.ratings
                : DEFAULT_RATINGS;
            await upsertSkillRatingsBatch(snapshot.userId, resolvedRatings);

            if (localState.completedTaskIds.length > 0) {
              await Promise.all(
                localState.completedTaskIds.map((tid) =>
                  toggleTaskCompletionInDb(snapshot.userId, tid, true)
                )
              );
            }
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
            extractedSkills:
              snapshot.extractedSkills.length > 0
                ? snapshot.extractedSkills
                : get().extractedSkills,
            assessmentCompleted: snapshot.assessmentCompleted,
            ratings: resolvedRatings,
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

      completeAssessment: (answers?: Record<string, number>) => {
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
          void syncProfileFields(userId, { assessment_completed: true });
          void recordAssessmentAttemptInDb(
            userId,
            roleId,
            readiness.readinessScore,
            calibration.calibrationScore,
            mergedAnswers
          );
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
