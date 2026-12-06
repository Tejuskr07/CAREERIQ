"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ClassHeatmap } from "@/components/charts/ClassHeatmap";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowRight,
  Clock,
  Sparkles,
} from "lucide-react";

interface CohortClassRow {
  id: string;
  name: string;
  total_enrolled: number;
  diagnostic_completed_count: number;
  avg_readiness: number;
  top_cohort_gap: string;
  top_cohort_gap_pct: number;
  overconfidence_share: number;
}

interface CohortSkillSnapshotRow {
  skill_name: string;
  critical_count: number;
  emerging_count: number;
  ready_count: number;
  overconfident_pct: number;
  blindspot_status: string;
}

const FALLBACK_CLASSES: CohortClassRow[] = [
  {
    id: "BCS506-A",
    name: "Section A · V Sem CSE (60 Students)",
    total_enrolled: 60,
    diagnostic_completed_count: 56,
    avg_readiness: 58.4,
    top_cohort_gap: "SQL Windowing",
    top_cohort_gap_pct: 42,
    overconfidence_share: 34,
  },
  {
    id: "BCS506-B",
    name: "Section B · V Sem CSE (58 Students)",
    total_enrolled: 58,
    diagnostic_completed_count: 52,
    avg_readiness: 61.8,
    top_cohort_gap: "Business Statistics",
    top_cohort_gap_pct: 36,
    overconfidence_share: 28,
  },
  {
    id: "BCS506-C",
    name: "Section C · V Sem CSE (62 Students)",
    total_enrolled: 62,
    diagnostic_completed_count: 57,
    avg_readiness: 55.2,
    top_cohort_gap: "System Design",
    top_cohort_gap_pct: 45,
    overconfidence_share: 39,
  },
];

export default function LecturerOverviewPage() {
  const [classes, setClasses] = useState<CohortClassRow[]>(FALLBACK_CLASSES);
  const [selectedClass, setSelectedClass] = useState("BCS506-A");
  const [snapshots, setSnapshots] = useState<CohortSkillSnapshotRow[]>([]);

  useEffect(() => {
    const loadClasses = async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("cohort_classes")
        .select("*")
        .order("id");
      if (data && data.length > 0) {
        setClasses(data);
      }
    };
    void loadClasses();
  }, []);

  useEffect(() => {
    const loadSnapshots = async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from("cohort_skill_snapshots")
        .select("*")
        .eq("class_id", selectedClass)
        .order("id");
      if (data) {
        setSnapshots(data);
      }
    };
    void loadSnapshots();
  }, [selectedClass]);

  const activeClass =
    classes.find((c) => c.id === selectedClass) ?? classes[0];

  const heatmapData =
    snapshots.length > 0
      ? snapshots.map((s) => {
          const total = Math.max(
            1,
            s.critical_count + s.emerging_count + s.ready_count
          );
          return {
            skill: s.skill_name,
            buckets: [
              {
                label: "Critical (<40%)",
                count: s.critical_count,
                percentage: Math.round((s.critical_count / total) * 100),
              },
              {
                label: "Emerging (40-70%)",
                count: s.emerging_count,
                percentage: Math.round((s.emerging_count / total) * 100),
              },
              {
                label: "Ready (70-100%)",
                count: s.ready_count,
                percentage: Math.round((s.ready_count / total) * 100),
              },
            ],
          };
        })
      : undefined;

  const overconfidenceItems =
    snapshots.length > 0
      ? [...snapshots]
          .sort((a, b) => b.overconfident_pct - a.overconfident_pct)
          .slice(0, 4)
          .map((s) => ({
            skill: s.skill_name,
            overPercent: s.overconfident_pct,
            status: s.blindspot_status,
          }))
      : [
          { skill: "SQL Window Functions", overPercent: 46, status: "Critical Blindspot" },
          { skill: "Business Statistics & Hypothesis Testing", overPercent: 38, status: "High Blindspot" },
          { skill: "Data Visualization & Dashboard Design", overPercent: 24, status: "Moderate" },
          { skill: "Python Analytics (Pandas Vectorization)", overPercent: 18, status: "Low Blindspot" },
        ];

  return (
    <div className="flex-1 bg-paper min-h-screen p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* Top Header with Class Picker */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-border shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Faculty Curriculum Intelligence
            </span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink-900 tracking-tight">
            Cohort Skill Gap Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-ink-500 mt-1">
            Aggregate student competency analytics, systemic overconfidence tracking, and automated lecture slot optimization.
          </p>
        </div>

        {/* Class switcher & Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-border bg-slate-50 text-xs font-semibold text-ink-900 focus:outline-none focus:ring-2 focus:ring-primary/20"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <Link
            href="/lecturer/plan"
            className="px-4 py-2.5 rounded-xl bg-ink-900 text-white text-xs font-semibold shadow-sm hover:bg-slate-800 transition-all flex items-center gap-1.5"
          >
            <Clock className="w-4 h-4" />
            <span>Lecture-Slot Planner</span>
          </Link>
        </div>
      </div>

      {/* KPI Row (Avg readiness, students, top gap, % overrating) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-border shadow-sm space-y-1">
          <span className="text-xs font-semibold text-ink-500 uppercase">
            Avg Cohort Readiness
          </span>
          <div className="font-mono font-bold text-3xl text-ink-900">
            {Number(activeClass.avg_readiness).toFixed(1)}%
          </div>
          <span className="text-[11px] font-mono text-teal block font-medium">
            +3.2% vs last assessment
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-border shadow-sm space-y-1">
          <span className="text-xs font-semibold text-ink-500 uppercase">
            Total Enrolled
          </span>
          <div className="font-mono font-bold text-3xl text-ink-900">
            {activeClass.total_enrolled} Students
          </div>
          <span className="text-[11px] text-ink-500 block">
            {activeClass.diagnostic_completed_count} completed Review 1 diagnostic
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-border shadow-sm space-y-1">
          <span className="text-xs font-semibold text-coral uppercase">
            Top Cohort Gap
          </span>
          <div className="font-mono font-bold text-2xl text-coral truncate">
            {activeClass.top_cohort_gap}
          </div>
          <span className="text-[11px] text-coral font-medium block">
            {activeClass.top_cohort_gap_pct}% cohort deficit below target
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-border shadow-sm space-y-1">
          <span className="text-xs font-semibold text-amber-700 uppercase">
            Overconfidence Share
          </span>
          <div className="font-mono font-bold text-3xl text-amber-600">
            {activeClass.overconfidence_share}%
          </div>
          <span className="text-[11px] text-amber-700 font-medium block">
            Overestimated ability by &gt;15 pts
          </span>
        </div>
      </div>

      {/* "Teach This Next" Recommendation Card */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-primary-soft to-indigo-50 border border-primary/20 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>Automated Faculty Recommendation</span>
          </div>
          <span className="text-[10px] font-mono text-primary font-bold bg-white px-2 py-0.5 rounded border border-primary/20">
            Slide 8 Greedy Efficiency: 0.420
          </span>
        </div>

        <h3 className="font-heading font-extrabold text-xl text-ink-900">
          Teach This Next: {activeClass.top_cohort_gap} Remediation Lab
        </h3>

        <p className="text-xs sm:text-sm text-ink-700 leading-relaxed max-w-4xl">
          Addressing {activeClass.top_cohort_gap} in a single 30-minute interactive lab slot delivers the highest aggregate gain for Section {selectedClass}, resolving the core bottleneck across {activeClass.total_enrolled} enrolled students.
        </p>

        <div className="pt-2 flex items-center gap-3">
          <Link
            href="/lecturer/plan"
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark transition-all flex items-center gap-1.5 shadow-sm"
          >
            <span>Generate 30-Min Lesson Outline</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href={`/lecturer/class/${selectedClass}`}
            className="px-4 py-2 rounded-xl bg-white border border-border text-xs font-semibold text-ink-700 hover:bg-slate-50 transition-all"
          >
            Student Roster Drilldown
          </Link>
        </div>
      </div>

      {/* Cohort Skill Heatmap */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-border shadow-sm space-y-4">
        <div>
          <h3 className="font-heading font-bold text-base text-ink-900">
            Cohort Competency Distribution Heatmap
          </h3>
          <p className="text-xs text-ink-500">
            Student distribution across proficiency buckets: Critical (&lt;40%), Emerging (40–70%), and Ready (&gt;70%)
          </p>
        </div>

        <ClassHeatmap data={heatmapData} totalStudents={activeClass.total_enrolled} />
      </div>

      {/* Overrating Share Per Skill (Slide 10) */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-border shadow-sm space-y-4">
        <div>
          <h3 className="font-heading font-bold text-base text-ink-900">
            Systemic Overconfidence Share per Skill (Slide 10)
          </h3>
          <p className="text-xs text-ink-500">
            Percentage of class whose self-rating exceeded actual diagnostic quiz scores by &gt;15 points
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {overconfidenceItems.map((item, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-paper border border-border flex items-center justify-between">
              <div>
                <strong className="text-xs font-bold text-ink-900 block">{item.skill}</strong>
                <span className="text-[11px] text-ink-500">{item.status}</span>
              </div>
              <div className="text-right">
                <span className="font-mono font-bold text-sm text-coral">{item.overPercent}%</span>
                <span className="text-[10px] text-ink-500 block">of class</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
