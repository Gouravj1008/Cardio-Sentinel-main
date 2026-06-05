import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import PatientPortal from "./PatientPortal";

export default function PatientDevices() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [devices, setDevices] = useState([]);
  const [deviceForm, setDeviceForm] = useState({
    name: "",
    platform: "generic",
    deviceType: "smartwatch" // smartwatch | other (mobile)
  });

  const [registerResult, setRegisterResult] = useState(null);

  const fetchDevices = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/devices");
      setDevices(res.data?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to fetch devices");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegister = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setRegisterResult(null);
    try {
      const res = await api.post("/devices/register", {
        name: deviceForm.name.trim(),
        platform: deviceForm.platform,
        deviceType: deviceForm.deviceType,
        supportedMetrics: ["heart_rate", "steps", "spo2"]
      });
      setRegisterResult(res.data?.data || null);
      await fetchDevices();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to register device");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (deviceId) => {
    if (!deviceId) return;
    setError("");
    try {
      await api.delete(`/devices/${deviceId}`);
      await fetchDevices();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to remove device");
    }
  };

  return (
    <PatientPortal>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-black text-white">Connect Devices</h3>
          <button
            type="button"
            onClick={() => navigate("/patient-portal")}
            className="px-4 py-2 rounded-xl bg-slate-900/40 border border-slate-700 text-white hover:bg-slate-900/60 transition-colors"
          >
            Back to Portal
          </button>
        </div>

        {error ? <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm">{error}</div> : null}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/30">
            <h4 className="text-white font-bold mb-3">Your Devices</h4>
            {loading ? (
              <div className="text-slate-300 text-sm">Loading...</div>
            ) : devices.length === 0 ? (
              <div className="text-slate-300 text-sm">No devices registered yet.</div>
            ) : (
              <div className="space-y-3">
                {devices.map((d) => (
                  <div key={d.deviceId} className="p-3 rounded-xl border border-slate-700 bg-slate-900/20">
                    <div className="text-white font-semibold">{d.name}</div>
                    <div className="text-slate-300 text-xs mt-1">Device Type: {d.deviceType}</div>
                    <div className="text-slate-300 text-xs mt-1">
                      Device ID: <span className="text-slate-200">{d.deviceId}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(d.deviceId)}
                      className="mt-3 w-full py-2 bg-slate-900/50 text-white font-bold rounded-xl border border-slate-700 hover:bg-slate-800 transition-colors"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/30">
            <h4 className="text-white font-bold mb-3">Register a New Device</h4>
            <form onSubmit={handleRegister} className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Device Name</label>
                <input
                  value={deviceForm.name}
                  onChange={(e) => setDeviceForm((p) => ({ ...p, name: e.target.value }))}
                  required
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Platform</label>
                <select
                  value={deviceForm.platform}
                  onChange={(e) => setDeviceForm((p) => ({ ...p, platform: e.target.value }))}
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white"
                  disabled={saving}
                >
                  <option value="generic">Generic</option>
                  <option value="samsung_health">Samsung Health</option>
                  <option value="apple_health">Apple Health</option>
                  <option value="google_fit">Google Fit</option>
                  <option value="fitbit">Fitbit</option>
                  <option value="garmin">Garmin</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-bold uppercase tracking-wider text-slate-300 ml-1">Link Device</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setDeviceForm((p) => ({ ...p, deviceType: "smartwatch" }))}
                    className={`w-full py-3 rounded-xl border transition-colors cursor-pointer font-black ${
                      deviceForm.deviceType === "smartwatch"
                        ? "bg-brand-accent/20 border-brand-accent/50 text-brand-accent"
                        : "bg-slate-900/50 border-slate-700 text-white/80 hover:bg-slate-800"
                    }`}
                  >
                    Watch
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setDeviceForm((p) => ({ ...p, deviceType: "other" }))}
                    className={`w-full py-3 rounded-xl border transition-colors cursor-pointer font-black ${
                      deviceForm.deviceType === "other"
                        ? "bg-brand-accent/20 border-brand-accent/50 text-brand-accent"
                        : "bg-slate-900/50 border-slate-700 text-white/80 hover:bg-slate-800"
                    }`}
                  >
                    Mobile
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-2">
                  Mobile is mapped to <span className="font-mono text-slate-200">deviceType: other</span>.
                </p>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-4 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] hover:-translate-y-1 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
              >
                {saving ? "Registering..." : "Register Device"}
              </button>
            </form>

            {registerResult ? (
              <div className="mt-5 p-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10">
                <div className="text-white font-bold mb-2">Device API Key</div>
                <div className="text-slate-200 text-xs">
                  Prefix: <span className="font-mono">{registerResult.apiKeyPrefix}</span>
                </div>
                <div className="text-slate-200 text-xs break-all mt-1">
                  API Key: <span className="font-mono">{registerResult.apiKey}</span>
                </div>
                {registerResult.instructions?.endpoint ? (
                  <div className="text-slate-300 text-xs mt-3">
                    Send data to: <span className="text-slate-200">{registerResult.instructions.endpoint}</span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </PatientPortal>
  );
}

