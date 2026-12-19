import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiActivity } from "react-icons/fi";

import api from "../services/api";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submitReset = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    if (!token) {
      setError("Password reset token is missing. Request a new reset link.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await api.post("/auth/reset-password", { token, password });
      setMessage(response.data.message);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not reset your password. Request a new link and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-card animate-page-enter motion-reduce:animate-none">
        <div className="login-brand">
          <img
            className="login-logo"
            src="/pharma-medicine-logo.png"
            alt="Pharma Medicine Management System"
          />
          <h2>Pharma Medicine</h2>
          <p>Choose a new password</p>
        </div>
        <h4>Reset password</h4>
        {message && <div className="alert alert-success" role="status">{message}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {!message && (
          <form onSubmit={submitReset}>
            <label className="form-label" htmlFor="new-password">New password</label>
            <input
              id="new-password"
              className="form-control mb-2"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <small className="text-muted">Use at least 8 characters.</small>
            <label className="form-label mt-3" htmlFor="confirm-new-password">Confirm new password</label>
            <input
              id="confirm-new-password"
              className="form-control mb-3"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
            <button className="btn btn-login w-100" type="submit" disabled={loading}>
              {loading ? "Saving..." : "Save new password"}
            </button>
          </form>
        )}
        {message ? (
          <p className="text-center mt-3 mb-0"><Link to="/login">Continue to sign in</Link></p>
        ) : (
          <p className="text-center mt-3 mb-0"><Link to="/forgot-password">Request another link</Link></p>
        )}
      </section>
    </div>
  );
};

export default ResetPassword;
