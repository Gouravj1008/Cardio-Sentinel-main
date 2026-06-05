import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";

function UserCard({ user, type, onApprove, actionLoading }) {
  const isDoctor = type === "doctor";
  const isPendingApproval = user.isApproved !== true;

  return (
    <div className="p-4 rounded-2xl border border-slate-700 bg-slate-900/30 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
      <div>
        <div className="text-white font-bold">{user.name}</div>
        <div className="text-slate-400 text-sm">
          {user.email} | {user.phone || "-"}
        </div>
        <div className="text-slate-500 text-xs mt-1">
          Created: {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : "-"}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {isDoctor ? (
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              user.isApproved
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
            }`}
          >
            {user.isApproved ? "Approved" : "Pending"}
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                user.profileCompleted
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                  : "bg-slate-500/20 text-slate-300 border border-slate-500/30"
              }`}
            >
              {user.profileCompleted ? "Profile Complete" : "Profile Incomplete"}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                user.isApproved
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
              }`}
            >
              {user.isApproved ? "Approved" : "Pending"}
            </span>
          </div>
        )}

        {isPendingApproval ? (
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => onApprove(user._id)}
            className="px-4 py-2 bg-brand-accent text-brand-primary font-black rounded-xl hover:opacity-90 transition-colors cursor-pointer disabled:opacity-60"
          >
            {actionLoading ? "Approving..." : "Approve"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function Section({ title, subtitle, users, type, loading, emptyText, onApprove, actionLoading }) {
  return (
    <div className="glass-dark p-6 rounded-3xl border border-slate-800">
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-xl font-bold text-white">{title}</h2>
          <p className="text-slate-400 text-sm mt-1">{subtitle}</p>
        </div>
        <div className="text-slate-400 text-xs font-mono">
          Count: <span className="text-slate-200">{users.length}</span>
        </div>
      </div>

      {loading ? (
        <div className="text-slate-300">Loading...</div>
      ) : users.length === 0 ? (
        <div className="text-slate-400 text-sm">{emptyText}</div>
      ) : (
        <div className="space-y-3">
          {users.map((user) => (
            <UserCard
              key={user._id}
              user={user}
              type={type}
              onApprove={onApprove}
              actionLoading={actionLoading}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardNew() {
  const navigate = useNavigate();
  const [pendingDoctors, setPendingDoctors] = useState([]);
  const [pendingPatients, setPendingPatients] = useState([]);
  const [allDoctors, setAllDoctors] = useState([]);
  const [allPatients, setAllPatients] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const loadAdminData = async () => {
    setLoading(true);
    setError("");

    try {
      const [pendingDoctorsResult, pendingPatientsResult, doctorsResult, patientsResult] = await Promise.allSettled([
        api.get("/admin/doctors/pending"),
        api.get("/admin/patients/pending"),
        api.get("/admin/doctors"),
        api.get("/admin/patients"),
      ]);

      const pendingData = pendingDoctorsResult.status === "fulfilled" ? pendingDoctorsResult.value.data?.data || [] : [];
      const pendingPatientData = pendingPatientsResult.status === "fulfilled" ? pendingPatientsResult.value.data?.data || [] : [];
      let doctorData = doctorsResult.status === "fulfilled" ? doctorsResult.value.data?.data || [] : [];
      let patientData = patientsResult.status === "fulfilled" ? patientsResult.value.data?.data || [] : [];

      if (doctorsResult.status === "rejected" || patientsResult.status === "rejected") {
        try {
          const overviewRes = await api.get("/admin/users/overview");
          doctorData = overviewRes.data?.data?.doctors || doctorData;
          patientData = overviewRes.data?.data?.patients || patientData;
        } catch (overviewErr) {
          try {
            const overviewAliasRes = await api.get("/admin/overview");
            doctorData = overviewAliasRes.data?.data?.doctors || doctorData;
            patientData = overviewAliasRes.data?.data?.patients || patientData;
          } catch (_ignored) {
            if (doctorsResult.status === "rejected" && patientsResult.status === "rejected") {
              throw overviewErr;
            }
          }
        }
      }

      setPendingDoctors(pendingData);
      setPendingPatients(pendingPatientData);
      setAllDoctors(doctorData);
      setAllPatients(patientData);

      const failures = [pendingDoctorsResult, pendingPatientsResult, doctorsResult, patientsResult].filter(
        (result) => result.status === "rejected"
      );

      if (failures.length === 4) {
        throw failures[0].reason;
      }

      if (failures.length > 0) {
        setError("Some admin data could not be loaded. Restart the backend to sync the latest admin routes.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load admin dashboard data");
      setPendingDoctors([]);
      setPendingPatients([]);
      setAllDoctors([]);
      setAllPatients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleApprove = async (id) => {
    setActionLoading(true);
    setError("");

    try {
      await api.put(`/admin/users/${id}/approve`);
      await loadAdminData();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to approve user");
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-brand-primary text-slate-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black text-white">Admin Panel</h1>
            <p className="text-slate-300 text-sm mt-2">
              Review registered doctors and patients separately, and approve doctors before portal access.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-5 py-2 bg-brand-danger text-white rounded-lg font-medium hover:bg-rose-600 transition-colors cursor-pointer shadow-lg shadow-brand-danger/20"
          >
            Logout
          </button>
        </div>

        {error ? (
          <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm">
            {error}
          </div>
        ) : null}

        <Section
          title="Pending Doctors"
          subtitle="Doctors waiting for admin approval before they can use the doctor portal."
          users={pendingDoctors}
          type="doctor"
          loading={loading}
          emptyText="No pending doctors right now."
          onApprove={handleApprove}
          actionLoading={actionLoading}
        />

        <Section
          title="Pending Patients"
          subtitle="Preexisting patient accounts waiting for admin approval."
          users={pendingPatients}
          type="patient"
          loading={loading}
          emptyText="No pending patients right now."
          onApprove={handleApprove}
          actionLoading={actionLoading}
        />

        <Section
          title="All Registered Doctors"
          subtitle="Complete doctor list with current approval status."
          users={allDoctors}
          type="doctor"
          loading={loading}
          emptyText="No doctors have registered yet."
          onApprove={handleApprove}
          actionLoading={actionLoading}
        />

        <Section
          title="All Registered Patients"
          subtitle="Separate patient list for admin review."
          users={allPatients}
          type="patient"
          loading={loading}
          emptyText="No patients have registered yet."
          onApprove={handleApprove}
          actionLoading={actionLoading}
        />
      </div>
    </div>
  );
}
