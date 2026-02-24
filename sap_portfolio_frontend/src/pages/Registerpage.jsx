import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { register } from "../api";
import toast from "react-hot-toast";

export default function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const navigate = useNavigate();

  const validate = () => {
    const newErrors = {};
    if (!form.name.trim()) {
      newErrors.name = "Full name is required.";
    }
    if (!form.email.trim()) {
      newErrors.email = "Email is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      newErrors.email = "Enter a valid email address.";
    }
    if (!form.password) {
      newErrors.password = "Password is required.";
    } else if (form.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters.";
    }
    if (!form.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match.";
    }
    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setLoading(true);
    try {
      const response = await register(form.name, form.email, form.password);
      // Registration successful - show success message and redirect to login
      toast.success(response.message || "Registration successful! Please login with your new account.");
      // Clear the form
      setForm({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      });
      // Redirect to login page after a short delay
      setTimeout(() => {
        navigate("/");
      }, 1500);
    } catch (err) {
      const message = err.message || "Registration failed. Please try again.";
      setErrors({ general: message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const EyeIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12S5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );

  const EyeOffIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19C5 19 1 12 1 12a18.07 18.07 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );

  return (
    <>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          font-family: -apple-system, "Segoe UI", sans-serif;
          background: #f5f5f5;
        }

        .topbar {
          height: 50px;
          background: #ffffff;
          border-bottom: 1px solid #e0e0e0;
          display: flex;
          align-items: center;
          padding: 0 20px;
        }

        .logo-text {
          font-weight: 700;
          font-size: 15px;
          color: #1976d2;
        }

        .register-page {
          min-height: calc(100vh - 50px);
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f5f5f5;
          padding: 24px 16px;
        }

        .register-container {
          width: 100%;
          max-width: 420px;
        }

        .register-heading {
          font-size: 22px;
          font-weight: 700;
          color: #222222;
          margin-bottom: 18px;
          text-align: center;
        }

        .register-heading span {
          color: #1976d2;
        }

        .register-card {
          background: #ffffff;
          border: 1px solid #e0e0e0;
          border-radius: 6px;
          padding: 24px 22px;
        }

        .form-group {
          margin-bottom: 16px;
        }

        .form-label {
          display: block;
          font-size: 12px;
          font-weight: 600;
          color: #666666;
          margin-bottom: 5px;
        }

        .required-star {
          color: #d32f2f;
          margin-left: 2px;
        }

        .form-input {
          width: 100%;
          border: 1px solid #e0e0e0;
          border-radius: 4px;
          padding: 8px 10px;
          font-size: 14px;
          color: #222222;
          background: #ffffff;
          outline: none;
          transition: border-color 0.15s;
        }

        .form-input:focus {
          border-color: #1976d2;
        }

        .form-input.error {
          border-color: #d32f2f;
        }

        .field-error {
          display: block;
          font-size: 12px;
          color: #d32f2f;
          margin-top: 4px;
          font-weight: 600;
        }

        .password-wrapper {
          position: relative;
        }

        .password-input {
          padding-right: 38px;
        }

        .password-toggle {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          cursor: pointer;
          color: #999;
          display: flex;
          align-items: center;
          padding: 0;
        }

        .password-toggle:hover { color: #1976d2; }

        .btn-submit {
          background: #1976d2;
          color: #ffffff;
          border: none;
          border-radius: 4px;
          padding: 9px 28px;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.5px;
          cursor: pointer;
          width: 100%;
          text-transform: uppercase;
          transition: background 0.15s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 4px;
        }

        .btn-submit:hover:not(:disabled) { background: #115293; }

        .btn-submit:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .spinner {
          width: 14px;
          height: 14px;
          border: 2px solid rgba(255,255,255,0.4);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }

        @keyframes spin { to { transform: rotate(360deg); } }

        .general-error {
          background: #ffebee;
          border: 1px solid #ffcdd2;
          color: #d32f2f;
          border-radius: 4px;
          padding: 9px 12px;
          font-size: 13px;
          margin-bottom: 14px;
        }

        .login-redirect {
          text-align: center;
          margin-top: 14px;
          font-size: 13px;
          color: #666666;
        }

        .login-redirect a {
          color: #1976d2;
          text-decoration: none;
          font-weight: 600;
        }

        .login-redirect a:hover { text-decoration: underline; }

        @media (max-width: 480px) {
          .register-card { padding: 18px 14px; }
        }
      `}</style>

      {/* Topbar */}
      <div className="topbar">
        <span className="logo-text">SAP Portfolio</span>
      </div>

      <div className="register-page">
        <div className="register-container">

          <h1 className="register-heading">
            Create <span>Account</span>
          </h1>

          <div className="register-card">

            {errors.general && (
              <div className="general-error">{errors.general}</div>
            )}

            <form onSubmit={handleSubmit} noValidate>

              {/* Full Name */}
              <div className="form-group">
                <label className="form-label" htmlFor="name">
                  Full Name <span className="required-star">*</span>
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="John Doe"
                  value={form.name}
                  onChange={handleChange}
                  className={`form-input${errors.name ? " error" : ""}`}
                />
                {errors.name && (
                  <span className="field-error">{errors.name}</span>
                )}
              </div>

              {/* Email */}
              <div className="form-group">
                <label className="form-label" htmlFor="email">
                  Email <span className="required-star">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  className={`form-input${errors.email ? " error" : ""}`}
                />
                {errors.email && (
                  <span className="field-error">{errors.email}</span>
                )}
              </div>

              {/* Password */}
              <div className="form-group">
                <label className="form-label" htmlFor="password">
                  Password <span className="required-star">*</span>
                </label>
                <div className="password-wrapper">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Min. 6 characters"
                    value={form.password}
                    onChange={handleChange}
                    className={`form-input password-input${errors.password ? " error" : ""}`}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {errors.password && (
                  <span className="field-error">{errors.password}</span>
                )}
              </div>

              {/* Confirm Password */}
              <div className="form-group">
                <label className="form-label" htmlFor="confirmPassword">
                  Confirm Password <span className="required-star">*</span>
                </label>
                <div className="password-wrapper">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    className={`form-input password-input${errors.confirmPassword ? " error" : ""}`}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                  >
                    {showConfirm ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <span className="field-error">{errors.confirmPassword}</span>
                )}
              </div>

              {/* Submit */}
              <button type="submit" className="btn-submit" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner" />
                    Registering...
                  </>
                ) : (
                  "SUBMIT"
                )}
              </button>

            </form>
          </div>

          {/* Link back to login */}
          <p className="login-redirect">
            Already have an account?{" "}
            <a href="/" onClick={(e) => { e.preventDefault(); navigate("/"); }}>
              Sign In
            </a>
          </p>

        </div>
      </div>
    </>
  );
}