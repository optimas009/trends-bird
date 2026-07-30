import { alpha, createTheme } from "@mui/material/styles";

const black = "#08090B";
const emerald = "#159A62";
const amber = "#F2A900";
const red = "#D92D20";

export const appTheme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: {
      main: emerald,
      dark: "#0C7448",
      light: "#DCFCE7",
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: amber,
      dark: "#B77900",
      light: "#FFF4CC",
      contrastText: black,
    },
    background: {
      default: "#F4F5F7",
      paper: "#FFFFFF",
    },
    text: {
      primary: "#181A1F",
      secondary: "#667085",
    },
    divider: "#E2E5EA",
    error: { main: red, dark: "#B42318", light: "#FEE4E2" },
    warning: { main: "#D97706", dark: "#A35400", light: "#FEF0C7" },
    success: { main: "#15803D", dark: "#116932", light: "#DCFCE7" },
    info: { main: "#2563EB", dark: "#1D4ED8", light: "#DBEAFE" },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: '"Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif',
    h1: {
      fontFamily: '"Sora", "Plus Jakarta Sans", sans-serif',
      fontWeight: 750,
      fontSize: "clamp(2rem, 3vw, 3.1rem)",
      lineHeight: 1.06,
      letterSpacing: "-0.045em",
    },
    h2: {
      fontFamily: '"Sora", "Plus Jakarta Sans", sans-serif',
      fontWeight: 750,
      letterSpacing: "-0.035em",
    },
    h3: {
      fontFamily: '"Sora", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
      letterSpacing: "-0.025em",
    },
    h4: { fontWeight: 750, letterSpacing: "-0.02em" },
    h5: { fontWeight: 750, letterSpacing: "-0.02em" },
    h6: { fontWeight: 750, letterSpacing: "-0.01em" },
    button: { textTransform: "none", fontWeight: 750, letterSpacing: 0 },
    overline: { fontWeight: 800, letterSpacing: "0.12em" },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          minWidth: 320,
          minHeight: "100vh",
          background:
            "radial-gradient(circle at 5% 0%, rgba(21,154,98,.08), transparent 26%), radial-gradient(circle at 96% 5%, rgba(242,169,0,.07), transparent 22%), #F4F5F7",
        },
        "::selection": { background: alpha(emerald, 0.2) },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 11,
          minHeight: 42,
          paddingInline: 18,
          boxShadow: "none",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
        outlined: { borderColor: "#E2E5EA" },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 11,
          backgroundColor: "#FFFFFF",
          transition: "box-shadow .18s ease, border-color .18s ease",
          "&.Mui-focused": { boxShadow: "0 0 0 4px rgba(21,154,98,.10)" },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
          border: "1px solid #E2E5EA",
          boxShadow: "0 32px 100px rgba(8,9,11,.22)",
          overflow: "hidden",
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { fontWeight: 750, borderRadius: 999 } },
    },
    MuiSwitch: {
      styleOverrides: {
        switchBase: {
          "&.Mui-checked": {
            color: emerald,
            "+ .MuiSwitch-track": { backgroundColor: emerald, opacity: 1 },
          },
        },
        track: { borderRadius: 20 },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { height: 3, borderRadius: 99, backgroundColor: emerald },
      },
    },
  },
});
