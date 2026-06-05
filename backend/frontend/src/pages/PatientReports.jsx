import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import PatientPortal from "./PatientPortal";

export default function PatientReports() {
  const navigate = useNavigate();

  const [reportType, setReportType] = useState("ecg");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [patientEmail, setPatientEmail] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}")?.email || "";
    } catch {
      return "";
    }
  });
  const [emailNote, setEmailNote] = useState("");
  const [emailStatus, setEmailStatus] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setEmailStatus("");

    if (!file) {
      setError("Please select a report file (PDF, CSV, or image).");
      return;
    }

    const formData = new FormData();
    formData.append("reportType", reportType);
    formData.append("file", file);

    setLoading(true);
    try {
      const res = await api.post("/reports/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setResult(res.data?.data || null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to upload report");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailReport = async () => {
    setError("");
    setEmailStatus("");

    if (!result?.reportId) {
      setError("Upload a report before sending an email.");
      return;
    }

    if (!patientEmail.trim()) {
      setError("Enter a patient email address.");
      return;
    }

    setEmailLoading(true);
    try {
      const res = await api.post("/reports/email", {
        reportId: result.reportId,
        patientEmail: patientEmail.trim().toLowerCase(),
        note: emailNote.trim()
      });
      setEmailStatus(res.data?.message || "Report summary emailed successfully.");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to email report");
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <PatientPortal>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-black text-white">Upload Reports</h3>
          <button
            type="button"
            onClick={() => navigate("/patient-portal")}
            className="px-4 py-2 rounded-xl bg-slate-900/40 border border-slate-700 text-white hover:bg-slate-900/60 transition-colors"
          >
            Back to Portal
          </button>
        </div>

        {error ? <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm">{error}</div> : null}
        {emailStatus ? <div className="bg-emerald-400/10 border border-emerald-400/30 text-emerald-200 px-4 py-3 rounded-xl text-sm">{emailStatus}</div> : null}

        <form onSubmit={handleSubmit} className="p-4 rounded-2xl border border-slate-800 bg-slate-900/30">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Report Type</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                disabled={loading}
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
              >
                <option value="ecg">ECG/EKG</option>
                <option value="blood">Blood Test</option>
                <option value="echo">Echocardiogram</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">File</label>
              <input
                type="file"
                accept=".pdf,.csv,image/png,image/jpeg,image/jpg"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                disabled={loading}
                className="w-full text-slate-200"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-4 w-full py-4 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] hover:-translate-y-1 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? "Uploading & extracting..." : "Upload & Extract"}
          </button>
        </form>

        {result ? (
          <div className="p-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10">
            <div className="text-white font-bold mb-2">Upload Complete</div>
            <div className="text-slate-200 text-xs">
              Record ID: <span className="font-mono">{result.recordId}</span>
            </div>
            <div className="text-slate-200 text-xs mt-1">
              Report Type: <span className="font-mono">{result.reportType}</span>
            </div>

            <div className="mt-4">
              <div className="text-white font-semibold mb-2 text-sm">Extracted Data</div>
              <pre className="bg-slate-900/40 border border-slate-700 text-slate-200 rounded-xl p-4 text-xs overflow-auto">
                {JSON.stringify(result.reportExtract, null, 2)}
              </pre>
            </div>

            <div className="mt-4 p-4 rounded-xl border border-slate-700 bg-slate-900/30">
              <div className="text-white font-semibold mb-3 text-sm">Email Report Summary</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300">Patient Email</label>
                  <input
                    type="email"
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    disabled={emailLoading}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500"
                    placeholder="patient@example.com"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-300">Care Note</label>
                  <input
                    value={emailNote}
                    onChange={(e) => setEmailNote(e.target.value)}
                    disabled={emailLoading}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500"
                    placeholder="Optional note"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleEmailReport}
                disabled={emailLoading}
                className="mt-3 w-full py-3 bg-slate-100 text-slate-950 font-black uppercase tracking-widest rounded-xl hover:bg-white active:scale-95 transition-all disabled:opacity-60"
              >
                {emailLoading ? "Sending..." : "Email Report to Patient"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </PatientPortal>
  );
}

