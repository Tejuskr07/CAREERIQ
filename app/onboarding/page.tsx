"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStudentStore } from "@/store/useStudent";
import { SkillChip } from "@/components/ui/SkillChip";
import { extractTextFromResumeFile, parseResumeSkills } from "@/lib/resume-parser";
import {
  Upload,
  FileText,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ClipboardCheck,
} from "lucide-react";

const SAMPLE_RESUME =
  "Computer Science undergraduate proficient in Python (Pandas, NumPy), SQL (PostgreSQL window functions & CTEs), Tableau data visualization, Git & GitHub, and statistical hypothesis testing.";

export default function OnboardingPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    isHydrated,
    getAllRoles,
    selectedRoleId,
    setSelectedRole,
    customResumeText,
    extractedSkills,
    classBudgetMinutes,
    selfStudyBudgetMinutes,
    assessmentCompleted,
    completeOnboarding,
  } = useStudentStore();

  const allRoles = getAllRoles();

  // Onboarding Step: 1 (Pick Role), 2 (Resume upload / extract), 3 (Skill chips), 4 (Time Budget)
  const [step, setStep] = useState<number>(1);
  const [chosenRoleId, setChosenRoleId] = useState<string>(selectedRoleId);
  const [resumeText, setResumeText] = useState<string>(customResumeText);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileWarning, setFileWarning] = useState<string | null>(null);

  const [skillsList, setSkillsList] = useState<string[]>(extractedSkills);
  const [matchedLevels, setMatchedLevels] = useState<Record<string, number>>({});
  const [newSkillInput, setNewSkillInput] = useState("");
  const [classMin, setClassMin] = useState(classBudgetMinutes);
  const [selfMin, setSelfMin] = useState(selfStudyBudgetMinutes);

  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync local form state once Supabase hydration completes
  useEffect(() => {
    if (!isHydrated) return;
    setChosenRoleId(selectedRoleId);
    if (customResumeText) {
      setResumeText(customResumeText);
      const parsed = parseResumeSkills(customResumeText);
      setMatchedLevels(parsed.matchedSkillLevels);
    }
    if (extractedSkills.length > 0) {
      setSkillsList(extractedSkills);
    }
    setClassMin(classBudgetMinutes);
    setSelfMin(selfStudyBudgetMinutes);
  }, [
    isHydrated,
    selectedRoleId,
    customResumeText,
    extractedSkills,
    classBudgetMinutes,
    selfStudyBudgetMinutes,
  ]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setFileWarning(null);
    setUploadedFileName(file.name);

    const { text, warning } = await extractTextFromResumeFile(file);
    if (warning) {
      setFileWarning(warning);
    }
    if (text) {
      setResumeText(text);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    await handleFileSelected(file);
  };

  const handleExtractResume = () => {
    setErrorMsg(null);
    if (!resumeText.trim()) {
      setErrorMsg("Please paste your resume text or upload a .txt/.md resume file before extracting skills.");
      return;
    }

    setIsExtracting(true);
    const parsed = parseResumeSkills(resumeText);
    setMatchedLevels(parsed.matchedSkillLevels);

    // Merge newly extracted labels with any custom skills already added
    const merged = Array.from(new Set([...parsed.extractedLabels]));
    setSkillsList(merged);
    setIsExtracting(false);
    setStep(3);
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSkillInput.trim();
    if (!trimmed) return;

    if (!skillsList.includes(trimmed)) {
      setSkillsList([...skillsList, trimmed]);
      const parsed = parseResumeSkills(trimmed);
      if (Object.keys(parsed.matchedSkillLevels).length > 0) {
        setMatchedLevels((prev) => ({
          ...prev,
          ...parsed.matchedSkillLevels,
        }));
      }
    }
    setNewSkillInput("");
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkillsList(skillsList.filter((s) => s !== skillToRemove));
  };

  const handleFinishOnboarding = async (destination: "/assessment" | "/dashboard") => {
    setErrorMsg(null);
    setIsSaving(true);

    // Also include any matched skills inferred from manually confirmed labels
    const labelsParsed = parseResumeSkills(skillsList.join(", "));
    const combinedLevels = {
      ...labelsParsed.matchedSkillLevels,
      ...matchedLevels,
    };

    const result = await completeOnboarding({
      selectedRoleId: chosenRoleId,
      resumeText: resumeText.trim(),
      extractedSkills: skillsList,
      matchedSkillLevels: combinedLevels,
      classBudgetMinutes: classMin,
      selfStudyBudgetMinutes: selfMin,
    });

    setIsSaving(false);
    if (!result.ok) {
      setErrorMsg(result.error || "Failed to save onboarding settings. Please try again.");
      return;
    }

    router.push(destination);
    router.refresh();
  };

  const chosenRole = allRoles.find((r) => r.id === chosenRoleId) ?? allRoles[0];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8 w-full">
      {/* Header & Stepper */}
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-3">
          <span className="text-xs font-semibold text-primary uppercase tracking-wider">
            Student Diagnostic Setup
          </span>
          <span className="text-slate-300">·</span>
          <Link href="/dashboard" className="text-xs font-medium text-ink-500 hover:text-primary">
            Skip to Dashboard
          </Link>
        </div>
        <h1 className="font-heading font-extrabold text-3xl text-ink-900 tracking-tight">
          Welcome to CareerIQ Onboarding
        </h1>
        <p className="text-xs sm:text-sm text-ink-500">
          Step {step} of 4: Setup your career target, parse your background, and configure study minutes.
        </p>

        {/* Stepper bar */}
        <div className="flex items-center justify-center gap-2 max-w-xs mx-auto pt-4">
          {[1, 2, 3, 4].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => s < step && setStep(s)}
              aria-label={`Step ${s}`}
              className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                s <= step ? "bg-primary" : "bg-slate-200"
              } ${s < step ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
            />
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-coral flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* STEP 1: Pick Role */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-2">
            <h2 className="font-heading font-bold text-xl text-ink-900">
              1. Select Your Target Career Pathway
            </h2>
            <p className="text-xs text-ink-500">
              Pick the industry occupation standard you aim to benchmark against.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {allRoles.map((role) => {
              const isSelected = role.id === chosenRoleId;
              return (
                <div
                  key={role.id}
                  onClick={() => {
                    setChosenRoleId(role.id);
                    setSelectedRole(role.id);
                  }}
                  className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? "border-primary bg-primary-soft/30 ring-2 ring-primary/20 shadow-sm"
                      : "border-border bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-semibold text-primary uppercase">
                      {role.category}
                    </span>
                    {isSelected && (
                      <span className="text-xs text-primary font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Selected
                      </span>
                    )}
                  </div>
                  <h3 className="font-heading font-bold text-base text-ink-900">{role.title}</h3>
                  <p className="text-xs text-ink-500 line-clamp-2 mt-1 mb-3">
                    {role.description}
                  </p>
                  <div className="text-[11px] text-ink-500 font-mono">
                    {role.skills.length} core competency benchmarks · O*NET {role.onetCode}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-4">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStep(2);
              }}
              className="px-6 py-3 rounded-xl bg-primary text-white font-semibold text-xs shadow-sm hover:bg-primary-dark transition-all flex items-center gap-1.5"
            >
              <span>Continue to Resume Parsing</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Resume Dropzone & Parser */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-heading font-bold text-xl text-ink-900">
                2. Upload or Paste Your Resume
              </h2>
              <p className="text-xs text-ink-500">
                Parses technical skills and maps them to CareerIQ&apos;s competency benchmarks for {chosenRole?.title}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setResumeText(SAMPLE_RESUME);
                setFileWarning(null);
                setErrorMsg(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-ink-700 shrink-0 self-start sm:self-auto"
            >
              Fill Sample Resume
            </button>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.csv,.json,.pdf,.docx"
              onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              className="hidden"
            />

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => void handleDrop(e)}
              className={`border-2 border-dashed rounded-2xl p-6 text-center space-y-2 cursor-pointer transition-colors ${
                isDragging
                  ? "border-primary bg-primary-soft/30"
                  : "border-slate-200 hover:border-primary/50 hover:bg-slate-50/50"
              }`}
            >
              <Upload className="w-8 h-8 text-primary mx-auto" />
              <p className="text-xs font-semibold text-ink-900">
                {uploadedFileName
                  ? `Loaded file: ${uploadedFileName}`
                  : "Click to browse or drag and drop your resume (.txt, .md, .pdf)"}
              </p>
              <p className="text-[11px] text-ink-500">
                Plain-text / Markdown files load directly; or paste your resume text below
              </p>
            </div>

            {fileWarning && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{fileWarning}</span>
              </div>
            )}

            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={6}
              placeholder="Paste your resume, skills list, or project experience here (e.g. Python, PostgreSQL, React, Docker, AWS, Statistics)..."
              className="w-full p-4 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 font-sans"
            />
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setStep(1);
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-ink-500 hover:text-ink-900 flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep(3);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-ink-600 hover:bg-slate-100"
              >
                Skip to Manual Skills
              </button>
              <button
                type="button"
                disabled={isExtracting}
                onClick={handleExtractResume}
                className="px-6 py-3 rounded-xl bg-primary text-white font-semibold text-xs shadow-sm hover:bg-primary-dark disabled:opacity-60 transition-all flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isExtracting ? "Extracting Skills..." : "Extract Technical Skills"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: Confirm Skills */}
      {step === 3 && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-2">
            <h2 className="font-heading font-bold text-xl text-ink-900">
              3. Confirm Extracted Skills
            </h2>
            <p className="text-xs text-ink-500">
              Review, remove, or add your technical competencies before setting your study time budget.
            </p>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-4">
            {skillsList.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {skillsList.map((skill) => (
                  <SkillChip
                    key={skill}
                    label={skill}
                    onRemove={() => handleRemoveSkill(skill)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-500 italic">
                No recognized keywords extracted yet. Add your skills below (e.g. SQL, Python, React, Docker, AWS).
              </p>
            )}

            <form onSubmit={handleAddSkill} className="flex gap-2 pt-2">
              <input
                type="text"
                placeholder="Add skill (e.g. SQL, Python, React, Docker, Rust)..."
                value={newSkillInput}
                onChange={(e) => setNewSkillInput(e.target.value)}
                className="flex-1 px-4 py-2 rounded-xl border border-border text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-100 text-ink-900 text-xs font-semibold hover:bg-slate-200"
              >
                Add
              </button>
            </form>

            {Object.keys(matchedLevels).length > 0 && (
              <div className="pt-3 border-t border-slate-100 text-[11px] text-teal font-medium">
                Mapped {Object.keys(matchedLevels).length} competency baseline(s) to the CareerIQ scoring engine.
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-ink-500 hover:text-ink-900 flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>

            <button
              type="button"
              onClick={() => setStep(4)}
              className="px-6 py-3 rounded-xl bg-primary text-white font-semibold text-xs shadow-sm hover:bg-primary-dark transition-all flex items-center gap-1.5"
            >
              <span>Proceed to Time Budget</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Time Budget */}
      {step === 4 && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-2">
            <h2 className="font-heading font-bold text-xl text-ink-900">
              4. Configure Daily Time Budget
            </h2>
            <p className="text-xs text-ink-500">
              How much time can you realistically invest? Our greedy scheduler will fit tasks specifically to these limits.
            </p>
          </div>

          <div className="bg-white p-6 rounded-3xl border border-border shadow-sm space-y-6">
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-ink-900">Classroom &amp; Lab Minutes:</span>
                <span className="font-mono font-bold text-purple-700">{classMin} min</span>
              </div>
              <input
                type="range"
                min="0"
                max="90"
                step="15"
                value={classMin}
                onChange={(e) => setClassMin(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-purple-600"
              />
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-ink-900">Self-Study / Homework Minutes:</span>
                <span className="font-mono font-bold text-blue-700">{selfMin} min</span>
              </div>
              <input
                type="range"
                min="0"
                max="180"
                step="15"
                value={selfMin}
                onChange={(e) => setSelfMin(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            {/* Summary Preview */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div className="font-semibold text-ink-900">Onboarding Summary</div>
              <div className="text-ink-600">
                Target Pathway: <strong className="text-ink-900">{chosenRole?.title}</strong>
              </div>
              <div className="text-ink-600">
                Confirmed Skills: <strong className="text-ink-900">{skillsList.length}</strong>
              </div>
              <div className="text-ink-600">
                Daily Budget:{" "}
                <strong className="font-mono text-ink-900">
                  {classMin}m class + {selfMin}m self-study ({classMin + selfMin}m total)
                </strong>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setStep(3)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-ink-500 hover:text-ink-900 flex items-center gap-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleFinishOnboarding("/dashboard")}
                className="px-5 py-3 rounded-xl bg-white border border-border text-ink-900 font-semibold text-xs hover:bg-slate-50 disabled:opacity-60 transition-all flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                <span>Save &amp; Launch Dashboard</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  void handleFinishOnboarding(
                    assessmentCompleted ? "/dashboard" : "/assessment"
                  )
                }
                className="px-6 py-3 rounded-xl bg-primary text-white font-semibold text-xs shadow-sm hover:bg-primary-dark disabled:opacity-60 transition-all flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving to Supabase...</span>
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="w-4 h-4" />
                    <span>
                      {assessmentCompleted
                        ? "Complete Setup & Launch Dashboard"
                        : "Save & Start Diagnostic Quiz"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
