import { useState } from "react";
import { Link } from "react-router-dom";
import { FiActivity } from "react-icons/fi";

import api from "../services/api";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetUrl, setResetUrl] = useState("");
  const [loading, setLoading] = useState(false);

  const requestReset = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setResetUrl("");
    setLoading(true);
    try {
      const response = await api.post("/auth/forgot-password", { email });
      setMessage(response.data.message);
      const token = response.data.passwordResetUrl
        ? new URL(response.data.passwordResetUrl, window.location.origin).searchParams.get("token")
        : "";
      setResetUrl(token ? `/reset-password?token=${encodeURIComponent(token)}` : "");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not request a password reset. Please try again."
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
          <p>Reset your password</p>
        </div>
        <h4>Forgot your password?</h4>
        <p className="login-subtitle">
          Enter your account email. If it exists, we’ll send password reset instructions.
        </p>
        {message && <div className="alert alert-success" role="status">{message}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form onSubmit={requestReset}>
          <label className="form-label" htmlFor="reset-email">Email address</label>
          <input
            id="reset-email"
            className="form-control mb-3"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button className="btn btn-login w-100" type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send reset instructions"}
          </button>
        </form>
        {resetUrl && (
          <p className="mt-3 mb-0">
            Local development link: <Link to={resetUrl}>Reset password</Link>
          </p>
        )}
        <p className="text-center mt-3 mb-0"><Link to="/login">Back to sign in</Link></p>
      </section>
    </div>
  );
};

export default ForgotPassword;
