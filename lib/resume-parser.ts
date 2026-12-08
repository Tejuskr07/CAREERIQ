export interface SkillMatcher {
  skillId: string;
  label: string;
  patterns: RegExp[];
}

export interface ParsedResumeResult {
  extractedLabels: string[];
  matchedSkillLevels: Record<string, number>;
}

const CORE_SKILL_MATCHERS: SkillMatcher[] = [
  {
    skillId: "sql",
    label: "SQL & Relational Databases",
    patterns: [
      /\bsql\b/i,
      /\bpostgres(?:ql)?\b/i,
      /\bmysql\b/i,
      /\bsqlite\b/i,
      /\brelational\s+database/i,
      /\bwindow\s+functions?\b/i,
      /\bcte\b/i,
    ],
  },
  {
    skillId: "python",
    label: "Python Programming & Data Analysis",
    patterns: [
      /\bpython\b/i,
      /\bpandas\b/i,
      /\bnumpy\b/i,
      /\bscipy\b/i,
      /\bjupyter\b/i,
    ],
  },
  {
    skillId: "data-viz",
    label: "Data Visualization (Tableau / Power BI)",
    patterns: [
      /\btableau\b/i,
      /\bpower\s?bi\b/i,
      /\bdata\s+visualization\b/i,
      /\bmatplotlib\b/i,
      /\bseaborn\b/i,
      /\bplotly\b/i,
      /\blooker\b/i,
    ],
  },
  {
    skillId: "statistics",
    label: "Statistics & Hypothesis Testing",
    patterns: [
      /\bstatistics\b/i,
      /\bhypothesis\s+test/i,
      /\ba\/b\s+test/i,
      /\bprobability\b/i,
      /\bregression\b/i,
      /\bp-value\b/i,
    ],
  },
  {
    skillId: "frontend-dev",
    label: "TypeScript & React / Next.js",
    patterns: [
      /\breact(?:\.js)?\b/i,
      /\bnext\.?js\b/i,
      /\btypescript\b/i,
      /\bjavascript\b/i,
      /\btailwind/i,
      /\bfrontend\b/i,
      /\bhtml5?\b/i,
      /\bcss3?\b/i,
    ],
  },
  {
    skillId: "backend-apis",
    label: "REST & GraphQL API Design",
    patterns: [
      /\bnode\.?js\b/i,
      /\bexpress(?:\.js)?\b/i,
      /\bfastapi\b/i,
      /\bdjango\b/i,
      /\bflask\b/i,
      /\bgraphql\b/i,
      /\brest\s*(?:api|ful)\b/i,
      /\bbackend\b/i,
      /\bspring\s*boot\b/i,
    ],
  },
  {
    skillId: "system-design",
    label: "System Design & Scalability",
    patterns: [
      /\bsystem\s+design\b/i,
      /\bsystem\s+architecture\b/i,
      /\bmicroservices?\b/i,
      /\bredis\b/i,
      /\bkafka\b/i,
      /\bload\s+balanc/i,
      /\bdistributed\s+systems?\b/i,
      /\bscalability\b/i,
    ],
  },
  {
    skillId: "docker-k8s",
    label: "Docker & Kubernetes",
    patterns: [
      /\bdocker\b/i,
      /\bkubernetes\b/i,
      /\bk8s\b/i,
      /\bhelm\b/i,
      /\bcontainer(?:ization|s)?\b/i,
    ],
  },
  {
    skillId: "cloud-aws",
    label: "Cloud Platforms (AWS / GCP / Azure)",
    patterns: [
      /\baws\b/i,
      /\bamazon\s+web\s+services\b/i,
      /\bgcp\b/i,
      /\bgoogle\s+cloud\b/i,
      /\bazure\b/i,
      /\bec2\b/i,
      /\bs3\b/i,
      /\bterraform\b/i,
    ],
  },
  {
    skillId: "cicd",
    label: "CI/CD & GitOps Automation",
    patterns: [
      /\bci\/cd\b/i,
      /\bcicd\b/i,
      /\bgithub\s+actions\b/i,
      /\bjenkins\b/i,
      /\bgitlab\s+ci\b/i,
      /\bgitops\b/i,
      /\bargocd\b/i,
    ],
  },
  {
    skillId: "linux-shell",
    label: "Linux & Bash Scripting",
    patterns: [
      /\blinux\b/i,
      /\bbash\b/i,
      /\bshell\s+script/i,
      /\bubuntu\b/i,
      /\bunix\b/i,
      /\bsystemd\b/i,
    ],
  },
  {
    skillId: "network-sec",
    label: "Network Security & Protocols",
    patterns: [
      /\bnetwork\s+security\b/i,
      /\btls\b/i,
      /\bssl\b/i,
      /\bfirewall\b/i,
      /\bwireshark\b/i,
      /\btcp\/ip\b/i,
      /\bvpn\b/i,
    ],
  },
  {
    skillId: "threat-analysis",
    label: "Vulnerability Assessment & AppSec",
    patterns: [
      /\bpen(?:etration)?\s*test/i,
      /\bvulnerability\b/i,
      /\bowasp\b/i,
      /\bnmap\b/i,
      /\bburp\s*suite\b/i,
      /\bsql\s+injection\b/i,
      /\bappsec\b/i,
    ],
  },
  {
    skillId: "incident-response",
    label: "SIEM & Incident Response",
    patterns: [
      /\bsiem\b/i,
      /\bsplunk\b/i,
      /\bincident\s+response\b/i,
      /\bforensics\b/i,
      /\bsoc\b/i,
      /\bthreat\s+hunting\b/i,
    ],
  },
  {
    skillId: "ml-theory",
    label: "Machine Learning & Deep Learning",
    patterns: [
      /\bmachine\s+learning\b/i,
      /\bdeep\s+learning\b/i,
      /\bpytorch\b/i,
      /\btensorflow\b/i,
      /\bscikit-?learn\b/i,
      /\bsklearn\b/i,
      /\bneural\s+network/i,
      /\bnlp\b/i,
    ],
  },
  {
    skillId: "mlops",
    label: "Model Deployment & MLOps",
    patterns: [
      /\bmlops\b/i,
      /\bmlflow\b/i,
      /\bmodel\s+deployment\b/i,
      /\bfeature\s+store\b/i,
      /\bdata\s+drift\b/i,
      /\bkubeflow\b/i,
    ],
  },
];

const EXTRA_TOOL_MATCHERS: { label: string; pattern: RegExp }[] = [
  { label: "Git & GitHub", pattern: /\bgit(?:hub|lab)?\b/i },
  { label: "Java", pattern: /\bjava\b/i },
  { label: "C++", pattern: /\bc\+\+\b/i },
  { label: "Go (Golang)", pattern: /\bgolang\b/i },
  { label: "Rust", pattern: /\brust\b/i },
  { label: "MongoDB", pattern: /\bmongodb\b/i },
  { label: "Exploratory Data Analysis", pattern: /\bexploratory\s+data\s+analysis|\beda\b/i },
  { label: "Agile / Scrum", pattern: /\bagile\b|\bscrum\b/i },
];

const PROFICIENCY_BOOST_PATTERN =
  /\b(proficient|experienced|expert|production|architected|led|built|deployed)\b/i;

/**
 * Deterministically parses raw resume/profile text into human-readable skill labels
 * and conservative baseline ratings (0-100) for matched platform skill IDs.
 */
export function parseResumeSkills(rawText: string): ParsedResumeResult {
  const text = rawText.trim();
  if (!text) {
    return { extractedLabels: [], matchedSkillLevels: {} };
  }

  const extractedLabels: string[] = [];
  const matchedSkillLevels: Record<string, number> = {};
  const hasStrongSignal = PROFICIENCY_BOOST_PATTERN.test(text);

  for (const matcher of CORE_SKILL_MATCHERS) {
    let hitCount = 0;
    for (const pattern of matcher.patterns) {
      if (pattern.test(text)) {
        hitCount += 1;
      }
    }

    if (hitCount > 0) {
      extractedLabels.push(matcher.label);
      // Conservative baseline: 40 for 1 match, 50 for 2, 60 for 3+, +5 with proficiency wording
      const base = hitCount >= 3 ? 60 : hitCount === 2 ? 50 : 40;
      matchedSkillLevels[matcher.skillId] = Math.min(70, base + (hasStrongSignal ? 5 : 0));
    }
  }

  for (const extra of EXTRA_TOOL_MATCHERS) {
    if (extra.pattern.test(text) && !extractedLabels.includes(extra.label)) {
      extractedLabels.push(extra.label);
    }
  }

  return { extractedLabels, matchedSkillLevels };
}

/**
 * Extracts readable text from uploaded plain-text files (.txt, .md, .csv, .json)
 * and attempts lightweight text-run extraction for uncompressed PDF/DOCX uploads.
 */
export async function extractTextFromResumeFile(file: File): Promise<{
  text: string;
  warning?: string;
}> {
  const lowerName = file.name.toLowerCase();

  if (
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".csv") ||
    lowerName.endsWith(".json") ||
    file.type.startsWith("text/")
  ) {
    const content = await file.text();
    return { text: content.trim() };
  }

  // Fallback for PDF / DOCX: pull printable text runs; warn if binary/compressed
  const buffer = await file.arrayBuffer();
  const decoded = new TextDecoder("latin1").decode(buffer);

  // Extract PDF literal text operators `(text) Tj` / `TJ` if present, otherwise printable ASCII words
  const pdfLiteralMatches = Array.from(decoded.matchAll(/\(([^()\\]{3,120})\)/g))
    .map((m) => m[1])
    .filter((chunk) => /[a-zA-Z]{2,}/.test(chunk));

  const candidateText =
    pdfLiteralMatches.length >= 5
      ? pdfLiteralMatches.join(" ")
      : (decoded.match(/[A-Za-z0-9][A-Za-z0-9+#./,\-\s]{4,}/g) ?? []).join(" ");

  const cleaned = candidateText.replace(/\s+/g, " ").trim();
  if (cleaned.length < 30 || lowerName.endsWith(".docx")) {
    return {
      text: "",
      warning:
        "Could not cleanly extract text from this binary/compressed file in the browser. Please paste your resume text below or upload a .txt / .md export.",
    };
  }

  return {
    text: cleaned.slice(0, 8000),
    warning:
      "Extracted raw text from file. Please verify the text below before extracting skills.",
  };
}
