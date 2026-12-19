import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiActivity } from "react-icons/fi";

import api from "../services/api";

const Register = () => {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/auth/register", { name, email, password });
      if (response.data.verificationUrl) {
        const verificationToken = new URL(
          response.data.verificationUrl,
          window.location.origin
        ).searchParams.get("token");
        if (verificationToken) {
          navigate(`/verify-email?token=${encodeURIComponent(verificationToken)}`, {
            replace: true
          });
          return;
        }
      }
      navigate("/login", {
        replace: true,
        state: { registrationSuccess: true }
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
        (requestError.request
          ? "Unable to reach the server. Check that the backend is running and try again."
          : "Registration failed. Please try again.")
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
          <p>Medicine Management System</p>
        </div>

        <h4>Create your account</h4>
        <p className="login-subtitle">Register as a Pharma Medicine Management System customer.</p>

        {error && <div className="alert alert-danger py-2">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label" htmlFor="register-name">Full Name</label>
            <input
              id="register-name"
              type="text"
              className="form-control"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label" htmlFor="register-email">Email Address</label>
            <input
              id="register-email"
              type="email"
              className="form-control"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label" htmlFor="register-password">Password</label>
            <input
              id="register-password"
              type="password"
              className="form-control"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <small className="text-muted">Use at least 8 characters.</small>
          </div>

          <div className="mb-4">
            <label className="form-label" htmlFor="confirm-password">Confirm Password</label>
            <input
              id="confirm-password"
              type="password"
              className="form-control"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </div>

          <button className="btn btn-login w-100" type="submit" disabled={loading}>
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="text-center mt-3 mb-0">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
