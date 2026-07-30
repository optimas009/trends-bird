import {
  Alert,
  AlertTitle,
  Box,
  Button as MuiButton,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  IconButton as MuiIconButton,
  InputAdornment,
  OutlinedInput,
  Pagination as MuiPagination,
  Paper,
  Select as MuiSelect,
  Stack,
  Switch,
  Tab,
  Tabs as MuiTabs,
  TextField,
  Typography,
  type ButtonProps as MuiButtonProps,
} from "@mui/material";
import {
  CircleAlert,
  Inbox,
  Search,
  X,
} from "lucide-react";
import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "../lib/utils";

type AppButtonProps = Omit<MuiButtonProps, "variant" | "size" | "color"> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  children,
  ...props
}: AppButtonProps) {
  const muiVariant =
    variant === "primary" || variant === "danger"
      ? "contained"
      : variant === "secondary"
        ? "outlined"
        : "text";
  return (
    <MuiButton
      className={cn("btn", `btn-${variant}`, `btn-${size}`, className)}
      variant={muiVariant}
      color={variant === "danger" ? "error" : "primary"}
      size={size === "sm" ? "small" : "medium"}
      {...props}
    >
      {children}
    </MuiButton>
  );
}

export function IconButton({
  label,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<typeof MuiIconButton>, "aria-label"> & {
  label: string;
  children: ReactNode;
}) {
  return (
    <MuiIconButton
      className={cn("icon-btn", className)}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </MuiIconButton>
  );
}

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Box
      component="label"
      className={cn("field", className)}
      data-invalid={Boolean(error)}
    >
      <Typography component="span" className="field-label">
        {label}
        {required && <span className="required">*</span>}
      </Typography>
      {children}
      {error ? (
        <FormHelperText error className="field-error">
          {error}
        </FormHelperText>
      ) : hint ? (
        <FormHelperText className="field-hint">{hint}</FormHelperText>
      ) : null}
    </Box>
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <OutlinedInput
      className={cn("input", className)}
      fullWidth
      size="small"
      {...(props as React.ComponentProps<typeof OutlinedInput>)}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <MuiSelect
      native
      fullWidth
      size="small"
      className={cn("input", "select", className)}
      {...(props as unknown as React.ComponentProps<typeof MuiSelect>)}
    >
      {children}
    </MuiSelect>
  );
}

export function Textarea({
  className,
  rows,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <TextField
      className={cn("input", "textarea", className)}
      fullWidth
      multiline
      minRows={rows ?? 4}
      size="small"
      {...(props as unknown as React.ComponentProps<typeof TextField>)}
    />
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <FormControlLabel
      className={cn("toggle-row", disabled && "disabled")}
      control={
        <Switch
          checked={checked}
          onChange={(_, next) => onChange(next)}
          disabled={disabled}
          color="primary"
        />
      }
      label={label}
    />
  );
}

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Paper variant="outlined" className={cn("card", className)}>
      {children}
    </Paper>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <Stack
      className="page-header"
      direction={{ xs: "column", md: "row" }}
      spacing={2}
      sx={{
        alignItems: { xs: "stretch", md: "center" },
        justifyContent: "space-between",
      }}
    >
      <Box>
        <Typography variant="h1">{title}</Typography>
        {description && <Typography color="text.secondary">{description}</Typography>}
      </Box>
      {actions && (
        <Stack className="page-actions" direction="row" spacing={1}>
          {actions}
        </Stack>
      )}
    </Stack>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <TextField
      className="search-input"
      size="small"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Search size={17} />
            </InputAdornment>
          ),
        },
      }}
    />
  );
}

export function StatusBadge({
  value,
}: {
  value: string | boolean | null | undefined;
}) {
  const label =
    typeof value === "boolean"
      ? value
        ? "Active"
        : "Inactive"
      : (value ?? "Unknown").replaceAll("_", " ");
  const normalized = String(value).toUpperCase();
  const positive =
    value === true ||
    ["ACTIVE", "PUBLISHED", "IN_STOCK", "APPROVED", "ENABLED", "COMPLETED"].includes(normalized);
  const negative =
    value === false ||
    ["INACTIVE", "ARCHIVED", "OUT_OF_STOCK", "REJECTED", "DISABLED", "FAILED"].includes(normalized);
  const warning =
    ["LOW_STOCK", "PENDING", "DRAFT", "PROCESSING", "REVIEW"].includes(normalized);
  const info = ["SCHEDULED", "VARIABLE", "SIMPLE"].includes(normalized);
  const tone = positive
    ? "success"
    : negative
      ? "danger"
      : warning
        ? "warning"
        : info
          ? "info"
          : "neutral";
  return (
    <Chip
      className={cn("badge", `badge-${tone}`)}
      label={label}
      color={
        positive
          ? "success"
          : negative
            ? "error"
            : warning
              ? "warning"
              : info
                ? "info"
                : "default"
      }
      size="small"
      variant={tone === "neutral" ? "outlined" : "filled"}
    />
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <Paper variant="outlined" className="state state-loading">
      <CircularProgress size={30} thickness={4} />
      <Typography>{label}</Typography>
    </Paper>
  );
}

export function EmptyState({
  title = "Nothing here yet",
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Paper variant="outlined" className="state state-empty">
      <Box className="state-icon"><Inbox size={28} /></Box>
      <Typography variant="h3">{title}</Typography>
      {description && <Typography color="text.secondary">{description}</Typography>}
      {action}
    </Paper>
  );
}

export function ErrorState({
  message,
  onRetry,
  title = "Could not load this screen",
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  return (
    <Alert
      className="state state-error"
      severity="error"
      icon={<CircleAlert size={24} />}
      action={
        onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{title}</AlertTitle>
      {message}
    </Alert>
  );
}

export function FormErrorSummary({
  fields,
  title = "Please fix the highlighted fields",
}: {
  fields: Record<string, string[]>;
  title?: string;
}) {
  const entries = Object.entries(fields).filter(([, messages]) => messages.length);
  if (!entries.length) return null;
  return (
    <Alert severity="error" className="form-error-summary">
      <AlertTitle>{title}</AlertTitle>
      <ul>
        {entries.slice(0, 10).map(([path, messages]) => (
          <li key={path}>
            <strong>{humanizeFieldPath(path)}:</strong> {messages[0]}
          </li>
        ))}
      </ul>
      {entries.length > 10 && <span>And {entries.length - 10} more validation issues.</span>}
    </Alert>
  );
}

function humanizeFieldPath(path: string) {
  return path
    .replace(/variants\.(\d+)/, (_, index) => `Variant ${Number(index) + 1}`)
    .replace(/media\.(\d+)/, (_, index) => `Media ${Number(index) + 1}`)
    .replace(/\.([a-z])/g, (_, letter) => ` ${letter.toUpperCase()}`)
    .replace(/^([a-z])/, (_, letter) => letter.toUpperCase());
}

export function Modal({
  open,
  title,
  children,
  onClose,
  wide = false,
  footer,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  footer?: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={wide ? "lg" : "sm"}
      aria-labelledby="app-dialog-title"
    >
      <DialogTitle id="app-dialog-title" className="modal-header">
        <Typography variant="h2">{title}</Typography>
        <IconButton label="Close" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers className="modal-body">{children}</DialogContent>
      {footer && <DialogActions className="modal-footer">{footer}</DialogActions>}
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  onCancel,
  onConfirm,
  busy,
}: {
  open: boolean;
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </>
      }
    >
      <Typography className="confirm-message">{message}</Typography>
    </Modal>
  );
}

export function Pagination({
  meta,
  onPage,
}: {
  meta?: { page: number; totalPages: number; total: number };
  onPage: (page: number) => void;
}) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <Stack
      className="pagination"
      direction={{ xs: "column", sm: "row" }}
      spacing={1.5}
      sx={{ alignItems: "center", justifyContent: "space-between" }}
    >
      <Typography color="text.secondary">{meta.total} total records</Typography>
      <MuiPagination
        count={meta.totalPages}
        page={meta.page}
        onChange={(_, page) => onPage(page)}
        color="primary"
        shape="rounded"
      />
    </Stack>
  );
}

export function TableShell({ children }: { children: ReactNode }) {
  return (
    <Paper variant="outlined" className="table-wrap">
      <table>{children}</table>
    </Paper>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string; count?: number; errorCount?: number }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <MuiTabs
      className="app-tabs"
      value={active}
      onChange={(_, value: string) => onChange(value)}
      variant="scrollable"
      scrollButtons="auto"
      allowScrollButtonsMobile
    >
      {tabs.map((tab) => (
        <Tab
          key={tab.id}
          value={tab.id}
          label={
            <Stack
              component="span"
              className="app-tab-label"
              direction="row"
              spacing={0.9}
              sx={{ alignItems: "center" }}
            >
              <Typography component="span" className="app-tab-text">
                {tab.label}
              </Typography>
              {tab.count !== undefined && (
                <Chip
                  className="app-tab-count"
                  label={tab.count}
                  size="small"
                  aria-label={`${tab.label}: ${tab.count}`}
                />
              )}
              {Boolean(tab.errorCount) && (
                <Chip
                  className="app-tab-error-count"
                  label={tab.errorCount}
                  size="small"
                  color="error"
                  aria-label={`${tab.label}: ${tab.errorCount} validation errors`}
                />
              )}
            </Stack>
          }
        />
      ))}
    </MuiTabs>
  );
}
