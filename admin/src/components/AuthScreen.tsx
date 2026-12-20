import { useState } from "react";
import { verifyAdmin, setAdminToken } from "@/lib/api";

interface AuthScreenProps {
  onAuthenticated: () => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function unlock() {
    const admin = token.trim();
    if (!admin) {
      setError("Admin token is required.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await verifyAdmin(admin);
      if (!result.ok) {
        throw new Error(
          "Invalid admin token. Use ADMIN_API_SECRET from env.local.vars."
        );
      }
      setAdminToken(admin);
      onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="console-auth-screen">
      <div className="console-auth-card">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div className="console-brand-mark">
            <img
              src={`${import.meta.env.BASE_URL}gdrive-portfolio-icon.svg`}
              alt="gdrive-portfolio"
              width={30}
              height={30}
            />
          </div>
          <div>
            <h1>gdrive-portfolio</h1>
            <p>Enter your admin token to unlock the catalog UI.</p>
          </div>
        </div>
        <input
          className="console-field"
          style={{ width: "100%" }}
          type="password"
          placeholder="Admin token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void unlock();
          }}
        />
        {error && <p className="console-auth-error">{error}</p>}
        <button
          type="button"
          className="console-btn console-btn-primary"
          style={{ width: "100%", marginTop: 12 }}
          onClick={() => void unlock()}
          disabled={loading}
        >
          {loading ? "Verifying…" : "Unlock"}
        </button>
      </div>
    </div>
  );
}
