import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FiActivity, FiEye, FiEyeOff } from "react-icons/fi";

import { useAuth } from "../context/AuthContext";

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [canResendVerification, setCanResendVerification] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setCanResendVerification(false);
    setLoading(true);

    try {
      const response = await login(email, password);
      navigate(response.user.role === "customer" ? "/customer" : "/admin");
    } catch (err) {
      setCanResendVerification(
        err.response?.data?.code === "EMAIL_NOT_VERIFIED"
      );
      setError(
        err.response?.data?.message || "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card animate-page-enter motion-reduce:animate-none">
        <div className="login-brand">
          <img
            className="login-logo"
            src="/pharma-medicine-logo.png"
            alt="Pharma Medicine Management System"
          />

          <h2>Pharma Medicine</h2>
          <p>Management System</p>
        </div>

        <h4>Welcome Back!</h4>

        <p className="login-subtitle">
          Sign in to continue to Pharma Medicine Management System.
        </p>

        {location.state?.registrationSuccess && (
          <div className="alert alert-success py-2">
            Account created. Check your email to verify your account before signing in.
          </div>
        )}

        {error && (
          <div className="alert alert-danger py-2">
            {error}
          </div>
        )}
        {canResendVerification && (
          <p className="mb-3">
            <Link to={`/verify-email?email=${encodeURIComponent(email)}`}>
              Resend the verification link
            </Link>
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label">Email Address</label>

            <input
              type="email"
              className="form-control"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label">Password</label>

            <div className="password-input">
              <input
                type={showPassword ? "text" : "password"}
                className="form-control"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </div>

          <div className="text-end mb-3">
            <Link to="/forgot-password">Forgot password?</Link>
          </div>

          <button
            type="submit"
            className="btn btn-login w-100"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="text-center mt-3 mb-0">
          New customer? <Link to="/register">Create an account</Link>
        </p>

        <div className="login-footer">
          Secure Pharmacy Management
        </div>
      </div>
    </div>
  );
};

export default Login;