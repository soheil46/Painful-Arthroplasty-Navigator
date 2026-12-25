"use strict";

/* =========================================================
   PAINFUL ARTHROPLASTY NAVIGATOR
   PAN MVP v1
   AI-assisted design by Dr. Soheil Mehdipoor

   Session-based only.
   No localStorage, IndexedDB, database or external API.
   Clinical decision support, not an autonomous diagnosis.
========================================================= */

/* =========================
   1. DIAGNOSIS CATALOGUE
========================= */

const PAN_DIAGNOSES = {
  TKA: [
    "Periprosthetic joint infection (PJI)",
    "Aseptic loosening",
    "Instability",
    "Malalignment / malrotation",
    "Patellofemoral disorder",
    "Stiffness / arthrofibrosis",
    "Extensor mechanism failure",
    "Polyethylene wear / implant failure",
    "Periprosthetic fracture",
    "Soft tissue pain",
    "Neuropathic / referred pain",
    "Complex regional pain syndrome (CRPS)"
  ],
  THA: [
    "Periprosthetic joint infection (PJI)",
    "Aseptic loosening",
    "Instability / dislocation",
    "Bearing wear / osteolysis",
    "Trunnionosis / adverse local tissue reaction",
    "Iliopsoas impingement",
    "Greater trochanteric pain syndrome",
    "Abductor insufficiency",
    "Periprosthetic fracture",
    "Leg length / offset discrepancy",
    "Heterotopic ossification",
    "Neuropathic / referred spinal pain"
  ],
  TSA: [
    "Periprosthetic joint infection (PJI)",
    "Glenoid component loosening",
    "Humeral component loosening",
    "Rotator cuff failure",
    "Subscapularis failure",
    "Instability",
    "Component malposition",
    "Bearing wear / implant failure",
    "Periprosthetic fracture",
    "Stiffness",
    "Neurological / referred pain"
  ],
  RSA: [
    "Periprosthetic joint infection (PJI)",
    "Instability",
    "Acromial fracture",
    "Scapular spine fracture",
    "Baseplate loosening",
    "Humeral component loosening",
    "Scapular notching",
    "Deltoid dysfunction",
    "Axillary nerve dysfunction",
    "Impingement",
    "Periprosthetic fracture",
    "Polyethylene wear",
    "Neuropathic / referred pain"
  ]
};

/* =========================
   2. APPLICATION STATE
========================= */

const PAN_STATE = {
  joint: null,
  selectedDiagnoses: [],
  lastAnalysis: null,
  reportLanguage: "en",
  initialized: false
};

const PAN_JOINT_LABELS = {
  TKA: "Total Knee Arthroplasty",
  THA: "Total Hip Arthroplasty",
  TSA: "Total Shoulder Arthroplasty",
  RSA: "Reverse Shoulder Arthroplasty"
};

const PAN_TEXT = {
  en: {
    preliminary: "PRELIMINARY / INCOMPLETE ASSESSMENT",
    complete: "CLINICAL REVIEW AVAILABLE",
    warning: "This tool supports clinical reasoning. It does not establish a diagnosis or replace the surgeon's judgment.",
    support: "Supporting evidence",
    against: "Evidence against",
    missing: "Missing information",
    status: "Evidence interpretation",
    insufficient: "Insufficient information",
    documented: "Evidence documented, not diagnostic",
    conflicting: "Conflicting findings",
    againstSome: "Some evidence against, not excluded",
    noEvidence: "No specific evidence documented",
    alerts: "Clinical alerts",
    pji: "Preliminary PJI screening",
    next: "Suggested next steps for clinical consideration",
    treatment: "Treatment planning considerations",
    physician: "Surgeon's assessment",
    noData: "No data entered",
    notDiagnosis: "This is not a confirmed diagnosis.",
    noAutoRevision: "Revision surgery should not be recommended for pain alone without an identifiable and clinically concordant cause."
  },
  fa: {
    preliminary: "ارزیابی مقدماتی / اطلاعات ناکامل",
    complete: "اطلاعات برای بازبینی بالینی ثبت شده است",
    warning: "این ابزار صرفاً تصمیم‌یار است و جایگزین تشخیص و قضاوت جراح نیست.",
    support: "شواهد مؤید",
    against: "شواهد مخالف",
    missing: "اطلاعات مفقود",
    status: "تفسیر شواهد",
    insufficient: "اطلاعات ناکافی",
    documented: "شواهد ثبت شده، اما تشخیصی نیست",
    conflicting: "یافته‌های متعارض",
    againstSome: "برخی شواهد مخالف وجود دارد، اما تشخیص رد نشده است",
    noEvidence: "شواهد اختصاصی ثبت نشده است",
    alerts: "هشدارهای بالینی",
    pji: "غربالگری مقدماتی عفونت پروتز",
    next: "اقدامات بعدی قابل بررسی",
    treatment: "ملاحظات برنامه‌ریزی درمان",
    physician: "ارزیابی جراح",
    noData: "اطلاعاتی ثبت نشده است",
    notDiagnosis: "این نتیجه تشخیص قطعی محسوب نمی‌شود.",
    noAutoRevision: "صرف وجود درد، بدون علت قابل شناسایی و تطابق بالینی، مبنای کافی برای توصیه جراحی Revision نیست."
  }
};

/* =========================
   3. DOM UTILITIES
========================= */

function pan$(id) {
  return document.getElementById(id);
}

function panValue(id) {
  const el = pan$(id);
  return el ? String(el.value || "").trim() : "";
}

function panChecked(id) {
  const el = pan$(id);
  return !!(el && el.checked);
}

function panSetText(id, value) {
  const el = pan$(id);
  if (el) el.textContent = value == null ? "" : String(value);
}

function panEscape(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function panShow(id) {
  const el = pan$(id);
  if (!el) return;
  el.classList.remove("hidden");
  el.style.display = "";
  el.setAttribute("aria-hidden", "false");
}

function panHide(id) {
  const el = pan$(id);
  if (!el) return;
  el.classList.add("hidden");
  el.style.display = "none";
  el.setAttribute("aria-hidden", "true");
}

/* =========================
   4. JOINT SELECTION
========================= */

function panSelectJoint(joint) {
  if (!PAN_DIAGNOSES[joint]) return;

  if (PAN_STATE.joint === joint) {
    const currentPanel = pan$("assessmentPanel");
    if (currentPanel) currentPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  // A new joint starts a clean assessment; never carry findings across joints.
  if (PAN_STATE.joint && PAN_STATE.joint !== joint) panClearForm();

  PAN_STATE.joint = joint;
  PAN_STATE.selectedDiagnoses = [];
  PAN_STATE.lastAnalysis = null;

  document.querySelectorAll(".joint-card").forEach(card => {
    card.classList.toggle(
      "active",
      card.dataset.joint === joint
    );
  });

  panRenderDiagnosisOptions();
  panRenderJointModule();

  panShow("assessmentPanel");
  panHide("resultsPanel");

  const title = pan$("selectedJointTitle");
  if (title) title.textContent = PAN_JOINT_LABELS[joint];

  const panel = pan$("assessmentPanel");
  if (panel) {
    panel.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

function panRenderDiagnosisOptions() {
  const container = pan$("diagnosisOptions");
  if (!container || !PAN_STATE.joint) return;

  container.innerHTML = PAN_DIAGNOSES[PAN_STATE.joint]
    .map((diagnosis, index) => `
      <label class="pan-diagnosis-option">
        <input
          type="checkbox"
          name="panDiagnosis"
          value="${panEscape(diagnosis)}"
          id="panDiagnosis${index}"
        >
        <span>${panEscape(diagnosis)}</span>
      </label>
    `).join("");
}

function panGetSelectedDiagnoses() {
  const selected = Array.from(
    document.querySelectorAll('input[name="panDiagnosis"]:checked')
  ).map(el => el.value);

  return selected;
}

/* =========================
   5. STRUCTURED DATA MODULE
========================= */

const PAN_JOINT_MODULES = {

  TKA: {
    exam: [
      ["tka_rom", "Range of motion", "exam"],
      ["tka_effusion", "Effusion", "exam"],
      ["tka_warmth", "Warmth / erythema", "exam"],
      ["tka_extensor_lag", "Extensor lag", "exam"],
      ["tka_slr", "Straight leg raise", "exam"],
      ["tka_varus_valgus", "Varus / valgus stability", "exam"],
      ["tka_ap_stability", "Anteroposterior stability", "exam"],
      ["tka_patella", "Patellar tracking / tilt", "exam"],
      ["tka_pf_tenderness", "Patellofemoral tenderness / crepitus", "exam"],
      ["tka_focal_tenderness", "Focal soft tissue tenderness", "exam"],
      ["tka_neuro", "Neurological examination", "exam"],
      ["tka_crps", "Allodynia / temperature / skin changes", "exam"]
    ],
    imaging: [
      ["tka_xray", "AP / lateral / skyline radiographs", "imaging"],
      ["tka_long_leg", "Long-leg alignment radiograph", "imaging"],
      ["tka_loosening", "Progressive radiolucency / migration / subsidence", "imaging"],
      ["tka_osteolysis", "Osteolysis", "imaging"],
      ["tka_poly", "Polyethylene wear / implant breakage", "imaging"],
      ["tka_ct_rotation", "CT rotational profile", "imaging"],
      ["tka_fracture", "Periprosthetic fracture imaging", "imaging"]
    ]
  },

  THA: {
    exam: [
      ["tha_rom", "Hip range of motion", "exam"],
      ["tha_instability", "Instability / apprehension", "exam"],
      ["tha_groin", "Anterior groin pain", "exam"],
      ["tha_resisted_flexion", "Pain with resisted hip flexion", "exam"],
      ["tha_trochanter", "Greater trochanter tenderness", "exam"],
      ["tha_trendelenburg", "Trendelenburg test", "exam"],
      ["tha_abductor", "Abductor strength", "exam"],
      ["tha_leg_length", "Clinical leg length discrepancy", "exam"],
      ["tha_neuro", "Neurological / lumbar examination", "exam"]
    ],
    imaging: [
      ["tha_xray", "AP pelvis / lateral hip radiographs", "imaging"],
      ["tha_cup_migration", "Cup migration / radiolucency", "imaging"],
      ["tha_stem_subsidence", "Stem subsidence", "imaging"],
      ["tha_osteolysis", "Osteolysis", "imaging"],
      ["tha_wear", "Eccentric head / liner wear", "imaging"],
      ["tha_cup_prominence", "Anterior cup prominence", "imaging"],
      ["tha_abductor_mri", "Abductor tendon imaging", "imaging"],
      ["tha_altr", "MRI findings suspicious for ALTR", "imaging"],
      ["tha_ho", "Heterotopic ossification", "imaging"],
      ["tha_fracture", "Periprosthetic fracture imaging", "imaging"]
    ]
  },

  TSA: {
    exam: [
      ["tsa_rom", "Shoulder range of motion", "exam"],
      ["tsa_cuff", "Rotator cuff strength", "exam"],
      ["tsa_subscap", "Subscapularis tests", "exam"],
      ["tsa_instability", "Instability / apprehension", "exam"],
      ["tsa_deltoid", "Deltoid function", "exam"],
      ["tsa_neuro", "Neurological examination", "exam"],
      ["tsa_tenderness", "Focal tenderness", "exam"]
    ],
    imaging: [
      ["tsa_xray", "AP / axillary / scapular radiographs", "imaging"],
      ["tsa_glenoid", "Glenoid component position / loosening", "imaging"],
      ["tsa_humeral", "Humeral component position / loosening", "imaging"],
      ["tsa_cuff_imaging", "Rotator cuff imaging", "imaging"],
      ["tsa_subscap_imaging", "Subscapularis imaging", "imaging"],
      ["tsa_fracture", "Periprosthetic fracture imaging", "imaging"],
      ["tsa_ct", "CT for component position / bone stock", "imaging"]
    ]
  },

  RSA: {
    exam: [
      ["rsa_rom", "Shoulder range of motion", "exam"],
      ["rsa_deltoid", "Deltoid function / strength", "exam"],
      ["rsa_axillary", "Axillary nerve examination", "exam"],
      ["rsa_instability", "Instability / apprehension", "exam"],
      ["rsa_impingement", "Clinical impingement", "exam"],
      ["rsa_tenderness", "Acromial / scapular spine tenderness", "exam"],
      ["rsa_neuro", "Neurological examination", "exam"]
    ],
    imaging: [
      ["rsa_xray", "AP / axillary / scapular radiographs", "imaging"],
      ["rsa_acromion", "Acromial fracture", "imaging"],
      ["rsa_spine", "Scapular spine fracture", "imaging"],
      ["rsa_baseplate", "Baseplate position / loosening", "imaging"],
      ["rsa_humeral", "Humeral component position / loosening", "imaging"],
      ["rsa_notching", "Scapular notching", "imaging"],
      ["rsa_impingement", "Mechanical impingement / component conflict", "imaging"],
      ["rsa_fracture", "Other periprosthetic fracture", "imaging"]
    ]
  }
};

function panRenderJointModule() {
  const container = pan$("jointSpecificFields");
  if (!container || !PAN_STATE.joint) return;

  const module = PAN_JOINT_MODULES[PAN_STATE.joint];

  function renderGroup(title, fields) {
    return `
      <div class="pan-module-group">
        <h3>${title}</h3>
        ${fields.map(([key, finding, type]) => `
          <div class="pan-structured-field" data-pan-key="${key}">
            <div class="pan-field-title">${panEscape(finding)}</div>

            <div class="pan-field-status">
              <label>
                <input type="radio" name="${key}" value="not_assessed" checked>
                Not assessed
              </label>
              <label>
                <input type="radio" name="${key}" value="normal">
                Normal
              </label>
              <label>
                <input type="radio" name="${key}" value="abnormal">
                Abnormal
              </label>
            </div>

            <input
              type="text"
              class="pan-field-detail"
              data-detail-for="${key}"
              placeholder="Details / specific findings"
              aria-label="${panEscape(finding)} details"
            >
          </div>
        `).join("")}
      </div>
    `;
  }

  container.innerHTML =
    renderGroup("Clinical Examination", module.exam) +
    renderGroup("Imaging Findings", module.imaging);
}

function panCollectStructuredData() {
  const output = {
    exam: [],
    imaging: []
  };

  document.querySelectorAll(".pan-structured-field").forEach(field => {
    const key = field.dataset.panKey;
    const radio = field.querySelector(
      `input[name="${key}"]:checked`
    );

    const status = radio ? radio.value : "not_assessed";
    const detailInput = field.querySelector(
      `[data-detail-for="${key}"]`
    );

    const findingElement = field.querySelector(".pan-field-title");
    const finding = findingElement
      ? findingElement.textContent.trim()
      : key;

    const item = {
      key,
      finding,
      status,
      statusLabel: status === "normal"
        ? "Normal"
        : status === "abnormal"
          ? "Abnormal"
          : "Not assessed",
      detail: detailInput ? detailInput.value.trim() : "",
      type: key.startsWith("tka_") ||
            key.startsWith("tha_") ||
            key.startsWith("tsa_") ||
            key.startsWith("rsa_")
        ? (PAN_JOINT_MODULES[PAN_STATE.joint].exam.some(x => x[0] === key)
            ? "exam"
            : "imaging")
        : "unknown"
    };    };

    output[item.type === "imaging" ? "imaging" : "exam"].push(item);
  });

  return output;
}

/* =========================
   6. DATA COLLECTION
========================= */

function panCollectData() {
  return {
    joint: PAN_STATE.joint,
    patientAge: panValue("patientAge"),
    patientSex: panValue("patientSex"),
    surgeryDate: panValue("surgeryDate"),
    revisionCount: panValue("revisionCount"),
    implantModel: panValue("implantModel"),
    fixation: panValue("fixation"),

    painOnset: panValue("painOnset"),
    painDuration: panValue("painDuration"),
    painScore: panValue("painScore"),
    painLocation: panValue("painLocation"),
    painPattern: panValue("painPattern"),

    physicalExam: panValue("physicalExam"),
    medicalHistory: panValue("medicalHistory"),
    redFlags: panValue("redFlags"),

    fever: panValue("fever"),
    drainage: panValue("drainage"),
    esr: panValue("esr"),
    crp: panValue("crp"),
    synovialWbc: panValue("synovialWbc"),
    synovialPmn: panValue("synovialPmn"),
    culture: panValue("culture"),
    alphaDefensin: panValue("alphaDefensin"),
    infectionNotes: panValue("infectionNotes"),

    imaging: panValue("imaging"),
    additionalTests: panValue("additionalTests"),

    clinicalComments: panValue("clinicalComments"),
    surgeonAssessment: panValue("surgeonAssessment"),

    structured: panCollectStructuredData()
  };
}

/* =========================
   7. MISSING DATA
========================= */

function panMissingData(data) {
  const missing = [];

  if (!data.painOnset) missing.push("Pain onset");
  if (!data.painLocation) missing.push("Pain location");
  if (!data.painPattern) missing.push("Pain pattern");
  if (!data.physicalExam &&
      !data.structured.exam.some(x => x.status !== "not_assessed")) {
    missing.push("Clinical examination");
  }
  if (!data.imaging &&
      !data.structured.imaging.some(x => x.status !== "not_assessed")) {
    missing.push("Imaging assessment");
  }

  if (!data.surgeryDate) missing.push("Index arthroplasty date");
  if (data.revisionCount === "") missing.push("Revision history");

  return missing;
}

/* =========================
   8. RED FLAGS
========================= */

function panRedFlags(data) {
  const flags = [];
  const text = [
    data.redFlags,
    data.physicalExam,
    data.infectionNotes
  ].join(" ").toLowerCase();

  if (/drainage|sinus tract|fistula|ترشح|فیستول/.test(text)) {
    flags.push("Possible wound complication / sinus tract. Evaluate urgently.");
  }

  if (/fever|تب/.test(text) || data.fever.toLowerCase() === "yes") {
    flags.push("Fever reported. Assess for infection and systemic illness.");
  }

  if (/acute fracture|new fracture|شکستگی حاد/.test(text)) {
    flags.push("Possible acute fracture. Review imaging and weight-bearing safety.");
  }

  if (/dislocation|دررفتگی/.test(text)) {
    flags.push("Possible dislocation. Prompt clinical and imaging assessment is required.");
  }

  return flags;
}

/* =========================
   9. NUMERIC UTILITIES
========================= */

function panNumber(value) {
  if (value === "" || value == null) return null;

  const normalized = String(value).replace(",", ".");
  const number = Number(normalized);

  return Number.isFinite(number) ? number : null;
}

/* =========================
   10. PRELIMINARY PJI SCREEN
========================= */

function panPjiAssessment(data) {
  const flags = [];
  const missing = [];

  const esr = panNumber(data.esr);
  const crp = panNumber(data.crp);
  const wbc = panNumber(data.synovialWbc);
  const pmn = panNumber(data.synovialPmn);

  const shoulder = data.joint === "TSA" || data.joint === "RSA";

  if (esr === null) missing.push("ESR");
  if (crp === null) missing.push("CRP");
  if (wbc === null) missing.push("Synovial WBC");
  if (pmn === null) missing.push("Synovial PMN percentage");
  if (!String(data.culture || "").trim()) missing.push("Culture result / status");

  if (data.fever.toLowerCase() === "yes") {
    flags.push("Fever reported. Assess for infection and systemic illness.");
  }

  if (data.drainage.toLowerCase() === "yes") {
    flags.push("Wound drainage reported. Clarify persistence, wound status and whether a sinus tract is present.");
  }

  if (/positive|growth|مثبت|رشد/.test(data.culture.toLowerCase())) {
    flags.push("Culture result requires organism, number of positive samples and sampling context review.");
  }

  const recordedResults = [
    esr !== null ? `ESR: ${esr} mm/hr` : null,
    crp !== null ? `CRP: ${crp} mg/L` : null,
    wbc !== null ? `Synovial WBC: ${wbc} cells/µL` : null,
    pmn !== null ? `Synovial PMN: ${pmn}%` : null,
    String(data.culture || "").trim() ? `Culture: ${data.culture.trim()}` : null,
    String(data.alphaDefensin || "").trim() ? `Alpha-defensin: ${data.alphaDefensin.trim()}` : null
  ].filter(Boolean);

  return {
    flags,
    missing,
    recordedResults,
    shoulder,
    interpretation: flags.length
      ? "Potentially concerning clinical information has been entered. This is a screening prompt, not a diagnosis."
      : "No symptom- or culture-based positive screening flag identified. This does not exclude PJI.",
    caveat: shoulder
      ? "Shoulder PJI requires shoulder-specific interpretation. Cutibacterium acnes and other low-virulence organisms may present with subtle symptoms and normal serum inflammatory markers. Review aspiration limitations, sample number and appropriate prolonged culture protocols when clinically indicated. Do not apply hip/knee thresholds to shoulder arthroplasty."
      : "Interpret serum and synovial results using the appropriate joint-specific, acute/chronic and validated diagnostic framework. Normal ESR or CRP alone does not exclude PJI. A negative or dry aspiration and culture-negative result do not independently exclude infection.",
    formalCriteria: "No numerical threshold or diagnostic score is applied by this preliminary screen. MSIS 2011, ICM 2018 and EBJIS 2021 must be assessed separately; shoulder-specific ICM criteria must be considered for shoulder arthroplasty."
  };
}/* =========================
   11. EVIDENCE PROFILES
========================= */

const PAN_EVIDENCE_PROFILES = {

  TKA: {
    "Periprosthetic joint infection (PJI)": {
      support: ["tka_effusion", "tka_warmth"],
      against: [],
      missing: ["ESR", "CRP", "Synovial WBC", "Synovial PMN", "Culture"]
    },
    "Aseptic loosening": {
      support: ["tka_loosening", "tka_osteolysis"],
      against: [],
      missing: ["Serial radiographs", "Component migration assessment"],
      text: ["start-up pain", "progressive radiolucency", "component migration", "subsidence", "osteolysis"]
    },
    "Instability": {
      support: ["tka_varus_valgus", "tka_ap_stability"],
      against: [],
      missing: ["Stability examination in extension and flexion"],
      text: ["giving way", "instability", "laxity"]
    },
    "Malalignment / malrotation": {
      support: ["tka_long_leg", "tka_ct_rotation"],
      against: [],
      missing: ["Long-leg alignment", "CT rotational profile"],
      text: ["malrotation", "malalignment", "component malposition"]
    },
    "Patellofemoral disorder": {
      support: ["tka_patella", "tka_pf_tenderness"],
      against: [],
      missing: ["Patellar tracking assessment"],
      text: ["anterior knee pain", "stairs", "chair rise", "patellar tilt", "maltracking"]
    },
    "Stiffness / arthrofibrosis": {
      support: ["tka_rom"],
      against: [],
      missing: ["Measured range of motion"],
      text: ["restricted range of motion", "flexion contracture", "stiffness"]
    },
    "Extensor mechanism failure": {
      support: ["tka_extensor_lag", "tka_slr"],
      against: [],
      missing: ["Extensor mechanism examination"],
      text: ["extensor lag", "unable to perform straight leg raise", "tendon rupture"]
    },
    "Polyethylene wear / implant failure": {
      support: ["tka_poly", "tka_osteolysis"],
      against: [],
      missing: ["Polyethylene and component integrity assessment"],
      text: ["polyethylene wear", "implant breakage", "component fracture"]
    },
    "Periprosthetic fracture": {
      support: ["tka_fracture"],
      against: [],
      missing: ["Appropriate fracture imaging"],
      text: ["periprosthetic fracture", "fracture line"]
    },
    "Soft tissue pain": {
      support: ["tka_focal_tenderness"],
      against: [],
      missing: ["Focused soft tissue examination"],
      text: ["pes anserine", "bursitis", "mcl tenderness", "lcl tenderness"]
    },
    "Neuropathic / referred pain": {
      support: ["tka_neuro"],
      against: [],
      missing: ["Neurological and spine assessment"],
      text: ["burning pain", "radicular pain", "sensory deficit", "lumbar"]
    },
    "Complex regional pain syndrome (CRPS)": {
      support: ["tka_crps"],
      against: [],
      missing: ["Clinical assessment using accepted CRPS criteria"],
      text: ["allodynia", "temperature asymmetry", "color change", "sweating asymmetry", "trophic change"]
    }
  },

  THA: {
    "Periprosthetic joint infection (PJI)": {
      support: [],
      against: [],
      missing: ["ESR", "CRP", "Synovial WBC", "Synovial PMN", "Culture"]
    },
    "Aseptic loosening": {
      support: ["tha_cup_migration", "tha_stem_subsidence", "tha_osteolysis"],
      against: [],
      missing: ["Serial radiographs", "Migration assessment"],
      text: ["cup migration", "stem subsidence", "progressive radiolucency", "osteolysis"]
    },
    "Instability / dislocation": {
      support: ["tha_instability"],
      against: [],
      missing: ["Instability history and examination"],
      text: ["dislocation", "subluxation", "apprehension", "recurrent instability"]
    },
    "Bearing wear / osteolysis": {
      support: ["tha_wear", "tha_osteolysis"],
      against: [],
      missing: ["Bearing surface assessment"],
      text: ["eccentric head", "liner wear", "bearing wear", "osteolysis"]
    },
    "Trunnionosis / adverse local tissue reaction": {
      support: ["tha_altr"],
      against: [],
      missing: ["Metal ion testing when indicated", "Appropriate cross-sectional imaging"],
      text: ["pseudotumor", "soft tissue mass", "cobalt", "chromium", "adverse local tissue reaction"]
    },
    "Iliopsoas impingement": {
      support: ["tha_groin", "tha_resisted_flexion", "tha_cup_prominence"],
      against: [],
      missing: ["Resisted hip flexion assessment", "Cup prominence assessment"],
      text: ["iliopsoas", "anterior groin pain", "pain with resisted hip flexion"]
    },
    "Greater trochanteric pain syndrome": {
      support: ["tha_trochanter"],
      against: [],
      missing: ["Greater trochanter examination"],
      text: ["greater trochanter tenderness", "trochanteric bursitis"]
    },
    "Abductor insufficiency": {
      support: ["tha_trendelenburg", "tha_abductor", "tha_abductor_mri"],
      against: [],
      missing: ["Abductor strength and tendon assessment"],
      text: ["trendelenburg", "abductor weakness", "abductor tear"]
    },
    "Periprosthetic fracture": {
      support: ["tha_fracture"],
      against: [],
      missing: ["Appropriate fracture imaging"],
      text: ["periprosthetic fracture", "fracture line"]
    },
    "Leg length / offset discrepancy": {
      support: ["tha_leg_length"],
      against: [],
      missing: ["Leg length and offset measurement"],
      text: ["leg length discrepancy", "offset discrepancy"]
    },
    "Heterotopic ossification": {
      support: ["tha_ho"],
      against: [],
      missing: ["Radiographic assessment"],
      text: ["heterotopic ossification"]
    },
    "Neuropathic / referred spinal pain": {
      support: ["tha_neuro"],
      against: [],
      missing: ["Neurological and lumbar assessment"],
      text: ["radicular pain", "lumbar spine", "burning pain", "sensory deficit"]
    }
  },

  TSA: {
    "Periprosthetic joint infection (PJI)": {
      support: [],
      against: [],
      missing: ["ESR", "CRP", "Synovial analysis", "Appropriate cultures"]
    },
    "Glenoid component loosening": {
      support: ["tsa_glenoid"],
      against: [],
      missing: ["Glenoid fixation and migration assessment"],
      text: ["glenoid loosening", "glenoid migration", "progressive radiolucency"]
    },
    "Humeral component loosening": {
      support: ["tsa_humeral"],
      against: [],
      missing: ["Humeral fixation assessment"],
      text: ["humeral loosening", "stem subsidence", "humeral migration"]
    },
    "Rotator cuff failure": {
      support: ["tsa_cuff", "tsa_cuff_imaging"],
      against: [],
      missing: ["Cuff strength and imaging"],
      text: ["rotator cuff tear", "cuff failure"]
    },
    "Subscapularis failure": {
      support: ["tsa_subscap", "tsa_subscap_imaging"],
      against: [],
      missing: ["Subscapularis examination"],
      text: ["belly press positive", "lift off positive", "subscapularis tear"]
    },
    "Instability": {
      support: ["tsa_instability"],
      against: [],
      missing: ["Instability assessment"],
      text: ["dislocation", "subluxation", "apprehension"]
    },
    "Component malposition": {
      support: ["tsa_ct"],
      against: [],
      missing: ["Component version and position assessment"],
      text: ["component malposition", "malposition", "excessive version"]
    },
    "Bearing wear / implant failure": {
      support: [],
      against: [],
      missing: ["Bearing and implant integrity assessment"],
      text: ["bearing wear", "implant breakage"]
    },
    "Periprosthetic fracture": {
      support: ["tsa_fracture"],
      against: [],
      missing: ["Appropriate fracture imaging"],
      text: ["periprosthetic fracture"]
    },
    "Stiffness": {
      support: ["tsa_rom"],
      against: [],
      missing: ["Measured shoulder range of motion"],
      text: ["restricted range of motion", "stiffness"]
    },
    "Neurological / referred pain": {
      support: ["tsa_neuro"],
      against: [],
      missing: ["Neurological and cervical spine assessment"],
      text: ["radicular pain", "cervical", "sensory deficit"]
    }
  },

  RSA: {
    "Periprosthetic joint infection (PJI)": {
      support: [],
      against: [],
      missing: ["ESR", "CRP", "Synovial analysis", "Appropriate cultures"]
    },
    "Instability": {
      support: ["rsa_instability"],
      against: [],
      missing: ["Instability assessment"],
      text: ["dislocation", "subluxation", "apprehension"]
    },
    "Acromial fracture": {
      support: ["rsa_acromion"],
      against: [],
      missing: ["Acromial tenderness and imaging"],
      text: ["acromial fracture", "acromion fracture"]
    },
    "Scapular spine fracture": {
      support: ["rsa_spine"],
      against: [],
      missing: ["Scapular spine assessment"],
      text: ["scapular spine fracture"]
    },
    "Baseplate loosening": {
      support: ["rsa_baseplate"],
      against: [],
      missing: ["Baseplate fixation assessment"],
      text: ["baseplate loosening", "baseplate migration", "glenoid baseplate"]
    },
    "Humeral component loosening": {
      support: ["rsa_humeral"],
      against: [],
      missing: ["Humeral component fixation assessment"],
      text: ["humeral loosening", "stem subsidence"]
    },
    "Scapular notching": {
      support: ["rsa_notching"],
      against: [],
      missing: ["Scapular notching assessment"],
      text: ["scapular notching"]
    },
    "Deltoid dysfunction": {
      support: ["rsa_deltoid"],
      against: [],
      missing: ["Deltoid strength assessment"],
      text: ["deltoid weakness", "deltoid dysfunction"]
    },
    "Axillary nerve dysfunction": {
      support: ["rsa_axillary"],
      against: [],
      missing: ["Axillary nerve assessment"],
      text: ["axillary nerve palsy", "sensory loss over regimental badge"]
    },
    "Impingement": {
      support: ["rsa_impingement"],
      against: [],
      missing: ["Clinical and mechanical impingement assessment"],
      text: ["mechanical impingement", "component conflict"]
    },
    "Periprosthetic fracture": {
      support: ["rsa_fracture"],
      against: [],
      missing: ["Appropriate fracture imaging"],
      text: ["periprosthetic fracture"]
    },
    "Polyethylene wear": {
      support: [],
      against: [],
      missing: ["Polyethylene integrity assessment"],
      text: ["polyethylene wear", "liner wear"]
    },
    "Neuropathic / referred pain": {
      support: ["rsa_neuro"],
      against: [],
      missing: ["Neurological and cervical spine assessment"],
      text: ["radicular pain", "cervical", "sensory deficit"]
    }
  }
};

/* =========================
   12. EVIDENCE ENGINE
========================= */

function panGetStructuredItem(data, key) {
  const all = [
    ...(data.structured.exam || []),
    ...(data.structured.imaging || [])
  ];

  return all.find(item => item.key === key) || null;
}

function panHasNegation(text, phrase) {
  const index = text.indexOf(phrase);
  if (index < 0) return false;

  const before = text.slice(Math.max(0, index - 35), index);  const before = text.slice(Math.max(0, index - 35), index);

  return /no\s*$|not\s*$|without\s*$|negative for\s*$|absent\s*$|رد\s*$|عدم\s*$|فاقد\s*$|مشاهده نشد\s*$/.test(before);
}

function panFreeTextEvidence(data, phrases) {
  const text = [
    data.physicalExam,
    data.imaging,
    data.additionalTests,
    data.clinicalComments,
    data.infectionNotes
  ].join(" ").toLowerCase();

  const found = [];

  (phrases || []).forEach(phrase => {
    const p = phrase.toLowerCase();

    if (text.includes(p) && !panHasNegation(text, p)) {
      found.push(`Free-text entry: "${phrase}"`);
    }
  });

  return found;
}

function panStructuredEvidence(data, profile) {
  const support = [];
  const against = [];
  const missing = [];

  (profile.support || []).forEach(key => {
    const item = panGetStructuredItem(data, key);

    if (!item || item.status === "not_assessed") return;

    if (item.status === "abnormal") {
      const detail = item.detail ? `: ${item.detail}` : "";
      support.push(`${item.finding}${detail}`);
    } else if (item.status === "normal") {
      against.push(`${item.finding}: documented as normal; this finding alone does not exclude the diagnosis`);
    }
  });

  (profile.against || []).forEach(key => {
    const item = panGetStructuredItem(data, key);

    if (!item || item.status !== "normal") return;

    const statement = `${item.finding}: documented as normal; this finding alone does not exclude the diagnosis`;
    if (!against.includes(statement)) against.push(statement);
  });

  (profile.missing || []).forEach(label => {
    const relevant = panFindRelevantMissing(data, label);
    if (relevant) missing.push(label);
  });

  return { support, against, missing };
}

function panFindRelevantMissing(data, label) {
  const mappings = {
    "ESR": { fields: ["esr"] },
    "CRP": { fields: ["crp"] },
    "Synovial WBC": { fields: ["synovialWbc"] },
    "Synovial PMN": { fields: ["synovialPmn"] },
    "Culture": { fields: ["culture"] },
    "Synovial analysis": { fields: ["synovialWbc", "synovialPmn"] },
    "Appropriate cultures": { fields: ["culture"] },
    "Metal ion testing when indicated": { fields: ["additionalTests"] },
    "Appropriate cross-sectional imaging": { fields: ["additionalTests"] },
    "Serial radiographs": { fields: ["imaging"], keys: ["tka_xray", "tha_xray", "tsa_xray", "rsa_xray"] },
    "Component migration assessment": { keys: ["tka_loosening", "tha_cup_migration", "tha_stem_subsidence", "tsa_glenoid", "tsa_humeral", "rsa_baseplate", "rsa_humeral"] },
    "Migration assessment": { keys: ["tha_cup_migration", "tha_stem_subsidence"] },
    "Stability examination in extension and flexion": { keys: ["tka_varus_valgus", "tka_ap_stability"] },
    "Long-leg alignment": { keys: ["tka_long_leg"] },
    "CT rotational profile": { keys: ["tka_ct_rotation"] },
    "Patellar tracking assessment": { keys: ["tka_patella"] },
    "Measured range of motion": { keys: ["tka_rom", "tsa_rom", "rsa_rom", "tha_rom"] },
    "Extensor mechanism examination": { keys: ["tka_extensor_lag", "tka_slr"] },
    "Polyethylene and component integrity assessment": { keys: ["tka_poly"] },
    "Focused soft tissue examination": { keys: ["tka_focal_tenderness"] },
    "Neurological and spine assessment": { keys: ["tka_neuro"] },
    "Neurological and lumbar assessment": { keys: ["tha_neuro"] },
    "Clinical assessment using accepted CRPS criteria": { keys: ["tka_crps"] },
    "Instability history and examination": { keys: ["tha_instability"] },
    "Bearing surface assessment": { keys: ["tha_wear"] },
    "Resisted hip flexion assessment": { keys: ["tha_resisted_flexion"] },
    "Cup prominence assessment": { keys: ["tha_cup_prominence"] },
    "Greater trochanter examination": { keys: ["tha_trochanter"] },
    "Abductor strength and tendon assessment": { keys: ["tha_abductor", "tha_abductor_mri"] },
    "Leg length and offset measurement": { keys: ["tha_leg_length"] },
    "Radiographic assessment": { keys: ["tha_ho"] },
    "Glenoid fixation and migration assessment": { keys: ["tsa_glenoid"] },
    "Humeral fixation assessment": { keys: ["tsa_humeral"] },
    "Humeral component fixation assessment": { keys: ["tsa_humeral", "rsa_humeral"] },
    "Cuff strength and imaging": { keys: ["tsa_cuff", "tsa_cuff_imaging"] },
    "Subscapularis examination": { keys: ["tsa_subscap", "tsa_subscap_imaging"] },
    "Instability assessment": { keys: ["tsa_instability", "rsa_instability"] },
    "Component version and position assessment": { keys: ["tsa_ct"] },
    "Bearing and implant integrity assessment": { keys: ["tsa_xray"] },
    "Appropriate fracture imaging": { keys: ["tka_fracture", "tha_fracture", "tsa_fracture", "rsa_fracture"] },
    "Measured shoulder range of motion": { keys: ["tsa_rom", "rsa_rom"] },
    "Neurological and cervical spine assessment": { keys: ["tsa_neuro", "rsa_neuro"] },
    "Acromial tenderness and imaging": { keys: ["rsa_tenderness", "rsa_acromion"] },
    "Scapular spine assessment": { keys: ["rsa_tenderness", "rsa_spine"] },
    "Baseplate fixation assessment": { keys: ["rsa_baseplate"] },
    "Humeral component fixation assessment": { keys: ["rsa_humeral"] },
    "Scapular notching assessment": { keys: ["rsa_notching"] },
    "Deltoid strength assessment": { keys: ["rsa_deltoid"] },
    "Axillary nerve assessment": { keys: ["rsa_axillary"] },
    "Clinical and mechanical impingement assessment": { keys: ["rsa_impingement"] },
    "Polyethylene integrity assessment": { keys: ["rsa_xray"] }
  };

  const rule = mappings[label];
  if (!rule) return false;

  const missingField = (rule.fields || []).some(field => !String(data[field] || "").trim());
  const jointPrefix = ({ TKA: "tka_", THA: "tha_", TSA: "tsa_", RSA: "rsa_" })[data.joint];
  const relevantKeys = (rule.keys || []).filter(key =>
    !jointPrefix || key.startsWith(jointPrefix)
  );
  const missingKey = relevantKeys.some(key => {
    const item = panGetStructuredItem(data, key);
    return !item || item.status === "not_assessed";
  });

  return missingField || missingKey;
}

function panEvidenceStatus(support, against, missing) {
  if (support.length && against.length) {
    return "Conflicting findings";
  }

  if (support.length) {
    return "Evidence documented, not diagnostic";
  }

  if (against.length) {
    return "Some evidence against, not excluded";
  }

  if (missing.length) {
    return "Insufficient information";
  }

  return "No specific evidence documented";
}

function panDifferentialReview(data) {
  const profiles = PAN_EVIDENCE_PROFILES[data.joint] || {};
  const diagnoses = panGetSelectedDiagnoses(data);

  return diagnoses.map(diagnosis => {
    const profile = profiles[diagnosis] || {
      support: [],
      against: [],
      missing: []
    };

    const structured = panStructuredEvidence(data, profile);
    const freeText = panFreeTextEvidence(data, profile.text || []);

    const support = [
      ...structured.support,
      ...freeText
    ];

    const against = [...structured.against];
    const missing = structured.missing;

    // PJI signals are prompts for further assessment, never standalone proof.
    if (diagnosis.includes("Periprosthetic joint infection")) {
      if (data.fever === "Yes") support.push("Fever reported; this is a clinical concern but is not diagnostic of PJI");
      if (data.drainage === "Yes") support.push("Wound drainage reported; clarify wound status and sinus tract criteria");
      if (data.culture === "Positive") support.push("Positive culture recorded; review organism, number of concordant samples and sampling context");
      if (data.fever === "No") against.push("No fever reported; absence of fever does not exclude PJI");
      if (data.drainage === "No") against.push("No wound drainage reported; this does not exclude PJI");
      if (data.culture === "Negative") against.push("Negative culture reported; a negative culture alone does not exclude PJI");
    }

    return {
      diagnosis,
      support,
      against,
      missing,
      status: panEvidenceStatus(support, against, missing)
    };
  });
}

function panGetSelectedDiagnosesFromDOM() {
  const selected = Array.from(
    document.querySelectorAll('input[name="panDiagnosis"]:checked')
  ).map(el => el.value);

  return selected;
}

/* =========================
   13. CLINICAL SYNTHESIS
========================= */

function panClinicalSynthesis(data, differential, pji, missing, alerts) {
  const hasEvidence = differential.some(
    item => item.support.length > 0
  );

  // Core completeness is based on the minimum case dataset.
  // Candidate-specific investigations remain visible under each diagnosis,
  // but are not all mandatory merely because a diagnosis is in the differential.
  const hasMissing = missing.length > 0;
  // A completed, entirely normal assessment is still complete for clinician review.
  // Lack of positive evidence must not be mistaken for lack of assessment.
  const preliminary = hasMissing;

  const nextSteps = [];

  if (pji.flags.length || pji.missing.length) {
    nextSteps.push(
      "Complete infection evaluation when clinically indicated. Interpret serum and synovial tests in the appropriate joint-specific context."
    );
  }

  if (!data.imaging &&
      !data.structured.imaging.some(x => x.status !== "not_assessed")) {
    nextSteps.push("Review appropriate plain radiographs and compare with previous studies.");
  }

  if (!data.physicalExam &&
      !data.structured.exam.some(x => x.status !== "not_assessed")) {
    nextSteps.push("Complete a focused joint-specific clinical examination.");
  }

  if (differential.some(x =>
    x.diagnosis.includes("loosening") ||
    x.diagnosis.includes("Aseptic")
  )) {
    nextSteps.push("Compare serial radiographs for progressive radiolucency, migration and osteolysis.");
  }

  if (differential.some(x =>
    x.diagnosis.includes("Neuropathic") ||
    x.diagnosis.includes("referred")
  )) {
    nextSteps.push("Consider evaluation of extra-articular and referred sources of pain.");
  }

  if (!nextSteps.length) {
    nextSteps.push("Correlate the documented findings with the patient's clinical presentation and available investigations.");
  }

  const treatment = [
    "Identify a clinically concordant pain generator before considering revision.",
    "Separate infection diagnosis from the choice of infection treatment strategy.",
    "If surgery is considered, document the indication, operative approach, implant strategy and relevant complications.",
    "Discuss non-operative options when appropriate.",
    "Final treatment selection remains the responsibility of the treating surgeon."
  ];

  return {
    status: preliminary ? "preliminary" : "review",
    nextSteps,
    treatment,
    hasEvidence,
    hasMissing,
    alerts
  };
}

/* =========================
   14. RENDERING
========================= */

function panRenderList(items, emptyText) {
  if (!items || !items.length) {
    return `<p class="pan-evidence-empty">${panEscape(emptyText || "None documented")}</p>`;
  }

  return `<ul>${items.map(item =>
    `<li>${panEscape(item)}</li>`
  ).join("")}</ul>`;
}

const PAN_FA_DIAGNOSIS = {
  "Periprosthetic joint infection (PJI)": "عفونت مفصل اطراف پروتز (PJI)",
  "Aseptic loosening": "لق‌شدگی آسپتیک اجزای پروتز",
  "Instability": "ناپایداری",
  "Instability / dislocation": "ناپایداری / دررفتگی",
  "Malalignment / malrotation": "بدراستایی / چرخش نامناسب اجزا",
  "Patellofemoral disorder": "اختلال پاتلوفمورال",
  "Stiffness / arthrofibrosis": "خشکی مفصل / آرتروفیبروز",
  "Extensor mechanism failure": "نارسایی مکانیسم اکستانسور",
  "Polyethylene wear / implant failure": "سایش پلی‌اتیلن / خرابی ایمپلنت",
  "Periprosthetic fracture": "شکستگی اطراف پروتز",
  "Soft tissue pain": "درد بافت نرم",
  "Neuropathic / referred pain": "درد نوروپاتیک / ارجاعی",
  "Complex regional pain syndrome (CRPS)": "سندرم درد ناحیه‌ای پیچیده (CRPS)",
  "Bearing wear / osteolysis": "سایش سطوح مفصلی / استئولیز",
  "Trunnionosis / adverse local tissue reaction": "ترونیونوز / واکنش نامطلوب بافتی موضعی",
  "Iliopsoas impingement": "گیر افتادگی ایلیوپسواس",
  "Greater trochanteric pain syndrome": "سندرم درد تروکانتر بزرگ",
  "Abductor insufficiency": "نارسایی عضلات ابداکتور",
  "Leg length / offset discrepancy": "اختلاف طول اندام / آفست",
  "Heterotopic ossification": "استخوان‌سازی هتروتوپیک",
  "Neuropathic / referred spinal pain": "درد نوروپاتیک / ارجاعی از ستون فقرات",
  "Glenoid component loosening": "لق‌شدگی جزء گلنوئید",
  "Humeral component loosening": "لق‌شدگی جزء هومرال",
  "Rotator cuff failure": "نارسایی روتاتورکاف",
  "Subscapularis failure": "نارسایی ساب‌اسکاپولاریس",
  "Component malposition": "قرارگیری نامناسب اجزای پروتز",
  "Bearing wear / implant failure": "سایش سطوح مفصلی / خرابی ایمپلنت",
  "Stiffness": "خشکی مفصل",
  "Neurological / referred pain": "درد نوروژنیک / ارجاعی",
  "Acromial fracture": "شکستگی آکرومیون",
  "Scapular spine fracture": "شکستگی اسپاین اسکاپولا",
  "Baseplate loosening": "لق‌شدگی بیس‌پلیت",
  "Scapular notching": "ناچینگ اسکاپولا",
  "Deltoid dysfunction": "اختلال عملکرد دلتوئید",
  "Axillary nerve dysfunction": "اختلال عصب آگزیلاری",
  "Impingement": "گیر افتادگی مکانیکی",
  "Polyethylene wear": "سایش پلی‌اتیلن"
};

function panTranslateDiagnosis(diagnosis, language) {
  return language === "fa" ? (PAN_FA_DIAGNOSIS[diagnosis] || diagnosis) : diagnosis;
}

function panRenderDifferential(items, lang) {
  const t = PAN_TEXT[lang] || PAN_TEXT.en;
  if (!items || !items.length) {
    return `<p class="pan-evidence-empty">${lang === "fa" ? "تشخیصی برای بررسی انتخاب نشده است. انتخاب تشخیص‌ها اختیاری است؛ غربالگری عفونت و ارزیابی اطلاعات مفقود مستقل از این انتخاب انجام می‌شود." : "No differential diagnosis selected. Diagnosis selection is optional; infection screening and missing-data review remain independent."}</p>`;
  }

  return items.map(item => {
    let statusLabel = item.status;

    if (lang === "fa") {
      const translations = {
        "Conflicting findings": "یافته‌های متعارض",
        "Evidence documented, not diagnostic": "شواهد ثبت شده، اما تشخیصی نیست",
        "Some evidence against, not excluded": "برخی شواهد مخالف، بدون رد تشخیص",
        "Insufficient information": "اطلاعات ناکافی",
        "No specific evidence documented": "شواهد اختصاصی ثبت نشده است"
      };
      statusLabel = translations[item.status] || item.status;
    }

    return `
      <article class="pan-evidence-card">
        <h3>${panEscape(panTranslateDiagnosis(item.diagnosis, lang))}</h3>
        <div class="pan-evidence-status">${panEscape(statusLabel)}</div>

        <div class="pan-evidence-columns">
          <section>
            <strong>${panEscape(t.support)}</strong>
            ${panRenderList(item.support, t.noData)}
          </section>

          <section>
            <strong>${panEscape(t.against)}</strong>
            ${panRenderList(item.against, t.noData)}
          </section>

          <section>
            <strong>${panEscape(t.missing)}</strong>
            ${panRenderList(item.missing, t.noData)}
          </section>
        </div>
      </article>
    `;
  }).join("");
}function panRenderResults(analysis) {
  const lang = PAN_STATE.reportLanguage;
  const t = PAN_TEXT[lang] || PAN_TEXT.en;
  const localizePji = value => {
    if (lang !== "fa") return value;
    const translations = {
      "Potentially concerning clinical information has been entered. This is a screening prompt, not a diagnosis.": "اطلاعات بالقوه نگران‌کننده ثبت شده است. این بخش صرفاً یادآور غربالگری است و تشخیص محسوب نمی‌شود.",
      "No symptom- or culture-based positive screening flag identified. This does not exclude PJI.": "بر اساس علائم و اطلاعات کشت ثبت‌شده، هشدار مثبت مشخصی شناسایی نشد؛ با این حال عفونت پروتز رد نمی‌شود.",
      "No numerical threshold or diagnostic score is applied by this preliminary screen. MSIS 2011, ICM 2018 and EBJIS 2021 must be assessed separately; shoulder-specific ICM criteria must be considered for shoulder arthroplasty.": "در این غربالگری مقدماتی از آستانه عددی یا امتیاز تشخیصی استفاده نمی‌شود. معیارهای MSIS 2011، ICM 2018 و EBJIS 2021 باید جداگانه ارزیابی شوند؛ در آرتروپلاستی شانه، معیار اختصاصی ICM شانه باید مدنظر باشد."
    };
    return translations[value] || value;
  };

  panShow("resultsPanel");

  panSetText(
    "resultStatus",
    analysis.synthesis.status === "preliminary"
      ? t.preliminary
      : t.complete
  );

  panSetText("diagnosticSummary", t.warning);

  const redFlags = pan$("redFlagResults");
  if (redFlags) {
    const localizedAlerts = lang === "fa"
      ? analysis.alerts.map(item => {
          if (item.startsWith("Possible wound complication")) return "احتمال عارضه زخم یا مسیر سینوسی وجود دارد؛ ارزیابی فوری و بررسی وضعیت زخم لازم است.";
          if (item.startsWith("Fever reported")) return "تب گزارش شده است؛ عفونت و بیماری سیستمیک باید ارزیابی شود.";
          if (item.startsWith("Possible acute fracture")) return "احتمال شکستگی حاد وجود دارد؛ تصویربرداری و ایمنی تحمل وزن بررسی شود.";
          if (item.startsWith("Possible dislocation")) return "احتمال دررفتگی وجود دارد؛ ارزیابی بالینی و تصویربرداری سریع لازم است.";
          return item;
        })
      : analysis.alerts;
    redFlags.innerHTML = panRenderList(
      localizedAlerts,
      lang === "fa" ? "هشدار اختصاصی ثبت نشده است." : "No specific alert documented."
    );
  }

  const diff = pan$("differentialResults");
  if (diff) {
    diff.innerHTML = panRenderDifferential(
      analysis.differential,
      lang
    );
  }

  const pji = pan$("pjiResults");
  if (pji) {
    pji.innerHTML = `
      <div class="pan-evidence-card">
        <h3>${panEscape(t.pji)}</h3>
        <p>${panEscape(localizePji(analysis.pji.interpretation))}</p>
        ${panRenderList(analysis.pji.flags, t.noData)}
        <p><strong>${lang === "fa" ? "نتایج ثبت‌شده:" : "Recorded results:"}</strong></p>
        ${panRenderList(analysis.pji.recordedResults, t.noData)}
        <p><strong>${lang === "fa" ? "اطلاعات مفقود:" : "Missing:"}</strong>
          ${panEscape(analysis.pji.missing.join(", ") || t.noData)}
        </p>
        <p>${panEscape(lang === "fa"
          ? (analysis.pji.shoulder
            ? "عفونت شانه نیازمند تفسیر اختصاصی است. Cutibacterium acnes و سایر میکروارگانیسم‌های کم‌حدت ممکن است با علائم خفیف و مارکرهای التهابی طبیعی همراه باشند. محدودیت‌های آسپیراسیون، تعداد نمونه‌ها و نیاز به کشت طولانی‌مدت را در صورت اندیکاسیون بررسی کنید. آستانه‌های هیپ و زانو را برای شانه به‌کار نبرید."
            : "نتایج سرمی و مایع مفصلی باید بر اساس مفصل، حاد یا مزمن بودن و چارچوب تشخیصی معتبر تفسیر شوند. ESR یا CRP طبیعی به‌تنهایی عفونت را رد نمی‌کند. آسپیراسیون خشک، کشت منفی یا نتیجه منفی منفرد نیز به‌تنهایی ردکننده عفونت نیست.")
          : analysis.pji.caveat)}</p>
        <p><strong>${panEscape(localizePji(analysis.pji.formalCriteria))}</strong></p>
      </div>
    `;
  }

  const missing = pan$("missingResults");
  if (missing) {
    const allMissing = [
      ...analysis.missing,
      ...analysis.differential.flatMap(x => x.missing)
    ];

    missing.innerHTML = panRenderList(
      [...new Set(allMissing)],
      lang === "fa" ? "اطلاعات ضروری مفقودی ثبت نشده است." : "No additional missing information identified."
    );
  }

  const next = pan$("nextSteps");
  if (next) {
    const localizedNextSteps = lang === "fa"
      ? analysis.synthesis.nextSteps.map(item => {
          if (item.startsWith("Complete infection evaluation")) return "در صورت اندیکاسیون بالینی، ارزیابی عفونت کامل شود. آزمایش‌های سرمی و مایع مفصلی در چارچوب اختصاصی همان مفصل تفسیر شوند.";
          if (item.startsWith("Review appropriate plain radiographs")) return "رادیوگرافی‌های مناسب بررسی و با تصاویر قبلی مقایسه شوند.";
          if (item.startsWith("Complete a focused joint-specific")) return "معاینه بالینی هدفمند و اختصاصی مفصل تکمیل شود.";
          if (item.startsWith("Compare serial radiographs")) return "رادیوگرافی‌های متوالی از نظر رادیولوسنسی پیشرونده، جابه‌جایی قطعه و استئولیز مقایسه شوند.";
          if (item.startsWith("Consider evaluation of extra-articular")) return "منابع خارج‌مفصلی و درد ارجاعی نیز بررسی شوند.";
          return "یافته‌های ثبت‌شده با تابلوی بالینی بیمار و بررسی‌های موجود تطبیق داده شوند.";
        })
      : analysis.synthesis.nextSteps;
    next.innerHTML = panRenderList(localizedNextSteps, t.noData);
  }

  const treatment = pan$("treatmentResults");
  if (treatment) {
    const localizedTreatment = lang === "fa"
      ? [
          "پیش از بررسی Revision، علت درد باید قابل شناسایی و از نظر بالینی با علائم و یافته‌ها همخوان باشد.",
          "تشخیص عفونت پروتز را از انتخاب راهبرد درمان عفونت جداگانه بررسی کنید.",
          "در صورت انتخاب جراحی، اندیکاسیون، رویکرد جراحی، راهبرد ایمپلنت و عوارض مرتبط مستند شوند.",
          "در موارد مناسب، درمان غیرجراحی نیز بررسی شود.",
          "تصمیم نهایی درمان بر عهده جراح معالج است."
        ]
      : analysis.synthesis.treatment;
    treatment.innerHTML = `
      ${panRenderList(localizedTreatment, t.noData)}
      <p class="pan-evidence-warning">${panEscape(analysis.noRevision || t.noAutoRevision)}</p>
    `;
  }

  const report = pan$("finalReport");
  if (report) {
    report.innerHTML = panBuildReport(lang);
  }

  const panel = pan$("resultsPanel");
  if (panel) {
    panel.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }
}

/* =========================
   15. ANALYSIS
========================= */

function panAnalyze() {
  if (!PAN_STATE.joint) {
    alert("Please select an arthroplasty type first.");
    return;
  }

  const data = panCollectData();

  PAN_STATE.selectedDiagnoses = panGetSelectedDiagnosesFromDOM();

  const missing = panMissingData(data);
  const alerts = panRedFlags(data);
  const pji = panPjiAssessment(data);
  const differential = panDifferentialReview(data);

  const synthesis = panClinicalSynthesis(
    data,
    differential,
    pji,
    missing,
    alerts
  );

  const analysis = {
    data,
    missing,
    alerts,
    pji,
    differential,
    synthesis,
    noRevision: PAN_TEXT[PAN_STATE.reportLanguage].noAutoRevision,
    createdAt: new Date().toISOString()
  };

  PAN_STATE.lastAnalysis = analysis;

  panRenderResults(analysis);
}/* =========================
   16. REPORT GENERATION
========================= */

function panBuildReport(language) {
  const analysis = PAN_STATE.lastAnalysis;
  if (!analysis) return "";

  const lang = language || PAN_STATE.reportLanguage;
  const fa = lang === "fa";
  const data = analysis.data;

  const title = fa
    ? "گزارش تصمیم‌یار آرتروپلاستی دردناک"
    : "Painful Arthroplasty Navigator Report";

  const labels = fa ? {
    joint: "نوع آرتروپلاستی",
    age: "سن",
    sex: "جنس",
    surgery: "تاریخ جراحی",
    revisions: "تعداد Revision قبلی",
    implant: "مدل ایمپلنت",
    pain: "ارزیابی درد",
    onset: "شروع درد",
    duration: "مدت درد",
    score: "شدت درد",
    location: "محل درد",
    pattern: "الگوی درد",
    exam: "معاینه بالینی",
    imaging: "تصویربرداری",
    history: "سوابق پزشکی",
    pji: "غربالگری عفونت",
    differential: "تحلیل تشخیص‌های افتراقی",
    treatment: "ملاحظات برنامه‌ریزی درمان",
    physician: "نظر جراح",
    disclaimer: "این گزارش تصمیم‌یار است و تشخیص قطعی محسوب نمی‌شود."
  } : {
    joint: "Arthroplasty type",
    age: "Age",
    sex: "Sex",
    surgery: "Index surgery date",
    revisions: "Previous revisions",
    implant: "Implant model",
    pain: "Pain assessment",
    onset: "Pain onset",
    duration: "Pain duration",
    score: "Pain score",
    location: "Pain location",
    pattern: "Pain pattern",
    exam: "Clinical examination",
    imaging: "Imaging",
    history: "Medical history",
    pji: "PJI screening",
    differential: "Differential diagnostic analysis",
    treatment: "Treatment planning considerations",
    physician: "Surgeon's assessment",
    disclaimer: "This report is decision support and does not establish a confirmed diagnosis."
  };

  const field = (label, value) => value
    ? `<p><strong>${panEscape(label)}:</strong> ${panEscape(value)}</p>`
    : "";

  const structured = [
    ...data.structured.exam,
    ...data.structured.imaging
  ];

  const statusText = status => {
    if (!fa) return status;
    return ({
      "Normal": "طبیعی",
      "Abnormal": "غیرطبیعی",
      "Not assessed": "ارزیابی نشده"
    })[status] || status;
  };

  const differentialStatusText = status => {
    if (!fa) return status;
    return ({
      "Conflicting findings": "یافته‌های متعارض",
      "Evidence documented, not diagnostic": "شواهد ثبت شده، اما تشخیصی نیست",
      "Some evidence against, not excluded": "برخی شواهد مخالف وجود دارد، اما تشخیص رد نشده است",
      "Insufficient information": "اطلاعات ناکافی",
      "No specific evidence documented": "شواهد اختصاصی ثبت نشده است"
    })[status] || status;
  };

  const structuredHtml = structured
    .filter(x => x.status !== "not_assessed" || x.detail)
    .map(x => `
      <li>
        <strong>${panEscape(x.finding)}</strong>:
        ${panEscape(statusText(x.statusLabel))}
        ${x.detail ? ` | ${panEscape(x.detail)}` : ""}
      </li>
    `).join("");

  const differentialHtml = analysis.differential.map(item => `
    <section class="pan-report-diagnosis">
      <h4>${panEscape(panTranslateDiagnosis(item.diagnosis, lang))}</h4>
      <p><strong>${fa ? "وضعیت" : "Status"}:</strong> ${panEscape(differentialStatusText(item.status))}</p>
      <p><strong>${fa ? "شواهد مؤید" : "Supporting evidence"}:</strong></p>
      ${panRenderList(item.support, fa ? "ثبت نشده" : "None documented")}
      <p><strong>${fa ? "شواهد مخالف" : "Evidence against"}:</strong></p>
      ${panRenderList(item.against, fa ? "ثبت نشده" : "None documented")}
      <p><strong>${fa ? "اطلاعات مفقود" : "Missing information"}:</strong></p>
      ${panRenderList(item.missing, fa ? "ثبت نشده" : "None documented")}
    </section>
  `).join("");

  return `
    <div class="pan-report-document" dir="${fa ? "rtl" : "ltr"}">
      <h2>${panEscape(title)}</h2>
      <p><strong>AI-assisted design by Dr. Soheil Mehdipoor</strong></p>
      <p>${panEscape(analysis.createdAt)}</p>

      <h3>${panEscape(labels.joint)}</h3>
      <p>${panEscape(PAN_JOINT_LABELS[data.joint])}</p>

      <h3>${panEscape(labels.age)} / ${panEscape(labels.sex)}</h3>
      ${field(labels.age, data.patientAge)}
      ${field(labels.sex, data.patientSex)}
      ${field(labels.surgery, data.surgeryDate)}
      ${field(labels.revisions, data.revisionCount)}
      ${field(labels.implant, data.implantModel)}
      ${field(fa ? "نوع فیکساسیون" : "Fixation", data.fixation)}

      <h3>${panEscape(labels.pain)}</h3>
      ${field(labels.onset, data.painOnset)}
      ${field(labels.duration, data.painDuration)}
      ${field(labels.score, data.painScore)}
      ${field(labels.location, data.painLocation)}
      ${field(labels.pattern, data.painPattern)}

      <h3>${panEscape(labels.exam)}</h3>
      ${field(labels.exam, data.physicalExam)}
      <ul>${structuredHtml}</ul>

      <h3>${panEscape(labels.imaging)}</h3>
      ${field(labels.imaging, data.imaging)}
      ${field(fa ? "آزمایش‌ها و بررسی‌های تکمیلی" : "Additional tests", data.additionalTests)}

      <h3>${panEscape(labels.history)}</h3>
      ${field(labels.history, data.medicalHistory)}

      <h3>${panEscape(labels.pji)}</h3>
      <p>${panEscape(fa
        ? (analysis.pji.flags.length
          ? "اطلاعات بالقوه نگران‌کننده ثبت شده است. این بخش صرفاً یادآور غربالگری است و تشخیص محسوب نمی‌شود."
          : "بر اساس علائم و اطلاعات کشت ثبت‌شده، هشدار مثبت مشخصی شناسایی نشد؛ با این حال عفونت پروتز رد نمی‌شود.")
        : analysis.pji.interpretation)}</p>
      ${panRenderList(analysis.pji.flags, fa ? "هشدار اختصاصی ثبت نشده است" : "No specific alert documented")}
      <p><strong>${fa ? "نتایج ثبت‌شده:" : "Recorded results:"}</strong></p>
      ${panRenderList(analysis.pji.recordedResults, fa ? "اطلاعاتی ثبت نشده است" : "No data entered")}
      <p><strong>${fa ? "اطلاعات مفقود:" : "Missing information:"}</strong> ${panEscape(analysis.pji.missing.join(", ") || (fa ? "موردی ثبت نشده است" : "None identified"))}</p>
      <p>${panEscape(fa
        ? (analysis.pji.shoulder
          ? "عفونت شانه نیازمند تفسیر اختصاصی است. Cutibacterium acnes و سایر میکروارگانیسم‌های کم‌حدت ممکن است با علائم خفیف و مارکرهای التهابی طبیعی همراه باشند. محدودیت‌های آسپیراسیون، تعداد نمونه‌ها و نیاز به کشت طولانی‌مدت را در صورت اندیکاسیون بررسی کنید. آستانه‌های هیپ و زانو را برای شانه به‌کار نبرید."
          : "نتایج سرمی و مایع مفصلی باید بر اساس مفصل، حاد یا مزمن بودن و چارچوب تشخیصی معتبر تفسیر شوند. ESR یا CRP طبیعی به‌تنهایی عفونت را رد نمی‌کند. آسپیراسیون خشک، کشت منفی یا نتیجه منفی منفرد نیز به‌تنهایی ردکننده عفونت نیست.")
        : analysis.pji.caveat)}</p>
      <p>${panEscape(fa
        ? "در این غربالگری مقدماتی از آستانه عددی یا امتیاز تشخیصی استفاده نمی‌شود. معیارهای MSIS 2011، ICM 2018 و EBJIS 2021 باید جداگانه ارزیابی شوند؛ در آرتروپلاستی شانه، معیار اختصاصی ICM شانه باید مدنظر باشد."
        : analysis.pji.formalCriteria)}</p>

      <h3>${panEscape(labels.differential)}</h3>
      ${differentialHtml}

      <h3>${fa ? "هشدارهای بالینی" : "Clinical alerts"}</h3>
      ${panRenderList(analysis.alerts, fa ? "موردی ثبت نشده است" : "None documented")}

      <h3>${fa ? "اقدامات بعدی" : "Suggested next steps"}</h3>
      ${panRenderList(analysis.synthesis.nextSteps, "")}

      <h3>${panEscape(labels.treatment)}</h3>
      ${panRenderList(fa
        ? [
            "پیش از بررسی Revision، علت درد باید قابل شناسایی و از نظر بالینی با علائم و یافته‌ها همخوان باشد.",
            "تشخیص عفونت پروتز را از انتخاب راهبرد درمان عفونت جداگانه بررسی کنید.",
            "در صورت انتخاب جراحی، اندیکاسیون، رویکرد جراحی، راهبرد ایمپلنت و عوارض مرتبط مستند شوند.",
            "در موارد مناسب، درمان غیرجراحی نیز بررسی شود.",
            "تصمیم نهایی درمان بر عهده جراح معالج است.",
            "صرف وجود درد، بدون علت قابل شناسایی و تطابق بالینی، مبنای کافی برای توصیه جراحی Revision نیست."
          ]
        : [
            ...analysis.synthesis.treatment,
            analysis.noRevision || PAN_TEXT.en.noAutoRevision
          ], "")}

      <h3>${panEscape(labels.physician)}</h3>
      ${field(labels.physician, data.surgeonAssessment)}
      ${field(fa ? "توضیحات بالینی" : "Clinical comments", data.clinicalComments)}

      <hr>
      <p><strong>${panEscape(labels.disclaimer)}</strong></p>
      <p>${panEscape(fa
        ? "تصمیم نهایی تشخیصی و درمانی بر عهده پزشک معالج است."
        : "Final diagnostic and treatment decisions remain the responsibility of the treating physician.")}</p>
    </div>
  `;
}

/* =========================
   17. REPORT LANGUAGE
========================= */

function panSetReportLanguage(language) {
  if (!["en", "fa"].includes(language)) return;

  PAN_STATE.reportLanguage = language;

  if (PAN_STATE.lastAnalysis) {
    PAN_STATE.lastAnalysis.noRevision = PAN_TEXT[language].noAutoRevision;
    panRenderResults(PAN_STATE.lastAnalysis);
    panShow("finalReport");
    const report = pan$("finalReport");
    if (report) report.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/* =========================
   18. CLEAR / RESET
========================= */

function panClearForm() {
  const form = pan$("panForm");
  if (form) form.reset();

  document.querySelectorAll(
    '.pan-structured-field input[type="radio"]'
  ).forEach(radio => {
    radio.checked = radio.value === "not_assessed";
  });

  document.querySelectorAll(".pan-field-detail").forEach(input => {
    input.value = "";
  });

  PAN_STATE.selectedDiagnoses = [];
  PAN_STATE.lastAnalysis = null;

  panHide("resultsPanel");
}

function panReset() {
  panClearForm();

  PAN_STATE.joint = null;

  document.querySelectorAll(".joint-card").forEach(card => {
    card.classList.remove("active");
  });

  const container = pan$("jointSpecificFields");
  if (container) container.innerHTML = "";

  const diagnoses = pan$("diagnosisOptions");
  if (diagnoses) diagnoses.innerHTML = "";

  panHide("assessmentPanel");
  panHide("resultsPanel");
}

/* =========================
   19. QUICK OPTIONS
========================= */

function panApplyQuickOption(button) {
  const targetId = button.dataset.target;
  const value = button.dataset.value;

  const target = pan$(targetId);
  if (!target) return;

  target.value = value;
  target.dispatchEvent(new Event("input", { bubbles: true }));
}

function panInitializeQuickOptions() {
  document.querySelectorAll("[data-target][data-value]")
    .forEach(button => {
      button.addEventListener("click", () => {
        panApplyQuickOption(button);
      });
    });
}

/* =========================
   20. SPEECH TO TEXT
========================= */

let PAN_ACTIVE_RECOGNITION = null;

function panStartVoiceInput(button) {
  const targetId = button.dataset.target || button.dataset.voiceTarget;
  const target = pan$(targetId);

  if (!target) return;

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("Speech recognition is not supported by this browser.");
    return;
  }

  if (PAN_ACTIVE_RECOGNITION) {
    try { PAN_ACTIVE_RECOGNITION.stop(); } catch (_) {}
  }

  const recognition = new SpeechRecognition();
  PAN_ACTIVE_RECOGNITION = recognition;

  recognition.lang = button.dataset.lang || "fa-IR";
  recognition.interimResults = false;
  recognition.continuous = false;

  button.classList.add("recording");
  button.disabled = true;

  recognition.onresult = event => {
    const transcript = event.results[0][0].transcript;
    target.value = target.value
      ? `${target.value} ${transcript}`
      : transcript;

    target.dispatchEvent(new Event("input", { bubbles: true }));
  };

  recognition.onerror = () => {
    alert("Voice recognition failed. Please enter the text manually.");
  };

  recognition.onend = () => {
    button.classList.remove("recording");
    button.disabled = false;
    if (PAN_ACTIVE_RECOGNITION === recognition) PAN_ACTIVE_RECOGNITION = null;
  };

  try {
    recognition.start();
  } catch (error) {
    button.classList.remove("recording");
    button.disabled = false;
    alert("Voice recognition could not be started. Please enter the text manually.");
  }
}

function panInitializeVoice() {
  document.querySelectorAll(".pan-voice-btn, .voice-btn").forEach(button => {
    button.addEventListener("click", () => {
      panStartVoiceInput(button);
    });
  });
}

/* =========================
   21. BUTTONS AND EVENTS
========================= */

function panInitialize() {
  if (PAN_STATE.initialized) return;
  PAN_STATE.initialized = true;

  document.querySelectorAll(".joint-card").forEach(card => {
    card.addEventListener("click", () => {
      panSelectJoint(card.dataset.joint);
    });
  });

  const analyze = pan$("analyzeBtn");
  if (analyze) {
    analyze.addEventListener("click", panAnalyze);
  }

  const clear = pan$("clearBtn");
  if (clear) {
    clear.addEventListener("click", panClearForm);
  }

  const reset = pan$("resetBtn");
  if (reset) {
    reset.addEventListener("click", panReset);
  }

  const en = pan$("reportEnBtn");
  if (en) {
    en.addEventListener("click", () => {
      panSetReportLanguage("en");
    });
  }

  const fa = pan$("reportFaBtn");
  if (fa) {
    fa.addEventListener("click", () => {
      panSetReportLanguage("fa");
    });
  }

  const print = pan$("printBtn");
  if (print) {
    print.addEventListener("click", () => {
      if (!PAN_STATE.lastAnalysis) {
        alert("Please analyze the case before printing.");
        return;
      }

      const report = pan$("finalReport");
      if (report) {
        report.innerHTML = panBuildReport(PAN_STATE.reportLanguage);
        report.classList.remove("hidden");
      }

      window.print();
    });
  }

  panInitializeQuickOptions();
  panInitializeVoice();
}

/* =========================
   22. GLOBAL FUNCTIONS
   Kept for compatibility with HTML.
========================= */

window.panSelectJoint = panSelectJoint;
window.panAnalyze = panAnalyze;
window.panCollectData = panCollectData;
window.panBuildReport = panBuildReport;
window.panClearForm = panClearForm;
window.panReset = panReset;
window.panSetReportLanguage = panSetReportLanguage;

/* =========================
   23. START
========================= */

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", panInitialize);
} else {
  panInitialize();
}
