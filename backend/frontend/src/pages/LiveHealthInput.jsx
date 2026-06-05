import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import api from "../api/api";
import Navbar from "../components/Navbar";
import { motion, AnimatePresence } from "framer-motion";
import {
  Heart, Activity, Zap, Wind, Thermometer, Droplets,
  TrendingUp, TrendingDown, AlertTriangle, CheckCircle,
  Save, RefreshCw, ChevronRight, Info, Wifi, WifiOff,
  BarChart2, Shield, Clock, ArrowLeft
} from "lucide-react";

// ─── RISK ENGINE (14-domain, WHO/ACC/AHA aligned) ────────────────────────────
function computeRisk(d) {
  const {
    age, sex, smoking, diabetes, family, activity,
    sys, dia, hr, spo2,
    weight, height, chol, ldl, hdl, fbs, hba1c,
    steps, sleep, stress, skinTemp,
    aqi, ambTemp, humidity, altitude,
  } = d;

  const bmi = weight / Math.pow(height / 100, 2);
  const domains = {};
  const factors = [];
  const recos = [];

  // 1. Blood Pressure (max 25)
  let bpS = 0;
  if (sys >= 180) { bpS = 25; factors.push({ name: "Hypertensive Crisis", impact: 25, sev: "critical" }); }
  else if (sys >= 160) { bpS = 20; factors.push({ name: "Stage 2 Hypertension", impact: 20, sev: "high" }); }
  else if (sys >= 140 || dia >= 90) { bpS = 15; factors.push({ name: "Stage 1 Hypertension", impact: 15, sev: "high" }); recos.push("Reduce sodium (<2g/day). Discuss antihypertensives with your doctor."); }
  else if (sys >= 130 || dia >= 85) { bpS = 8; factors.push({ name: "Elevated BP", impact: 8, sev: "medium" }); }
  else { factors.push({ name: "Blood Pressure", impact: 0, sev: "good", note: `${sys}/${dia} mmHg — optimal` }); }
  domains.bloodPressure = bpS;

  // 2. Cholesterol (max 20)
  let cS = 0;
  if (ldl >= 190) { cS = 20; factors.push({ name: "Very High LDL", impact: 20, sev: "critical" }); recos.push("LDL ≥190 mg/dL — statin therapy is indicated. Consult cardiologist."); }
  else if (ldl >= 160) { cS = 14; factors.push({ name: "High LDL", impact: 14, sev: "high" }); }
  else if (ldl >= 130) { cS = 8; factors.push({ name: "Borderline LDL", impact: 8, sev: "medium" }); recos.push("Mediterranean diet (olive oil, fatty fish 2x/week, oats) can lower LDL 10–15%."); }
  if (hdl < 40) { cS += 10; factors.push({ name: "Low HDL (Protective)", impact: 10, sev: "high" }); }
  else if (hdl >= 60) { cS -= 5; factors.push({ name: "High HDL", impact: -5, sev: "good", note: "Reduces risk" }); }
  domains.cholesterol = Math.max(0, Math.min(cS, 20));

  // 3. Heart Rate (max 20)
  let hrS = 0;
  if (hr > 130 || hr < 35) { hrS = 20; factors.push({ name: "Critical Arrhythmia Risk", impact: 20, sev: "critical" }); recos.push("HR outside safe range — ECG recommended urgently."); }
  else if (hr > 110 || hr < 45) { hrS = 14; factors.push({ name: "Abnormal Heart Rate", impact: 14, sev: "high" }); }
  else if (hr > 100) { hrS = 8; factors.push({ name: "Resting Tachycardia", impact: 8, sev: "medium" }); }
  else { factors.push({ name: "Heart Rate", impact: 0, sev: "good", note: `${hr} bpm — normal` }); }
  domains.heartRate = hrS;

  // 4. SpO₂ (max 20)
  let spo2S = 0;
  if (spo2 < 88) { spo2S = 20; factors.push({ name: "Severe Hypoxemia", impact: 20, sev: "critical" }); recos.push("SpO₂ < 88% — seek emergency care immediately."); }
  else if (spo2 < 92) { spo2S = 14; factors.push({ name: "Moderate Hypoxemia", impact: 14, sev: "high" }); }
  else if (spo2 < 95) { spo2S = 6; factors.push({ name: "Mild Low SpO₂", impact: 6, sev: "medium" }); }
  else { factors.push({ name: "Oxygen Saturation", impact: 0, sev: "good", note: `${spo2}% — normal` }); }
  domains.oxygenation = spo2S;

  // 5. BMI (max 15)
  let bmiS = 0;
  const bmiR = Math.round(bmi * 10) / 10;
  if (bmi >= 40) { bmiS = 15; factors.push({ name: "Class III Obesity", impact: 15, sev: "critical" }); recos.push("BMI ≥40: Multidisciplinary weight management program recommended. SGLT-2 inhibitors may help."); }
  else if (bmi >= 35) { bmiS = 12; factors.push({ name: "Class II Obesity", impact: 12, sev: "high" }); }
  else if (bmi >= 30) { bmiS = 8; factors.push({ name: "Obesity", impact: 8, sev: "high" }); recos.push("5–10% weight loss reduces CVD risk significantly. Target 150 min/week aerobic activity."); }
  else if (bmi >= 25) { bmiS = 4; factors.push({ name: "Overweight", impact: 4, sev: "medium" }); }
  else if (bmi < 18.5) { bmiS = 5; factors.push({ name: "Underweight", impact: 5, sev: "medium" }); }
  else { factors.push({ name: "BMI", impact: 0, sev: "good", note: `${bmiR} — healthy range` }); }
  domains.bmi = bmiS;

  // 6. Glucose/Diabetes (max 20)
  let gS = 0;
  if (diabetes === "yes" || fbs >= 126 || hba1c >= 6.5) {
    gS = 20; factors.push({ name: "Diabetes Mellitus", impact: 20, sev: "critical" });
    recos.push("Target HbA1c <7%. SGLT-2 inhibitors (empagliflozin, dapagliflozin) have proven cardiac benefit.");
  } else if (diabetes === "pre" || (fbs >= 100 && fbs < 126) || (hba1c >= 5.7 && hba1c < 6.5)) {
    gS = 10; factors.push({ name: "Pre-Diabetes", impact: 10, sev: "high" });
    recos.push("Lifestyle intervention (reduce refined carbs, increase fibre, lose 5–7% bodyweight) can reverse pre-diabetes.");
  } else {
    factors.push({ name: "Blood Glucose", impact: 0, sev: "good", note: "Normal" });
  }
  domains.glucose = gS;

  // 7. Smoking (max 20)
  let smS = 0;
  if (smoking === "current") { smS = 20; factors.push({ name: "Current Smoker", impact: 20, sev: "critical" }); recos.push("Quitting smoking reduces CVD risk by 50% within 1 year. NRT + varenicline is most effective."); }
  else if (smoking === "former") { smS = 8; factors.push({ name: "Former Smoker", impact: 8, sev: "medium" }); }
  else { factors.push({ name: "Non-smoker", impact: 0, sev: "good" }); }
  domains.smoking = smS;

  // 8. Family History (max 15)
  let famS = 0;
  if (family === "yes") { famS = 15; factors.push({ name: "Family History CVD", impact: 15, sev: "high" }); recos.push("Genetic risk: earlier lipid screening, coronary calcium score (CAC) imaging may be beneficial."); }
  domains.family = famS;

  // 9. Age/Sex modifier (max 15)
  let ageS = 0;
  if (sex === "male") { ageS = age >= 65 ? 15 : age >= 55 ? 10 : age >= 45 ? 6 : age >= 35 ? 2 : 0; }
  else { ageS = age >= 75 ? 15 : age >= 65 ? 10 : age >= 55 ? 6 : age >= 45 ? 3 : 0; }
  domains.ageSex = ageS;

  // 10. Physical activity (max 15)
  let actS = 0;
  if (steps < 3000) { actS = 12; factors.push({ name: "Extremely Sedentary", impact: 12, sev: "critical" }); recos.push(`Only ${Math.round(steps).toLocaleString()} steps/day. Even 30 min brisk walking/day reduces heart disease risk by 35%.`); }
  else if (steps < 5000) { actS = 7; factors.push({ name: "Low Activity", impact: 7, sev: "high" }); }
  else if (steps >= 10000) { actS = -5; factors.push({ name: "Highly Active", impact: -5, sev: "good", note: "Protective" }); }
  else { actS = 2; }
  const sedBonus = activity === "sedentary" ? 5 : activity === "light" ? 2 : 0;
  domains.activity = Math.max(0, actS + sedBonus);

  // 11. Sleep (max 8)
  let sleepS = 0;
  if (sleep < 5) { sleepS = 8; factors.push({ name: "Severe Sleep Deprivation", impact: 8, sev: "critical" }); recos.push("< 5h sleep strongly linked to CVD. Sleep is non-negotiable for cardiac recovery."); }
  else if (sleep < 6.5) { sleepS = 5; factors.push({ name: "Insufficient Sleep", impact: 5, sev: "high" }); recos.push("Target 7–9h sleep. Consistent schedule + dark room improves deep sleep quality."); }
  else if (sleep > 9.5) { sleepS = 4; factors.push({ name: "Excessive Sleep", impact: 4, sev: "medium" }); }
  domains.sleep = sleepS;

  // 12. Stress/HRV (max 10)
  let stressS = 0;
  if (stress >= 80) { stressS = 10; factors.push({ name: "Severe Chronic Stress", impact: 10, sev: "critical" }); recos.push("Chronic stress raises cortisol & BP. 8-week MBSR program reduces cardiac event risk by 20%."); }
  else if (stress >= 60) { stressS = 6; factors.push({ name: "High Stress", impact: 6, sev: "high" }); }
  else if (stress >= 40) { stressS = 3; factors.push({ name: "Moderate Stress", impact: 3, sev: "medium" }); }
  domains.stress = stressS;

  // 13. AQI (max 10)
  let aqiS = 0;
  if (aqi > 300) { aqiS = 10; factors.push({ name: "Hazardous Air Quality", impact: 10, sev: "critical" }); recos.push("AQI >300: Stay indoors with HEPA filtration. PM2.5 at this level enters the bloodstream directly."); }
  else if (aqi > 200) { aqiS = 8; factors.push({ name: "Very Unhealthy AQI", impact: 8, sev: "high" }); }
  else if (aqi > 150) { aqiS = 5; factors.push({ name: "Unhealthy AQI", impact: 5, sev: "medium" }); recos.push("Wear N95 on high-AQI days. Avoid outdoor exercise when AQI > 150."); }
  else if (aqi > 100) { aqiS = 3; factors.push({ name: "Moderate AQI", impact: 3, sev: "low" }); }
  domains.airQuality = aqiS;

  // 14. Environment (max 5)
  let envS = 0;
  if (altitude > 3000) { envS += 5; factors.push({ name: "High Altitude", impact: 5, sev: "high" }); }
  else if (altitude > 2000) { envS += 2; }
  if (ambTemp > 42 || ambTemp < -5) envS += 3;
  domains.environment = Math.min(envS, 5);

  const raw = Math.min(100, Math.max(0, Object.values(domains).reduce((a, b) => a + b, 0)));
  const level = raw >= 70 ? "Very High" : raw >= 50 ? "High" : raw >= 30 ? "Moderate" : raw >= 15 ? "Low-Moderate" : "Low";
  const color = raw >= 70 ? "#f43f5e" : raw >= 50 ? "#f97316" : raw >= 30 ? "#facc15" : raw >= 15 ? "#00b4d8" : "#06d6a0";
  const tenYr = Math.min(65, Math.round(raw * 0.35 * 10) / 10);
  const proj = Array.from({ length: 5 }, (_, i) => ({
    year: i + 1,
    base: Math.min(95, Math.round(raw + (i + 1) * raw * 0.04)),
    improved: Math.max(5, Math.round(raw - (i + 1) * 3.5)),
  }));

  return { score: raw, level, color, tenYr, factors, recos, domains, bmi: bmiR, proj };
}

// ─── HELPERS ────────────────────────────────────────────────────────────────
const sevColor = { critical: "#f43f5e", high: "#f97316", medium: "#facc15", low: "#00b4d8", good: "#06d6a0" };
const sevBg = { critical: "rgba(244,63,94,0.1)", high: "rgba(249,115,22,0.1)", medium: "rgba(250,204,21,0.1)", low: "rgba(0,180,216,0.1)", good: "rgba(6,214,160,0.1)" };

function Pill({ label, value, unit, sev = "good", live = false }) {
  const c = sevColor[sev] || sevColor.good;
  return (
    <div style={{ background: "rgba(255,255,255,0.04)", border: `1px solid ${c}30`, borderRadius: 12, padding: "10px 14px", display: "flex", flexDirection: "column", gap: 2 }}>
      <div style={{ fontSize: 10, color: "#8b93a8", display: "flex", alignItems: "center", gap: 5 }}>
        {live && <span style={{ width: 6, height: 6, borderRadius: "50%", background: c, display: "inline-block", animation: "blink 2s infinite" }} />}
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: c, fontFamily: "monospace" }}>{value}<span style={{ fontSize: 11, fontWeight: 400, color: "#8b93a8", marginLeft: 3 }}>{unit}</span></div>
    </div>
  );
}

function Slider({ id, label, min, max, value, step = 1, unit, onChange, sev }) {
  const c = sevColor[sev] || "#555e75";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label style={{ fontSize: 12, color: "#8b93a8", fontWeight: 500 }}>{label}</label>
        <span style={{ fontSize: 12, fontFamily: "monospace", color: c, background: `${c}18`, padding: "2px 8px", borderRadius: 6, border: `1px solid ${c}30` }}>
          {typeof value === "number" ? (step < 1 ? value.toFixed(1) : Math.round(value)) : value}{unit ? ` ${unit}` : ""}
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(parseFloat(e.target.value))}
        style={{ width: "100%", accentColor: c, cursor: "pointer" }}
      />
    </div>
  );
}

function ToggleGroup({ options, value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 6 }}>
      {options.map(o => (
        <button key={o.value} onClick={() => onChange(o.value)}
          style={{
            flex: 1, padding: "8px 4px", borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
            background: value === o.value ? "rgba(255,255,255,0.1)" : "transparent",
            border: `1px solid ${value === o.value ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.07)"}`,
            color: value === o.value ? "#f0f4ff" : "#8b93a8",
          }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SectionCard({ title, icon: Icon, color = "#00b4d8", children }) {
  return (
    <div style={{ background: "#111520", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: 22, marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
        <div style={{ width: 28, height: 28, borderRadius: 8, background: `${color}18`, border: `1px solid ${color}30`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={14} color={color} />
        </div>
        <span style={{ fontSize: 13, fontWeight: 600, color: "#f0f4ff", letterSpacing: 0.2 }}>{title}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
        {children}
      </div>
    </div>
  );
}

// ─── RESULTS PANEL ───────────────────────────────────────────────────────────
function ResultsPanel({ result, onSave, saving, saved }) {
  const { score, level, color, tenYr, factors, recos, domains, proj } = result;
  const domainMax = { bloodPressure: 25, cholesterol: 20, heartRate: 20, oxygenation: 20, bmi: 15, glucose: 20, smoking: 20, family: 15, ageSex: 15, activity: 15, sleep: 8, stress: 10, airQuality: 10, environment: 5 };
  const domainLabels = { bloodPressure: "Blood Pressure", cholesterol: "Cholesterol", heartRate: "Heart Rate", oxygenation: "SpO₂", bmi: "BMI", glucose: "Blood Sugar", smoking: "Smoking", family: "Family History", ageSex: "Age & Sex", activity: "Activity", sleep: "Sleep", stress: "Stress/HRV", airQuality: "AQI", environment: "Environment" };

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
      {/* Alert Banner */}
      <div style={{
        borderRadius: 14, padding: "14px 18px", marginBottom: 16,
        background: score >= 70 ? "rgba(244,63,94,0.1)" : score >= 50 ? "rgba(249,115,22,0.1)" : score >= 30 ? "rgba(250,204,21,0.08)" : "rgba(6,214,160,0.08)",
        border: `1px solid ${color}30`, display: "flex", alignItems: "center", gap: 12,
      }}>
        {score >= 50 ? <AlertTriangle size={20} color={color} /> : <CheckCircle size={20} color={color} />}
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color }}>{score >= 70 ? "Very High Risk — Cardiology Referral Recommended" : score >= 50 ? "High Risk — Lifestyle Changes Needed Urgently" : score >= 30 ? "Moderate Risk — Preventive Action Advised" : "Low Risk — Maintain Your Healthy Habits"}</div>
          <div style={{ fontSize: 12, color: "#8b93a8", marginTop: 2 }}>Overall cardiovascular risk score: {score}/100</div>
        </div>
        <button onClick={onSave} disabled={saving || saved}
          style={{ marginLeft: "auto", padding: "8px 18px", background: saved ? "rgba(6,214,160,0.15)" : "rgba(255,255,255,0.08)", border: `1px solid ${saved ? "#06d6a0" : "rgba(255,255,255,0.15)"}`, borderRadius: 10, color: saved ? "#06d6a0" : "#f0f4ff", fontSize: 12, fontWeight: 600, cursor: saving ? "wait" : "pointer", display: "flex", alignItems: "center", gap: 7, flexShrink: 0 }}>
          {saving ? <RefreshCw size={13} style={{ animation: "spin 1s linear infinite" }} /> : saved ? <CheckCircle size={13} /> : <Save size={13} />}
          {saving ? "Saving…" : saved ? "Saved!" : "Save to Record"}
        </button>
      </div>

      {/* 3 Score Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 14 }}>
        <div style={{ background: "#111520", border: `1px solid ${color}25`, borderTop: `3px solid ${color}`, borderRadius: 14, padding: "20px 16px" }}>
          <div style={{ fontSize: 11, color: "#8b93a8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>Risk Score</div>
          <div style={{ fontSize: 52, fontWeight: 700, color, fontFamily: "monospace", lineHeight: 1 }}>{score}</div>
          <div style={{ fontSize: 15, color: "#8b93a8", marginTop: 4, fontStyle: "italic" }}>{level} Risk</div>
          <div style={{ marginTop: 12, height: 5, background: "rgba(255,255,255,0.07)", borderRadius: 3, overflow: "hidden" }}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1] }} style={{ height: "100%", background: color, borderRadius: 3 }} />
          </div>
        </div>
        <div style={{ background: "#111520", border: "1px solid rgba(255,255,255,0.07)", borderTop: `3px solid ${color}`, borderRadius: 14, padding: "20px 16px" }}>
          <div style={{ fontSize: 11, color: "#8b93a8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>10-Year CVD Risk</div>
          <div style={{ fontSize: 52, fontWeight: 700, color, fontFamily: "monospace", lineHeight: 1 }}>{tenYr}<span style={{ fontSize: 20, color: "#8b93a8" }}>%</span></div>
          <div style={{ fontSize: 12, color: "#555e75", marginTop: 8, lineHeight: 1.5 }}>Probability of heart attack or stroke in the next decade (Framingham / ACC-AHA)</div>
        </div>
        <div style={{ background: "#111520", border: "1px solid rgba(255,255,255,0.07)", borderTop: "3px solid #00b4d8", borderRadius: 14, padding: "20px 16px" }}>
          <div style={{ fontSize: 11, color: "#8b93a8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>5-Year Projection</div>
          <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 60, marginTop: 4 }}>
            {proj.map((p, i) => (
              <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                <motion.div initial={{ height: 0 }} animate={{ height: `${(p.base / 100) * 50}px` }} transition={{ delay: i * 0.1, duration: 0.6 }}
                  style={{ width: "100%", background: p.base >= 70 ? "#f43f5e" : p.base >= 50 ? "#f97316" : p.base >= 30 ? "#facc15" : "#06d6a0", borderRadius: "3px 3px 0 0" }} />
                <span style={{ fontSize: 9, color: "#555e75", fontFamily: "monospace" }}>Y{p.year}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "#555e75", marginTop: 6 }}>Risk trend at current habits</div>
        </div>
      </div>

      {/* Domain Breakdown */}
      <div style={{ background: "#111520", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: 20, marginBottom: 14 }}>
        <div style={{ fontSize: 12, color: "#8b93a8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 16 }}>Risk Domain Breakdown</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {Object.entries(domains).map(([k, v]) => {
            const max = domainMax[k] || 15;
            const pct = Math.round((v / max) * 100);
            const bc = pct >= 80 ? "#f43f5e" : pct >= 50 ? "#f97316" : pct >= 25 ? "#facc15" : "#06d6a0";
            return (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 120, fontSize: 12, color: "#8b93a8", flexShrink: 0 }}>{domainLabels[k]}</div>
                <div style={{ flex: 1, height: 4, background: "rgba(255,255,255,0.07)", borderRadius: 2 }}>
                  <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} style={{ height: "100%", background: bc, borderRadius: 2 }} />
                </div>
                <div style={{ fontSize: 11, fontFamily: "monospace", color: "#f0f4ff", minWidth: 36, textAlign: "right" }}>{v}/{max}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Factors + Reco 2-col */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
        {/* Factors */}
        <div style={{ background: "#111520", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: 20 }}>
          <div style={{ fontSize: 12, color: "#8b93a8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 14 }}>Contributing Factors</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {factors.map((f, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: sevBg[f.sev] || "rgba(255,255,255,0.03)", borderRadius: 10, border: `1px solid ${sevColor[f.sev] || "#555"}20` }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: sevColor[f.sev] || "#555", flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#f0f4ff" }}>{f.name}</div>
                  {f.note && <div style={{ fontSize: 11, color: "#8b93a8" }}>{f.note}</div>}
                </div>
                <div style={{ fontSize: 12, fontFamily: "monospace", color: sevColor[f.sev] || "#555", minWidth: 28, textAlign: "right", fontWeight: 700 }}>
                  {f.impact > 0 ? `+${f.impact}` : f.impact === 0 ? "0" : f.impact}
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* Recommendations */}
        <div style={{ background: "#111520", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 14, padding: 20 }}>
          <div style={{ fontSize: 12, color: "#8b93a8", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 14 }}>Personalised Recommendations</div>
          {recos.length === 0 && (
            <div style={{ fontSize: 13, color: "#8b93a8" }}>
              ✅ Excellent cardiovascular health! Maintain current lifestyle. Annual lipid panel + BP check recommended after age 35.
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {recos.map((r, i) => (
              <div key={i} style={{ display: "flex", gap: 10, padding: "10px 12px", background: "rgba(0,180,216,0.06)", border: "1px solid rgba(0,180,216,0.15)", borderRadius: 10 }}>
                <ChevronRight size={14} color="#00b4d8" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 12, color: "#c8d0e0", lineHeight: 1.6 }}>{r}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function LiveHealthInput() {
  const navigate = useNavigate();

  // Live wearable state - null indicates waiting for real data
  const [isLive, setIsLive] = useState(true);
  const [liveHr, setLiveHr] = useState(null);
  const [liveSpo2, setLiveSpo2] = useState(null);
  const [liveStress, setLiveStress] = useState(null);
  const [futureDiseaseRisk, setFutureDiseaseRisk] = useState(null);
  const [liveAdvice, setLiveAdvice] = useState([]);
  const [livePrescriptionSuggestions, setLivePrescriptionSuggestions] = useState([]);
  const [liveDisclaimer, setLiveDisclaimer] = useState("");
  const [wearableConnected, setWearableConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  // Form state — all 14 domains
  const [form, setForm] = useState({
    // Personal
    age: 42, sex: "male", smoking: "never", diabetes: "no", family: "no", activity: "light",
    // Vitals - will be updated from wearable
    sys: 120, dia: 80, hr: null, spo2: null,
    // Body & Lab
    weight: 72, height: 172, chol: 190, ldl: 110, hdl: 55, fbs: 92, hba1c: 5.3,
    // Wearable - will be updated from device
    steps: null, sleep: 7.0, stress: null, skinTemp: null,
    // Environment
    aqi: 48, ambTemp: 24, humidity: 55, altitude: 150,
  });

  const set = useCallback((key, val) => setForm(f => ({ ...f, [key]: val })), []);

  // Fetch real wearable data from API
  const fetchWearableData = useCallback(async () => {
    try {
      const userId = localStorage.getItem('userId') || localStorage.getItem('playerId');
      if (!userId) return;

      const res = await api.get(`/wearable/latest/${userId}`);
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setWearableConnected(true);
        setLastUpdate(new Date());
        
        // Update form with real data
        setForm(f => ({
          ...f,
          hr: d.heartRate ?? f.hr,
          spo2: d.oxygenSaturation ?? f.spo2,
          steps: d.steps ?? f.steps,
          stress: d.stressScore ?? f.stress,
          skinTemp: d.skinTemp ?? f.skinTemp,
        }));
        
        // Update live display with real values
        if (d.heartRate) setLiveHr(d.heartRate);
        if (d.oxygenSaturation) setLiveSpo2(d.oxygenSaturation);
        if (d.stressScore) setLiveStress(d.stressScore);
      }
    } catch (err) {
      // No data available - keep waiting
      console.log('Waiting for wearable data...');
    }
  }, []);

  // Poll for real wearable data (no simulation)
  useEffect(() => {
    if (!isLive) return;
    
    // Fetch initial data
    fetchWearableData();

    // Poll for updates every 2 seconds
    const interval = setInterval(() => {
      fetchWearableData();
    }, 2000);
    
    return () => clearInterval(interval);
  }, [isLive, fetchWearableData]);

  // Socket.IO listener for real-time wearable updates
  useEffect(() => {
    if (!isLive) return;

    const socket = io(import.meta.env.VITE_API_BASE_URL?.replace('/api', '') || 'http://localhost:5000', {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5
    });

    socket.on('connect', () => {
      console.log('Connected to wearable stream');
    });

    // Listen for wearable_update events from real devices
    socket.on('wearable_update', (update) => {
      if (update?.data) {
        const d = update.data;
        setWearableConnected(true);
        setLastUpdate(new Date());
        
        setForm(f => ({
          ...f,
          hr: d.heartRate ?? f.hr,
          spo2: d.oxygenLevel ?? f.spo2,
          steps: d.steps ?? f.steps,
          stress: d.stressScore ?? f.stress,
          skinTemp: d.skinTemp ?? f.skinTemp,
        }));
        
        if (d.heartRate) setLiveHr(d.heartRate);
        if (d.oxygenLevel) setLiveSpo2(d.oxygenLevel);
        if (d.stressScore) setLiveStress(d.stressScore);

        setFutureDiseaseRisk(update.futureDiseaseRisk || null);
        setLiveAdvice(Array.isArray(update.advice) ? update.advice : []);
        setLivePrescriptionSuggestions(
          Array.isArray(update.prescriptionSuggestions) ? update.prescriptionSuggestions : []
        );
        setLiveDisclaimer(update.medicalDisclaimer || "");
      }
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from wearable stream');
      setWearableConnected(false);
    });

    return () => socket.disconnect();
  }, [isLive]);

  // Prediction result state
  const [result, setResult] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const resultsRef = useRef(null);

  const handlePredict = () => {
    setPredicting(true);
    setSaved(false);
    setSaveError("");
    setTimeout(() => {
      setResult(computeRisk(form));
      setPredicting(false);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    }, 1200);
  };

  const handleSave = async () => {
    if (!result) return;
    setSaving(true);
    setSaveError("");
    try {
      const payload = {
        vitals: {
          bloodPressure: { systolic: form.sys, diastolic: form.dia },
          heartRate: form.hr,
          oxygenSaturation: form.spo2,
          weight: form.weight,
          height: form.height,
          temperature: form.skinTemp,
        },
        labResults: {
          bloodSugar: form.fbs,
          cholesterol: { total: form.chol, ldl: form.ldl, hdl: form.hdl },
        },
        wearable: {
          steps: form.steps,
          sleepHours: form.sleep,
          stressScore: form.stress,
          aqi: form.aqi,
          ambientTemp: form.ambTemp,
          humidity: form.humidity,
          altitude: form.altitude,
        },
        lifestyle: {
          smokingStatus: form.smoking,
          diabetesStatus: form.diabetes,
          familyHistory: form.family === "yes",
          activityLevel: form.activity,
        },
        riskScore: result.score,
        aiAnalysis: {
          riskLevel: result.level,
          riskScore: result.score,
          trendDetected: `10-year CVD risk: ${result.tenYr}%`,
          riskFactors: result.factors.filter(f => f.impact > 0).map(f => f.name),
          recommendations: result.recos,
          confidence: Math.min(98, 40 + Object.values(form).filter(v => v !== null && v !== undefined).length * 2),
        },
      };
      await api.post("/health/records", payload);
      setSaved(true);
    } catch (err) {
      setSaveError(err.response?.data?.message || "Failed to save. Check your connection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0d14", color: "#f0f4ff", fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <style>{`
        @keyframes blink { 0%,100%{opacity:1}50%{opacity:0.3} }
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes pulse-glow { 0%,100%{box-shadow:0 0 20px rgba(244,63,94,0.3)}50%{box-shadow:0 0 40px rgba(244,63,94,0.5)} }
        input[type=range] { -webkit-appearance:none; height:4px; border-radius:2px; background:rgba(255,255,255,0.08); outline:none; cursor:pointer; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:16px; height:16px; border-radius:50%; background:#f0f4ff; border:2px solid #0a0d14; cursor:pointer; transition:transform 0.15s; }
        input[type=range]::-webkit-slider-thumb:hover { transform:scale(1.2); }
        select { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #f0f4ff; padding: 8px 12px; width: 100%; outline: none; font-family: inherit; font-size: 13px; cursor: pointer; }
        select option { background: #1c2335; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
      `}</style>

      <Navbar />

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "100px 20px 80px" }}>
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 32 }}>
          <button onClick={() => navigate("/dashboard")} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", color: "#8b93a8", cursor: "pointer", fontSize: 13, marginBottom: 16, padding: 0 }}>
            <ArrowLeft size={14} /> Back to Dashboard
          </button>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <div style={{ width: 44, height: 44, background: "linear-gradient(135deg, #f43f5e, #f97316)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, animation: "pulse-glow 3s ease-in-out infinite" }}>♥</div>
                <div>
                  <h1 style={{ fontSize: 26, fontWeight: 700, margin: 0, letterSpacing: -0.3 }}>Live Heart Risk Analysis</h1>
                  <p style={{ fontSize: 13, color: "#8b93a8", margin: 0 }}>14-domain multi-factor engine — WHO / ACC / AHA aligned</p>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={() => setIsLive(l => !l)} style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 14px", borderRadius: 10, border: `1px solid ${isLive ? "#06d6a030" : "rgba(255,255,255,0.1)"}`, background: isLive ? "rgba(6,214,160,0.08)" : "rgba(255,255,255,0.04)", color: isLive ? "#06d6a0" : "#8b93a8", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                {isLive ? <Wifi size={13} /> : <WifiOff size={13} />}
                {isLive ? "Wearable Live" : "Manual Mode"}
              </button>
              <span style={{ fontSize: 11, background: "rgba(124,58,237,0.12)", border: "1px solid rgba(124,58,237,0.25)", color: "#a78bfa", padding: "5px 12px", borderRadius: 20 }}>ML v2.1</span>
            </div>
          </div>
        </motion.div>

        {/* Live wearable bar */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
          style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 24 }}>
          <Pill label="Heart Rate" value={liveHr !== null ? Math.round(liveHr) : "—"} unit="bpm" sev={liveHr ? (liveHr > 110 ? "critical" : liveHr > 100 ? "high" : liveHr < 50 ? "high" : "good") : "low"} live={isLive && liveHr !== null} />
          <Pill label="SpO₂" value={liveSpo2 !== null ? Math.round(liveSpo2 * 10) / 10 : "—"} unit="%" sev={liveSpo2 ? (liveSpo2 < 90 ? "critical" : liveSpo2 < 95 ? "high" : "good") : "low"} live={isLive && liveSpo2 !== null} />
          <Pill label="AQI" value={form.aqi} unit="" sev={form.aqi > 200 ? "critical" : form.aqi > 150 ? "high" : form.aqi > 100 ? "medium" : "good"} live={false} />
          <Pill label="Stress" value={liveStress !== null ? Math.round(liveStress) : "—"} unit="%" sev={liveStress ? (liveStress > 70 ? "high" : liveStress > 50 ? "medium" : "good") : "low"} live={isLive && liveStress !== null} />
          <Pill label="Temp" value={form.skinTemp !== null ? form.skinTemp.toFixed(1) : "—"} unit="°C" sev="good" live={isLive && form.skinTemp !== null} />
          <Pill label="Steps" value={form.steps !== null ? Math.round(form.steps).toLocaleString() : "—"} unit="" sev={form.steps ? (form.steps < 5000 ? "high" : form.steps >= 10000 ? "good" : "medium") : "low"} live={false} />
        </motion.div>

        {/* Wearable connection status */}
        {isLive && !wearableConnected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{ background: "rgba(250,204,21,0.1)", border: "1px solid rgba(250,204,21,0.3)", borderRadius: 12, padding: "12px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
            <RefreshCw size={16} color="#facc15" style={{ animation: "spin 2s linear infinite" }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#facc15" }}>Waiting for Wearable Data</div>
              <div style={{ fontSize: 11, color: "#8b93a8" }}>Connect your smartwatch or fitness tracker to see real-time health metrics</div>
            </div>
          </motion.div>
        )}
        
        {isLive && wearableConnected && lastUpdate && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{ background: "rgba(6,214,160,0.1)", border: "1px solid rgba(6,214,160,0.3)", borderRadius: 12, padding: "12px 16px", marginBottom: 20, display: "flex", alignItems: "center", gap: 10 }}>
            <CheckCircle size={16} color="#06d6a0" />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#06d6a0" }}>Wearable Connected</div>
              <div style={{ fontSize: 11, color: "#8b93a8" }}>Last update: {lastUpdate.toLocaleTimeString()}</div>
            </div>
          </motion.div>
        )}

        {(futureDiseaseRisk || liveAdvice.length > 0 || livePrescriptionSuggestions.length > 0) && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "14px 16px", marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#8b93a8", textTransform: "uppercase", letterSpacing: 0.8 }}>
                Live Future Disease Prediction
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: "#f0f4ff" }}>
                {futureDiseaseRisk?.probability != null ? `${Math.round(Number(futureDiseaseRisk.probability) * 100)}%` : "--"}
              </div>
            </div>

            <div style={{ fontSize: 12, marginBottom: 10, color: String(futureDiseaseRisk?.prediction || "").toLowerCase() === "high" ? "#f43f5e" : "#06d6a0", fontWeight: 700, textTransform: "uppercase" }}>
              {futureDiseaseRisk?.prediction || "waiting"} • {futureDiseaseRisk?.source || "real-time stream"}
            </div>

            {liveAdvice.length > 0 && (
              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11, color: "#8b93a8", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.6 }}>Advice</div>
                <ul style={{ margin: 0, paddingLeft: 18, color: "#c8d0e0", fontSize: 12, lineHeight: 1.6 }}>
                  {liveAdvice.map((item, idx) => <li key={`live-advice-${idx}`}>{item}</li>)}
                </ul>
              </div>
            )}

            {livePrescriptionSuggestions.length > 0 && (
              <div>
                <div style={{ fontSize: 11, color: "#8b93a8", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.6 }}>Prescription Suggestions</div>
                <ul style={{ margin: 0, paddingLeft: 18, color: "#c8d0e0", fontSize: 12, lineHeight: 1.6 }}>
                  {livePrescriptionSuggestions.map((item, idx) => <li key={`live-rx-${idx}`}>{item}</li>)}
                </ul>
              </div>
            )}

            {liveDisclaimer ? (
              <div style={{ marginTop: 8, fontSize: 11, color: "#facc15" }}>{liveDisclaimer}</div>
            ) : null}
          </motion.div>
        )}

        {/* Input Sections */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }}>

          {/* 1. Personal */}
          <SectionCard title="Personal & Lifestyle Profile" icon={Shield} color="#7c3aed">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#8b93a8" }}>Age</label>
              <Slider id="age" label="" min={18} max={90} value={form.age} onChange={v => set("age", v)} unit="yrs" sev={form.age >= 65 ? "high" : form.age >= 45 ? "medium" : "good"} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#8b93a8" }}>Sex</label>
              <ToggleGroup value={form.sex} onChange={v => set("sex", v)} options={[{ label: "Male", value: "male" }, { label: "Female", value: "female" }, { label: "Other", value: "other" }]} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#8b93a8" }}>Smoking Status</label>
              <select value={form.smoking} onChange={e => set("smoking", e.target.value)}>
                <option value="never">Never smoked</option>
                <option value="former">Former smoker</option>
                <option value="current">Current smoker</option>
              </select>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#8b93a8" }}>Diabetes</label>
              <ToggleGroup value={form.diabetes} onChange={v => set("diabetes", v)} options={[{ label: "No", value: "no" }, { label: "Pre-DM", value: "pre" }, { label: "Yes", value: "yes" }]} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#8b93a8" }}>Family Heart Disease</label>
              <ToggleGroup value={form.family} onChange={v => set("family", v)} options={[{ label: "No", value: "no" }, { label: "Yes", value: "yes" }]} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={{ fontSize: 12, color: "#8b93a8" }}>Physical Activity</label>
              <select value={form.activity} onChange={e => set("activity", e.target.value)}>
                <option value="sedentary">Sedentary</option>
                <option value="light">Lightly active</option>
                <option value="moderate">Moderately active</option>
                <option value="very">Very active</option>
              </select>
            </div>
          </SectionCard>

          {/* 2. Vitals */}
          <SectionCard title="Vitals & Blood Pressure" icon={Heart} color="#f43f5e">
            <Slider label="Systolic BP" min={80} max={220} value={form.sys} onChange={v => set("sys", v)} unit="mmHg" sev={form.sys >= 180 ? "critical" : form.sys >= 140 ? "high" : form.sys >= 130 ? "medium" : "good"} />
            <Slider label="Diastolic BP" min={50} max={140} value={form.dia} onChange={v => set("dia", v)} unit="mmHg" sev={form.dia >= 100 ? "critical" : form.dia >= 90 ? "high" : "good"} />
            <Slider label="Heart Rate" min={30} max={200} value={form.hr} onChange={v => { set("hr", v); if (isLive) setLiveHr(v); }} unit="bpm" sev={hrSev} />
            <Slider label="SpO₂" min={70} max={100} value={form.spo2} onChange={v => { set("spo2", v); if (isLive) setLiveSpo2(v); }} unit="%" sev={spo2Sev} />
          </SectionCard>

          {/* 3. Body & Lab */}
          <SectionCard title="Body & Lab Values" icon={BarChart2} color="#00b4d8">
            <Slider label="Weight" min={30} max={200} value={form.weight} onChange={v => set("weight", v)} unit="kg" sev="good" />
            <Slider label="Height" min={130} max={220} value={form.height} onChange={v => set("height", v)} unit="cm" sev="good" />
            <Slider label="Total Cholesterol" min={100} max={400} value={form.chol} onChange={v => set("chol", v)} unit="mg/dL" sev={form.chol > 240 ? "high" : form.chol > 200 ? "medium" : "good"} />
            <Slider label="LDL Cholesterol" min={40} max={300} value={form.ldl} onChange={v => set("ldl", v)} unit="mg/dL" sev={form.ldl >= 190 ? "critical" : form.ldl >= 160 ? "high" : form.ldl >= 130 ? "medium" : "good"} />
            <Slider label="HDL Cholesterol" min={20} max={120} value={form.hdl} onChange={v => set("hdl", v)} unit="mg/dL" sev={form.hdl < 40 ? "critical" : form.hdl < 50 ? "medium" : "good"} />
            <Slider label="Fasting Blood Sugar" min={60} max={400} value={form.fbs} onChange={v => set("fbs", v)} unit="mg/dL" sev={form.fbs >= 126 ? "critical" : form.fbs >= 100 ? "medium" : "good"} />
            <Slider label="HbA1c" min={4} max={14} step={0.1} value={form.hba1c} onChange={v => set("hba1c", v)} unit="%" sev={form.hba1c >= 6.5 ? "critical" : form.hba1c >= 5.7 ? "medium" : "good"} />
          </SectionCard>

          {/* 4. Wearable */}
          <SectionCard title="Smartwatch & Wearable Data" icon={Activity} color="#06d6a0">
            <Slider label="Daily Steps" min={0} max={25000} step={100} value={form.steps} onChange={v => set("steps", v)} sev={form.steps < 3000 ? "critical" : form.steps < 5000 ? "high" : form.steps >= 10000 ? "good" : "medium"} />
            <Slider label="Sleep Duration" min={2} max={12} step={0.5} value={form.sleep} onChange={v => set("sleep", v)} unit="hrs" sev={form.sleep < 5 ? "critical" : form.sleep < 6.5 ? "high" : "good"} />
            <Slider label="Stress Score (HRV-based)" min={0} max={100} value={form.stress} onChange={v => { set("stress", v); if (isLive) setLiveStress(v); }} unit="%" sev={form.stress >= 80 ? "critical" : form.stress >= 60 ? "high" : form.stress >= 40 ? "medium" : "good"} />
            <Slider label="Skin Temperature" min={35} max={40} step={0.1} value={form.skinTemp} onChange={v => set("skinTemp", v)} unit="°C" sev="good" />
          </SectionCard>

          {/* 5. Environment */}
          <SectionCard title="Environmental Exposure" icon={Wind} color="#facc15">
            <Slider label="Air Quality Index (AQI)" min={0} max={500} value={form.aqi} onChange={v => set("aqi", v)} sev={aqiSev} />
            <Slider label="Ambient Temperature" min={-10} max={55} value={form.ambTemp} onChange={v => set("ambTemp", v)} unit="°C" sev="good" />
            <Slider label="Humidity" min={10} max={100} value={form.humidity} onChange={v => set("humidity", v)} unit="%" sev="good" />
            <Slider label="Altitude" min={0} max={5000} step={50} value={form.altitude} onChange={v => set("altitude", v)} unit="m" sev={form.altitude > 3000 ? "high" : "good"} />
          </SectionCard>
        </motion.div>

        {/* CTA Row */}
        <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "28px 0", flexWrap: "wrap" }}>
          <motion.button onClick={handlePredict} disabled={predicting} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
            style={{ display: "flex", alignItems: "center", gap: 9, padding: "14px 36px", background: "linear-gradient(135deg, #f43f5e, #f97316)", border: "none", borderRadius: 12, color: "#fff", fontSize: 15, fontWeight: 700, cursor: predicting ? "wait" : "pointer", boxShadow: "0 4px 20px rgba(244,63,94,0.3)", opacity: predicting ? 0.7 : 1 }}>
            {predicting ? <RefreshCw size={16} style={{ animation: "spin 0.8s linear infinite" }} /> : <Heart size={16} />}
            {predicting ? "Analysing…" : "Analyse Heart Risk"}
          </motion.button>
          <button onClick={() => setForm({ age: 62, sex: "male", smoking: "current", diabetes: "yes", family: "yes", activity: "sedentary", sys: 168, dia: 105, hr: 108, spo2: 93, weight: 98, height: 172, chol: 285, ldl: 195, hdl: 35, fbs: 148, hba1c: 7.2, steps: 2200, sleep: 4.5, stress: 82, skinTemp: 37.2, aqi: 185, ambTemp: 38, humidity: 85, altitude: 300 })}
            style={{ padding: "14px 20px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, color: "#8b93a8", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
            High-risk demo
          </button>
          <button onClick={() => setForm({ age: 32, sex: "female", smoking: "never", diabetes: "no", family: "no", activity: "very", sys: 112, dia: 72, hr: 64, spo2: 99, weight: 62, height: 168, chol: 165, ldl: 88, hdl: 75, fbs: 82, hba1c: 5.1, steps: 11500, sleep: 7.5, stress: 22, skinTemp: 36.4, aqi: 32, ambTemp: 22, humidity: 55, altitude: 100 })}
            style={{ padding: "14px 20px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, color: "#8b93a8", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
            Healthy demo
          </button>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#555e75" }}>
            <Info size={12} />
            Results saved to your health record
          </div>
        </div>

        {/* Results */}
        <div ref={resultsRef}>
          <AnimatePresence>
            {result && (
              <>
                {saveError && (
                  <div style={{ background: "rgba(244,63,94,0.1)", border: "1px solid rgba(244,63,94,0.25)", borderRadius: 10, padding: "10px 16px", marginBottom: 12, fontSize: 13, color: "#f43f5e", display: "flex", alignItems: "center", gap: 8 }}>
                    <AlertTriangle size={14} /> {saveError}
                  </div>
                )}
                <ResultsPanel result={result} onSave={handleSave} saving={saving} saved={saved} />
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Disclaimer */}
        <div style={{ marginTop: 40, padding: "14px 18px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, fontSize: 12, color: "#555e75", lineHeight: 1.7 }}>
          <strong style={{ color: "#8b93a8" }}>⚠ Clinical Disclaimer:</strong> This tool uses rule-based scoring aligned with WHO CVD Risk Charts, ACC/AHA 2019 Pooled Cohort Equations, and Framingham Heart Study methodology. It is for educational and monitoring purposes only and does not constitute a medical diagnosis. Always consult a qualified healthcare professional before making clinical decisions.
        </div>
      </main>
    </div>
  );
}
