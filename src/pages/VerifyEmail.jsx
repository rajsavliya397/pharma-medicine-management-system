import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiActivity } from "react-icons/fi";

import api from "../services/api";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const verificationRequest = useRef(null);
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [loading, setLoading] = useState(Boolean(token));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [verificationUrl, setVerificationUrl] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    if (!verificationRequest.current) {
      verificationRequest.current = api.post("/auth/verify-email", { token });
    }

    verificationRequest.current
      .then((response) => {
        if (active) setMessage(response.data.message);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Could not verify this email. Request a new link and try again."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const resendVerification = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setVerificationUrl("");
    setLoading(true);
    try {
      const response = await api.post("/auth/resend-verification", { email });
      setMessage(response.data.message);
      const token = response.data.verificationUrl
        ? new URL(response.data.verificationUrl, window.location.origin).searchParams.get("token")
        : "";
      setVerificationUrl(token ? `/verify-email?token=${encodeURIComponent(token)}` : "");
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not request a verification link. Please try again."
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
          <p>Verify your email address</p>
        </div>

        {loading && <p role="status">Verifying your email...</p>}
        {message && <div className="alert alert-success" role="status">{message}</div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        {token ? (
          <div className="text-center">
            {message && <Link className="btn btn-login w-100" to="/login">Continue to sign in</Link>}
            {error && <Link to="/verify-email">Request another verification link</Link>}
          </div>
        ) : (
          <>
            <p className="login-subtitle">
              Enter the email address used to create your account and we’ll send a new link.
            </p>
            <form onSubmit={resendVerification}>
              <label className="form-label" htmlFor="verification-email">Email address</label>
              <input
                id="verification-email"
                className="form-control mb-3"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <button className="btn btn-login w-100" type="submit" disabled={loading}>
                {loading ? "Sending..." : "Resend verification link"}
              </button>
            </form>
            {verificationUrl && (
              <p className="mt-3 mb-0">
                Local development link: <Link to={verificationUrl}>Verify email</Link>
              </p>
            )}
          </>
        )}

        <p className="text-center mt-3 mb-0"><Link to="/login">Back to sign in</Link></p>
      </section>
    </div>
  );
};

export default VerifyEmail;
