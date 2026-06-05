import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import SignupDoctor from "./pages/SignupDoctor";
import SignupPatient from "./pages/SignupPatient";
import SignupAdmin from "./pages/SignupAdmin";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import Patient from "./pages/Patient";
import LandingPage from "./pages/LandingPage";
import Loader from "./components/Loader";
import CardioSentinelAI from "./pages/CardioSentinelAI";
import DiseasePrediction from "./pages/DiseasePrediction";
import LiveHealthInput from "./pages/LiveHealthInput";
import DigitalTwinDashboard from "./pages/DigitalTwinDashboard";
import PatientPortal from "./pages/PatientPortal";
import PatientProfile from "./pages/PatientProfile";
import PatientDevices from "./pages/PatientDevices";
import PatientReports from "./pages/PatientReports";
import Admin from "./pages/AdminDashboardNew";
import PatientDashboard from "./components/PatientDashboard.tsx";
import DoctorDashboard from "./components/DoctorDashboard.tsx";

function App() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Artificial delay for futuristic preloader effect
    const timer = setTimeout(() => setLoading(false), 2500);
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return <Loader />;
  }

  const ProtectedRoute = ({ children }) => {
    const token = localStorage.getItem("token");
    return token ? children : <Navigate to="/login" replace />;
  };

  const RoleProtectedRoute = ({ children, allowedRoles }) => {
    const token = localStorage.getItem("token");
    const rawUser = localStorage.getItem("user");
    const user = rawUser ? JSON.parse(rawUser) : null;

    if (!token) return <Navigate to="/login" replace />;
    if (!user?.role || !allowedRoles.includes(user.role)) {
      return <Navigate to="/login" replace />;
    }

    if (user.role === "doctor" && user.isApproved !== true) {
      return <Navigate to="/login?doctorPending=1" replace />;
    }

    return children;
  };

  const PatientRedirect = () => {
    const { id } = useParams();
    return <Navigate to={`/patient/${id}/live`} replace />;
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/signup/admin" element={<SignupAdmin />} />
        <Route path="/signup/doctor" element={<SignupDoctor />} />
        <Route path="/signup/patient" element={<SignupPatient />} />
        <Route path="/dashboard" element={<RoleProtectedRoute allowedRoles={["doctor"]}><Dashboard /></RoleProtectedRoute>} />
        <Route path="/patient/:id/live" element={<RoleProtectedRoute allowedRoles={["doctor"]}><Patient /></RoleProtectedRoute>} />
        <Route path="/patient/:id/ai" element={<RoleProtectedRoute allowedRoles={["doctor"]}><Patient /></RoleProtectedRoute>} />
        <Route path="/digital-twin/:patientId" element={<RoleProtectedRoute allowedRoles={["doctor", "patient"]}><DigitalTwinDashboard /></RoleProtectedRoute>} />
        <Route path="/patient/:id" element={<RoleProtectedRoute allowedRoles={["doctor"]}><PatientRedirect /></RoleProtectedRoute>} />
        <Route path="/patient-portal" element={<RoleProtectedRoute allowedRoles={["patient"]}><PatientPortal /></RoleProtectedRoute>} />
        <Route path="/patient-portal/profile" element={<RoleProtectedRoute allowedRoles={["patient"]}><PatientProfile /></RoleProtectedRoute>} />
        <Route path="/patient-portal/devices" element={<RoleProtectedRoute allowedRoles={["patient"]}><PatientDevices /></RoleProtectedRoute>} />
        <Route path="/patient-portal/reports" element={<RoleProtectedRoute allowedRoles={["patient"]}><PatientReports /></RoleProtectedRoute>} />
        <Route path="/admin" element={<RoleProtectedRoute allowedRoles={["admin"]}><Admin /></RoleProtectedRoute>} />
        <Route path="/disease-prediction" element={<RoleProtectedRoute allowedRoles={["patient"]}><DiseasePrediction /></RoleProtectedRoute>} />
        <Route path="/cardio-ai" element={<ProtectedRoute><CardioSentinelAI /></ProtectedRoute>} />
        <Route path="/live-input" element={<ProtectedRoute><LiveHealthInput /></ProtectedRoute>} />
        <Route path="/voice-screening" element={<RoleProtectedRoute allowedRoles={["patient"]}><PatientDashboard /></RoleProtectedRoute>} />
        <Route path="/voice-consultations" element={<RoleProtectedRoute allowedRoles={["doctor"]}><DoctorDashboard /></RoleProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
