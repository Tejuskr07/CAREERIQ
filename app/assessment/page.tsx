"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { SkillSlider } from "@/components/ui/SkillSlider";
import { useStudentStore } from "@/store/useStudent";
import { createClient } from "@/lib/supabase/client";
import {
  CheckCircle2,
  Clock,
  ArrowRight,
  HelpCircle,
  Award,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";

interface Question {
  id: string;
  skillId: string;
  skillName: string;
  question: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const SAMPLE_QUESTIONS: Question[] = [
  {
    id: "q-sql-1",
    skillId: "sql",
    skillName: "SQL & Relational Databases",
    question: "Which SQL window function assigns consecutive ranks without skipping numbers in case of duplicate values?",
    options: ["RANK()", "ROW_NUMBER()", "DENSE_RANK()", "NTILE(4)"],
    correctIndex: 2,
    explanation: "DENSE_RANK() assigns consecutive rankings without gaps when ties occur, unlike RANK() which leaves gaps.",
  },
  {
    id: "q-py-1",
    skillId: "python",
    skillName: "Python for Data Analysis",
    question: "In Pandas, which operation efficiently handles grouped multi-column aggregations without intermediate slow Python loops?",
    codeSnippet: "df.groupby(['dept', 'year']).agg({'salary': ['mean', 'median'], 'bonus': 'sum'})",
    options: ["df.apply() with lambda", "df.groupby().agg() vectorized matrix", "Iterating via df.iterrows()", "Nested python list comprehensions"],
    correctIndex: 1,
    explanation: "Vectorized .agg() leverages C-level NumPy optimizations without row iteration bottlenecks.",
  },
  {
    id: "q-viz-1",
    skillId: "data-viz",
    skillName: "Data Visualization",
    question: "When visualizing the distribution and skewness of a continuous variable across 4 categories, which chart is most appropriate?",
    options: ["Pie chart", "Stacked 100% bar chart", "Box & Whisker plot", "Dual-axis radar"],
    correctIndex: 2,
    explanation: "Box & Whisker plots explicitly expose quartiles, median, interquartile ranges (IQR), and outliers.",
  },
  {
    id: "q-stat-1",
    skillId: "statistics",
    skillName: "Business Statistics",
    question: "If an A/B test results in a p-value of 0.03 at an alpha threshold of 0.05, what is the correct statistical conclusion?",
    options: [
      "Accept the null hypothesis (no difference)",
      "Reject the null hypothesis; the observed effect is statistically significant",
      "The test is inconclusive and power was 0",
      "The sample size was invalid",
    ],
    correctIndex: 1,
    explanation: "When p < alpha, we reject the null hypothesis in favor of the alternative hypothesis.",
  },
];

export default function AssessmentPage() {
  const router = useRouter();
  const {
    getCurrentRole,
    getReadiness,
    getCalibration,
    ratings,
    setSelfRating,
    setMeasuredRatingsBatch,
    completeAssessment,
  } = useStudentStore();

  const currentRole = getCurrentRole();

  // Assessment flow stages: "self-rate" -> "quiz" -> "results"
  const [stage, setStage] = useState<"self-rate" | "quiz" | "results">("self-rate");

  // Quiz state
  const [questions, setQuestions] = useState<Question[]>(SAMPLE_QUESTIONS);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [timerSeconds, setTimerSeconds] = useState(180);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const loadQuestions = async () => {
      const roleSkillIds = currentRole.skills.map((s) => s.id);
      const supabase = createClient();
      const { data } = await supabase
        .from("diagnostic_questions")
        .select("*")
        .in("skill_id", roleSkillIds);
      if (data && data.length > 0) {
        setQuestions(
          data.map((q) => ({
            id: q.id,
            skillId: q.skill_id,
            skillName: q.skill_name,
            question: q.question,
            codeSnippet: q.code_snippet ?? undefined,
            options: Array.isArray(q.options)
              ? q.options.filter((o): o is string => typeof o === "string")
              : [],
            correctIndex: q.correct_index,
            explanation: q.explanation,
          }))
        );
        setCurrentQuestionIndex(0);
      }
    };
    void loadQuestions();
  }, [currentRole]);

  const currentQuestion = questions[currentQuestionIndex] ?? SAMPLE_QUESTIONS[0];

  const handleSelectOption = (index: number) => {
    setSelectedAnswers({
      ...selectedAnswers,
      [currentQuestion.id]: index,
    });
  };

  const submitQuiz = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    // Aggregate performance per skill across all quiz questions
    const perSkillStats: Record<string, { correct: number; total: number }> = {};
    for (const q of questions) {
      if (!perSkillStats[q.skillId]) {
        perSkillStats[q.skillId] = { correct: 0, total: 0 };
      }
      perSkillStats[q.skillId].total += 1;
      if (selectedAnswers[q.id] === q.correctIndex) {
        perSkillStats[q.skillId].correct += 1;
      }
    }

    const updatedRatings: Record<string, number> = {};
    for (const [skillId, stats] of Object.entries(perSkillStats)) {
      const currentMeasured = ratings[skillId]?.measured ?? 25;
      if (stats.correct === stats.total) {
        updatedRatings[skillId] = Math.min(100, Math.max(60, currentMeasured + 15));
      } else if (stats.correct > 0) {
        updatedRatings[skillId] = Math.min(100, currentMeasured + 5);
      } else {
        updatedRatings[skillId] = Math.max(20, currentMeasured - 10);
      }
    }

    await setMeasuredRatingsBatch(updatedRatings);
    await completeAssessment(selectedAnswers);
    setIsSubmitting(false);
    setStage("results");
  };

  useEffect(() => {
    if (stage !== "quiz") return;
    if (timerSeconds <= 0) {
      void submitQuiz();
      return;
    }
    const id = setInterval(() => {
      setTimerSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, timerSeconds]);

  const handleStartQuiz = () => {
    setSelectedAnswers({});
    setCurrentQuestionIndex(0);
    setTimerSeconds(Math.max(90, questions.length * 45));
    setStage("quiz");
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      void submitQuiz();
    }
  };

  const formatClock = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  const correctCount = questions.filter(
    (q) => selectedAnswers[q.id] === q.correctIndex
  ).length;
  const latestReadiness = getReadiness();
  const latestCalibration = getCalibration();

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Progress Stepper Banner */}
        <div className="p-4 bg-white rounded-2xl border border-border flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold font-mono ${
                stage === "self-rate" ? "bg-primary text-white" : "bg-teal text-white"
              }`}
            >
              1
            </span>
            <span className={stage === "self-rate" ? "font-bold text-ink-900" : "text-ink-500"}>
              Self-Rate Competencies
            </span>
          </div>

          <div className="h-0.5 w-12 bg-slate-200" />

          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold font-mono ${
                stage === "quiz"
                  ? "bg-primary text-white"
                  : stage === "results"
                  ? "bg-teal text-white"
                  : "bg-slate-200 text-ink-500"
              }`}
            >
              2
            </span>
            <span className={stage === "quiz" ? "font-bold text-ink-900" : "text-ink-500"}>
              Objective Quiz Runner
            </span>
          </div>

          <div className="h-0.5 w-12 bg-slate-200" />

          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center font-bold font-mono ${
                stage === "results" ? "bg-primary text-white" : "bg-slate-200 text-ink-500"
              }`}
            >
              3
            </span>
            <span className={stage === "results" ? "font-bold text-ink-900" : "text-ink-500"}>
              Calibration &amp; Gaps
            </span>
          </div>
        </div>

        {/* STAGE 1: Self-Rate Sliders */}
        {stage === "self-rate" && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-2">
              <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                Step 1 of 2: Subjective Calibration
              </span>
              <h2 className="font-heading font-bold text-2xl text-ink-900">
                Rate your perceived mastery in each skill
              </h2>
              <p className="text-xs text-ink-500 leading-relaxed">
                Before the diagnostic quiz validates your capability, honestly estimate your proficiency from 0 to 100. This data enables Slide 10 confidence calibration (identifying overconfidence vs imposter syndrome).
              </p>
            </div>

            <div className="space-y-4">
              {currentRole.skills.map((skill) => {
                const selfVal = ratings[skill.id]?.self ?? ratings[skill.id]?.measured ?? 50;
                return (
                  <SkillSlider
                    key={skill.id}
                    label={skill.name}
                    category={skill.category}
                    weight={skill.weight}
                    requiredLevel={skill.requiredLevel}
                    value={selfVal}
                    onChange={(val) => setSelfRating(skill.id, val)}
                  />
                );
              })}
            </div>

            <div className="flex justify-end pt-4">
              <button
                type="button"
                onClick={handleStartQuiz}
                className="px-6 py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-sm hover:bg-primary-dark transition-all flex items-center gap-2"
              >
                <span>Proceed to Objective Quiz</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STAGE 2: Quiz Runner */}
        {stage === "quiz" && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-border shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                  Diagnostic Quiz Question {currentQuestionIndex + 1} of {questions.length}
                </span>
                <h3 className="font-heading font-bold text-base text-ink-900 mt-1">
                  Topic: {currentQuestion.skillName}
                </h3>
              </div>

              <div
                className={`flex items-center gap-2 text-xs font-mono font-semibold px-3 py-1.5 rounded-xl border ${
                  timerSeconds <= 30
                    ? "text-coral bg-red-50 border-red-200"
                    : "text-amber-700 bg-amber-50 border-amber-200"
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatClock(timerSeconds)}</span>
              </div>
            </div>

            {/* Question Card */}
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-border shadow-sm space-y-6">
              <h2 className="font-heading font-semibold text-lg text-ink-900 leading-snug">
                {currentQuestion.question}
              </h2>

              {currentQuestion.codeSnippet && (
                <div className="p-4 rounded-xl bg-ink-900 text-teal-300 font-mono text-xs overflow-x-auto">
                  <code>{currentQuestion.codeSnippet}</code>
                </div>
              )}

              {/* Options */}
              <div className="space-y-3">
                {currentQuestion.options.map((opt, optIdx) => {
                  const isSelected = selectedAnswers[currentQuestion.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(optIdx)}
                      className={`w-full p-4 rounded-2xl text-left text-sm font-medium border transition-all flex items-center justify-between ${
                        isSelected
                          ? "border-primary bg-primary-soft text-primary-dark ring-2 ring-primary/20 font-semibold"
                          : "border-border hover:bg-slate-50 text-ink-700"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono text-xs ${
                            isSelected ? "bg-primary text-white" : "bg-slate-100 text-ink-500"
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </div>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-primary" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100 gap-2">
                <div className="flex items-center gap-3">
                  {currentQuestionIndex > 0 && (
                    <button
                      type="button"
                      onClick={() => setCurrentQuestionIndex((i) => Math.max(0, i - 1))}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-ink-700 text-xs font-semibold hover:bg-slate-200 transition-colors"
                    >
                      Previous
                    </button>
                  )}
                  <span className="text-xs text-ink-500">
                    {Object.keys(selectedAnswers).length} of {questions.length} answered
                  </span>
                </div>

                <button
                  type="button"
                  disabled={selectedAnswers[currentQuestion.id] === undefined || isSubmitting}
                  onClick={handleNextQuestion}
                  className="px-6 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold disabled:opacity-40 disabled:pointer-events-none hover:bg-primary-dark transition-all flex items-center gap-1.5"
                >
                  <span>
                    {isSubmitting
                      ? "Saving..."
                      : currentQuestionIndex < questions.length - 1
                      ? "Next Question"
                      : "Submit & Finish"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: Results Summary */}
        {stage === "results" && (
          <div className="space-y-6">
            <div className="bg-white p-8 rounded-3xl border border-border shadow-sm text-center space-y-6">
              <div className="w-16 h-16 rounded-full bg-teal-soft text-teal mx-auto flex items-center justify-center">
                <Award className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h2 className="font-heading font-extrabold text-2xl text-ink-900">
                  Diagnostic Assessment Complete!
                </h2>
                <p className="text-xs sm:text-sm text-ink-500 max-w-md mx-auto">
                  Your measured skill levels and confidence calibration profile have been saved to Supabase and the mathematical scoring engine.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 max-w-md mx-auto text-xs text-ink-700 text-left space-y-2">
                <div className="flex justify-between">
                  <span>Quiz Accuracy:</span>
                  <strong className="font-mono">
                    {correctCount}/{questions.length} correct
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Updated Readiness Score:</span>
                  <strong className="font-mono text-primary">{latestReadiness.readinessScore}%</strong>
                </div>
                <div className="flex justify-between">
                  <span>Confidence Calibration:</span>
                  <strong className="font-mono text-teal">{latestCalibration.calibrationScore}/100</strong>
                </div>
                <div className="flex justify-between">
                  <span>Benchmark Role:</span>
                  <strong className="font-mono">{currentRole.title}</strong>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <Link
                  href="/readiness"
                  className="px-6 py-3 rounded-xl bg-primary text-white font-semibold text-xs shadow-sm hover:bg-primary-dark transition-all flex items-center justify-center gap-1.5"
                >
                  <span>Inspect Gap Analysis Report</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/calibration"
                  className="px-6 py-3 rounded-xl bg-slate-100 text-ink-900 font-semibold text-xs hover:bg-slate-200 transition-all flex items-center justify-center gap-1.5"
                >
                  <span>Check Confidence Calibration</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setStage("self-rate")}
                  className="px-5 py-3 rounded-xl border border-border text-ink-700 font-semibold text-xs hover:bg-slate-50 transition-all flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retake</span>
                </button>
              </div>
            </div>

            {/* Per-question explanation breakdown */}
            <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-4">
              <h3 className="font-heading font-bold text-base text-ink-900">
                Question-by-Question Review
              </h3>
              <div className="space-y-3">
                {questions.map((q, idx) => {
                  const chosenIdx = selectedAnswers[q.id];
                  const isRight = chosenIdx === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                        isRight
                          ? "bg-teal-soft/30 border-teal-200"
                          : "bg-red-50/50 border-red-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink-900">
                          Q{idx + 1}. {q.skillName}
                        </span>
                        <span
                          className={`font-mono font-bold ${
                            isRight ? "text-teal" : "text-coral"
                          }`}
                        >
                          {isRight ? "Correct" : "Needs Review"}
                        </span>
                      </div>
                      <p className="text-ink-700">{q.question}</p>
                      <p className="text-ink-500">
                        Correct answer: <strong className="text-ink-900">{q.options[q.correctIndex]}</strong>
                      </p>
                      <p className="text-ink-600 italic">{q.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
