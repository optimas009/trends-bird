import {
  AppBar,
  Avatar,
  Box,
  Divider,
  Drawer,
  IconButton as MuiIconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu as MuiMenu,
  MenuItem,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  Boxes,
  ChevronDown,
  Feather,
  FolderTree,
  Gauge,
  Images,
  KeyRound,
  LogOut,
  Menu as MenuIcon,
  Package,
  ShieldCheck,
  Sparkles,
  Tags,
  Users,
} from "lucide-react";
import { useState, type MouseEvent } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const drawerWidth = 292;
const navItems = [
  { to: "/", label: "Control room", caption: "Workspace overview", icon: Gauge, permission: "dashboard:watch" },
  { to: "/permissions", label: "Permissions", caption: "System capabilities", icon: KeyRound, permission: "permission:watch" },
  { to: "/roles", label: "Roles", caption: "Permission bundles", icon: ShieldCheck, permission: "role:watch" },
  { to: "/users", label: "Users", caption: "Dashboard accounts", icon: Users, permission: "user:watch" },
  { to: "/media", label: "Media library", caption: "Reusable assets", icon: Images, permission: "media:watch" },
  { to: "/categories", label: "Categories", caption: "Nested catalog tree", icon: FolderTree, permission: "category:watch" },
  { to: "/brands", label: "Brands", caption: "Manufacturers & labels", icon: Tags, permission: "brand:watch" },
  { to: "/attributes", label: "Attributes", caption: "Variant dimensions", icon: Boxes, permission: "attribute:watch" },
  { to: "/products", label: "Products", caption: "Catalog & inventory", icon: Package, permission: "product:watch" },
];

function initials(name?: string) {
  return (name ?? "Admin")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function DashboardLayout() {
  const { user, can, logout } = useAuth();
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up("lg"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const location = useLocation();
  const visible = navItems.filter((item) => can(item.permission));
  const current = navItems.find(
    (item) =>
      location.pathname === item.to ||
      (item.to !== "/" && location.pathname.startsWith(item.to)),
  );

  const drawer = (
    <Box className="nav-rail-v3">
      <Box className="nav-glow" aria-hidden="true" />
      <Stack
        className="nav-brand-v3"
        direction="row"
        spacing={1.5}
        sx={{ alignItems: "center" }}
      >
        <Box className="nav-brand-symbol-v3"><Feather size={23} /></Box>
        <Box>
          <Typography variant="h6">Trends Bird</Typography>
          <Typography variant="caption">Operations console</Typography>
        </Box>
      </Stack>

      <Box className="nav-workspace-chip">
        <Sparkles size={15} />
        <Box>
          <Typography variant="overline">Workspace</Typography>
          <Typography variant="body2">Commerce administration</Typography>
        </Box>
      </Box>

      <Typography className="nav-section-label" variant="overline">
        Modules
      </Typography>

      <List className="nav-list-v3" disablePadding>
        {visible.map(({ to, label, caption, icon: Icon }) => (
          <ListItemButton
            key={to}
            component={NavLink}
            to={to}
            end={to === "/"}
            selected={
              location.pathname === to ||
              (to !== "/" && location.pathname.startsWith(to))
            }
            onClick={() => setMobileOpen(false)}
            className="nav-link-v3"
          >
            <ListItemIcon><Icon size={19} /></ListItemIcon>
            <ListItemText primary={label} secondary={caption} />
          </ListItemButton>
        ))}
      </List>

      <Box className="nav-footer-v3">
        <Box className="nav-security-card-v3">
          <Box className="nav-security-icon-v3"><ShieldCheck size={19} /></Box>
          <Box>
            <Typography variant="subtitle2">Server-authorized</Typography>
            <Typography variant="caption">
              The interface mirrors your role. The API remains the final authority.
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box className="app-shell-v3">
      <Drawer
        variant={desktop ? "permanent" : "temporary"}
        open={desktop || mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          width: desktop ? drawerWidth : undefined,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: drawerWidth,
            border: 0,
            background: "#050506",
            boxShadow: "18px 0 60px rgba(5, 28, 34, .10)",
          },
        }}
      >
        {drawer}
      </Drawer>

      <Box className="workspace-v3" sx={{ ml: desktop ? `${drawerWidth}px` : 0 }}>
        <AppBar position="sticky" color="transparent" elevation={0} className="workspace-bar-v3">
          <Toolbar className="workspace-toolbar-v3">
            <Stack
              direction="row"
              spacing={1.5}
              sx={{ alignItems: "center", minWidth: 0 }}
            >
              {!desktop && (
                <MuiIconButton onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                  <MenuIcon size={22} />
                </MuiIconButton>
              )}
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <span className="workspace-live-dot" />
                  <Typography variant="overline">Admin workspace</Typography>
                </Stack>
                <Typography variant="h5" noWrap>{current?.label ?? "Workspace"}</Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Tooltip title="Open account menu">
                <Box
                  component="button"
                  type="button"
                  className="account-trigger-v3"
                  onClick={(event: MouseEvent<HTMLElement>) => setProfileAnchor(event.currentTarget)}
                >
                  <Avatar>{initials(user?.name)}</Avatar>
                  <Box className="account-copy-v3">
                    <Typography variant="subtitle2">{user?.name}</Typography>
                    <Typography variant="caption">{user?.role.name}</Typography>
                  </Box>
                  <ChevronDown size={16} />
                </Box>
              </Tooltip>
              <MuiMenu
                anchorEl={profileAnchor}
                open={Boolean(profileAnchor)}
                onClose={() => setProfileAnchor(null)}
                slotProps={{ paper: { className: "account-menu-v3" } }}
              >
                <Box className="account-menu-head-v3">
                  <Typography variant="subtitle2">{user?.email}</Typography>
                  <Typography variant="caption">{user?.permissions.length} granted permissions</Typography>
                </Box>
                <Divider />
                <MenuItem onClick={() => void logout()}>
                  <ListItemIcon><LogOut size={18} /></ListItemIcon>
                  Sign out
                </MenuItem>
              </MuiMenu>
            </Stack>
          </Toolbar>
        </AppBar>

        <Box component="main" className="page-content-v3">
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
