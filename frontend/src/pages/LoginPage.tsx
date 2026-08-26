import {
  Alert,
  Box,
  Chip,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  ArrowRight,
  Boxes,
  Eye,
  EyeOff,
  Feather,
  KeyRound,
  Layers3,
  ShieldCheck,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button, Field, Input } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { getErrorMessage } from "../lib/utils";

const DEMO_ADMIN_EMAIL = "tahmid19@gmail.com";
const DEMO_ADMIN_PASSWORD = "admin1234";

export function LoginPage() {
  const { user, login } = useAuth();

  const [email, setEmail] = useState(DEMO_ADMIN_EMAIL);
  const [password, setPassword] = useState(DEMO_ADMIN_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  if (user) {
    return <Navigate to="/" replace />;
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      await login(email, password);

      navigate(
        (location.state as { from?: string } | null)?.from ?? "/",
        {
          replace: true,
        }
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box className="login-v3">
      <Box className="login-atmosphere" aria-hidden="true">
        <span className="atmosphere-orb atmosphere-orb-one" />
        <span className="atmosphere-orb atmosphere-orb-two" />
        <span className="atmosphere-grid" />
      </Box>

      <Box className="login-brand-panel">
        <Stack
          className="login-brand-v3"
          direction="row"
          spacing={1.5}
          sx={{ alignItems: "center" }}
        >
          <Box className="login-brand-emblem">
            <Feather size={24} />
          </Box>

          <Box>
            <Typography variant="h6">Trends Bird</Typography>
            <Typography variant="caption">
              Catalog operations suite
            </Typography>
          </Box>
        </Stack>

        <Box className="login-message-v3">
          <Chip
            className="login-kicker"
            label="ADMIN CONTROL PLANE"
            icon={<ShieldCheck size={15} />}
          />

          <Typography variant="h1">
            Keep every catalog decision in one clear workspace.
          </Typography>

          <Typography className="login-lead-v3">
            Manage access, shared media, nested catalog structure and variant
            inventory without losing the relationships that hold everything
            together.
          </Typography>

          <Box className="login-capability-grid">
            <Box className="login-capability-card">
              <KeyRound size={21} />
              <strong>Permission aware</strong>
              <span>Routes and actions follow the signed-in role.</span>
            </Box>

            <Box className="login-capability-card">
              <Layers3 size={21} />
              <strong>Structured catalog</strong>
              <span>
                Categories, attributes and variants stay connected.
              </span>
            </Box>

            <Box className="login-capability-card">
              <Boxes size={21} />
              <strong>Shared assets</strong>
              <span>Reuse one media library across the catalog.</span>
            </Box>
          </Box>
        </Box>

        <Typography
          className="login-security-note-v3"
          variant="caption"
        >
          Access tokens are short lived. Refresh sessions rotate securely.
        </Typography>
      </Box>

      <Box className="login-form-panel-v3">
        <Paper
          component="form"
          onSubmit={submit}
          className="login-card-v3"
          elevation={0}
        >
          <Box className="login-card-head-v3">
            <Typography variant="overline">
              Secure sign in
            </Typography>

            <Typography variant="h2">
              Welcome back
            </Typography>

            <Typography color="text.secondary">
              Demo administrator credentials are pre-filled for easy access.
            </Typography>
          </Box>

          {error && (
            <Alert severity="error">
              {error}
            </Alert>
          )}

          <Field label="Email address" required>
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="name@company.com"
              required
            />
          </Field>

          <Field label="Password" required>
            <Box className="password-input-v3">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Enter your password"
                required
              />

              <IconButton
                type="button"
                onClick={() =>
                  setShowPassword((value) => !value)
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >
                {showPassword ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </IconButton>
            </Box>
          </Field>

          <Button
            type="submit"
            disabled={busy}
            fullWidth
          >
            {busy ? "Verifying access…" : "Open workspace"}
            {!busy && <ArrowRight size={18} />}
          </Button>

          <Box className="login-help-v3">
            <ShieldCheck size={17} />

            <Typography variant="caption">
              Demo credentials are pre-filled for evaluation.
              There is no public sign-up.
            </Typography>
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}