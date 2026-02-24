import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardPage from "./pages/DashboardPage";
import Login from "./pages/Login";
import RegisterPage from "./pages/Registerpage";
import "./index.css";
import toast from "react-hot-toast";
import { useState, useRef, useEffect } from "react";

function AppContent() {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = useRef(null);

  const handleLogout = async () => {
    setShowUserMenu(false);
    await logoutUser();
    toast.success("Logged out successfully!");
    navigate("/");
  };

  const handleRegisterClick = () => {
    setShowUserMenu(false);
    if (location.pathname !== "/dashboard") {
      navigate("/dashboard");
      toast.info("Click 'Register User' button to add new users");
    } else {
      // Trigger register modal via custom event
      window.dispatchEvent(new CustomEvent("openRegisterModal"));
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Don't show topbar on login/register pages
  const showTopbar = location.pathname !== "/" && location.pathname !== "/register";

  // Get first character of user name
  const getUserInitial = () => {
    if (!user || !user.name) return "U";
    return user.name.charAt(0).toUpperCase();
  };

  return (
    <div className="app-shell">
      {showTopbar && (
        <header className="topbar">
          <div className="topbar-left">
            <span className="logo-text">SAP Portfolio</span>
          </div>
          {user && (
            <div className="topbar-right" ref={userMenuRef}>
              <div className="user-menu-container">
                <div 
                  className="user-avatar" 
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  title={user.name}
                >
                  {getUserInitial()}
                </div>
                
                {showUserMenu && (
                  <div className="user-dropdown">
                    <div className="user-dropdown-header">
                      <div className="user-dropdown-name">{user.name}</div>
                      <div className="user-dropdown-email">{user.email}</div>
                    </div>
                    <div className="user-dropdown-divider"></div>
                    <button className="user-dropdown-item" onClick={handleRegisterClick}>
                      <span>➕</span>
                      Register User
                    </button>
                    <button className="user-dropdown-item logout" onClick={handleLogout}>
                      <span>🚪</span>
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </header>
      )}

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" />
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}