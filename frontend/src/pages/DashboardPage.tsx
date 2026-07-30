import {
  Avatar,
  Box,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import {
  ArrowUpRight,
  Boxes,
  FolderTree,
  Images,
  Package,
  ShieldCheck,
  Sparkles,
  Tags,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorState, PageHeader, StatusBadge } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { getData } from "../lib/api";
import { getErrorMessage } from "../lib/utils";

const resources = [
  { key: "users", label: "Users", endpoint: "/users", permission: "user:read", to: "/users", icon: Users, tone: "teal" },
  { key: "media", label: "Media assets", endpoint: "/media", permission: "media:read", to: "/media", icon: Images, tone: "coral" },
  { key: "categories", label: "Categories", endpoint: "/categories", permission: "category:read", to: "/categories", icon: FolderTree, tone: "blue" },
  { key: "brands", label: "Brands", endpoint: "/brands", permission: "brand:read", to: "/brands", icon: Tags, tone: "gold" },
  { key: "attributes", label: "Attributes", endpoint: "/attributes", permission: "attribute:read", to: "/attributes", icon: Boxes, tone: "violet" },
  { key: "products", label: "Products", endpoint: "/products", permission: "product:read", to: "/products", icon: Package, tone: "mint" },
];

export function DashboardPage() {
  const { user, can } = useAuth();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const available = resources.filter((resource) => can(resource.permission));
      const results = await Promise.all(
        available.map(async (resource) => ({
          key: resource.key,
          result: await getData<unknown[]>(resource.endpoint, {
            params: { page: 1, limit: 1 },
          }),
        })),
      );
      setCounts(
        Object.fromEntries(
          results.map(({ key, result }) => [
            key,
            result.meta?.total ?? result.data.length,
          ]),
        ),
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const firstName = user?.name.split(" ")[0] ?? "Administrator";
  const visibleResources = resources.filter((resource) => can(resource.permission));

  return (
    <Box>
      <PageHeader
        title={`Good to see you, ${firstName}.`}
        description="Your permission-aware view of catalog operations, inventory structure and access control."
      />

      <Box className="dashboard-deck-v3">
        <Paper className="dashboard-command-card-v3" elevation={0}>
          <Box className="command-card-pattern" aria-hidden="true" />
          <Box className="dashboard-command-copy-v3">
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Sparkles size={16} />
              <Typography variant="overline">Current access profile</Typography>
            </Stack>
            <Typography variant="h2">{user?.role.name}</Typography>
            <Typography>
              Your navigation is generated from watch permissions. Every data action is
              independently checked by the API before it succeeds.
            </Typography>
            <Stack direction="row" spacing={1.2} sx={{ flexWrap: "wrap", mt: 3 }}>
              <StatusBadge value={user?.isActive} />
              <Box className="command-permission-chip-v3">
                <ShieldCheck size={16} />
                {user?.permissions.length} permissions granted
              </Box>
            </Stack>
          </Box>
          <Box className="command-profile-orbit-v3" aria-hidden="true">
            <span /><span /><span />
            <Avatar><ShieldCheck size={32} /></Avatar>
          </Box>
        </Paper>

        <Paper className="dashboard-signal-card-v3" elevation={0}>
          <Typography variant="overline">Workspace signal</Typography>
          <Typography variant="h3">Protected by default</Typography>
          <Typography>
            Missing or invalid tokens return 401. Valid users without a required
            capability receive 403.
          </Typography>
          <Box className="signal-line-v3">
            <span /><span /><span /><span /><span />
          </Box>
          <Typography variant="caption">Authentication and authorization active</Typography>
        </Paper>
      </Box>

      {loading ? (
        <Paper variant="outlined" className="dashboard-loading-v3">
          <Typography variant="subtitle2">Reading workspace totals…</Typography>
          <LinearProgress />
        </Paper>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <Box className="metric-grid-v3">
          {visibleResources.map(({ key, label, to, icon: Icon, tone }, index) => (
            <Paper
              component={Link}
              to={to}
              className={`metric-card-v3 metric-tone-${tone}`}
              key={key}
              elevation={0}
            >
              <Box className="metric-card-top-v3">
                <Box className="metric-icon-v3"><Icon size={21} /></Box>
                <ArrowUpRight size={18} />
              </Box>
              <Typography className="metric-number-v3">{counts[key] ?? 0}</Typography>
              <Typography variant="subtitle1">{label}</Typography>
              <Typography variant="caption">
                {index % 2 === 0
                  ? "Records available to your current role"
                  : "Open this module to manage its workflow"}
              </Typography>
              <span className="metric-edge-v3" />
            </Paper>
          ))}
        </Box>
      )}
    </Box>
  );
}
