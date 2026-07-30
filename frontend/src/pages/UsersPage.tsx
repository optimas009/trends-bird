import { Edit3, Plus, Trash2, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  FormErrorSummary,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  TableShell,
  Toggle,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type { ApiMeta, Role, UserRecord } from "../lib/types";
import { formatDate, getFormErrorFields, getErrorMessage } from "../lib/utils";

type UserForm = {
  name: string;
  email: string;
  password: string;
  phone: string;
  gender: string;
  avatarUrl: string;
  roleId: string;
  isActive: boolean;
};
const emptyForm: UserForm = {
  name: "",
  email: "",
  password: "",
  phone: "",
  gender: "",
  avatarUrl: "",
  roleId: "",
  isActive: true,
};

export function UsersPage() {
  const { user, can } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleId, setRoleId] = useState("");
  const [active, setActive] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<UserRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<UserForm>(emptyForm);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<UserRecord | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [userResult, roleResult] = await Promise.all([
        getData<UserRecord[]>("/users", {
          params: {
            search: search || undefined,
            roleId: roleId || undefined,
            isActive: active || undefined,
            page,
            limit: 10,
          },
        }),
        getData<Role[]>("/roles", { params: { page: 1, limit: 100 } }),
      ]);
      setUsers(userResult.data);
      setMeta(userResult.meta);
      setRoles(roleResult.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, search, roleId, active]);
  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      roleId: roles.find((role) => role.status === "ACTIVE")?.id ?? "",
    });
    setFields({});
    setFormOpen(true);
  };
  const openEdit = (record: UserRecord) => {
    setEditing(record);
    setForm({
      name: record.name,
      email: record.email,
      password: "",
      phone: record.phone ?? "",
      gender: record.gender ?? "",
      avatarUrl: record.avatarUrl ?? "",
      roleId: record.role.id,
      isActive: record.isActive,
    });
    setFields({});
    setFormOpen(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        email: form.email,
        phone: form.phone || null,
        gender: form.gender || null,
        avatarUrl: form.avatarUrl || null,
        roleId: form.roleId,
        isActive: form.isActive,
      };
      if (form.password) payload.password = form.password;
      if (!editing && !form.password) payload.password = "";
      if (editing) await sendData("patch", `/users/${editing.id}`, payload);
      else await sendData("post", "/users", payload);
      showToast(editing ? "User updated." : "User created.");
      setFormOpen(false);
      await load();
    } catch (requestError) {
      setFields(getFormErrorFields(requestError));
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await sendData("delete", `/users/${deleting.id}`);
      showToast("User deleted.");
      setDeleting(null);
      await load();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <PageHeader
        title="Users"
        description="Create dashboard accounts, assign one explicit role and control active status."
        actions={
          can("user:create") ? (
            <Button onClick={openCreate}>
              <Plus size={17} />
              New user
            </Button>
          ) : undefined
        }
      />
      <Card>
        <div className="toolbar toolbar-wrap">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search name or email"
          />
          <Select
            value={roleId}
            onChange={(event) => {
              setRoleId(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </Select>
          <Select
            value={active}
            onChange={(event) => {
              setActive(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last login</th>
                  <th>Created</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <div className="name-cell">
                        {record.avatarUrl ? (
                          <img
                            className="table-avatar"
                            src={record.avatarUrl}
                            alt=""
                          />
                        ) : (
                          <span className="table-icon">
                            <UserRound size={17} />
                          </span>
                        )}
                        <div>
                          <strong>{record.name}</strong>
                          <span>{record.email}</span>
                        </div>
                      </div>
                    </td>
                    <td>{record.role.name}</td>
                    <td>
                      <StatusBadge value={record.isActive} />
                    </td>
                    <td>{formatDate(record.lastLoginAt)}</td>
                    <td>{formatDate(record.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        {can("user:update") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-edit"
                            onClick={() => openEdit(record)}
                          >
                            <Edit3 size={16} />
                            Edit
                          </Button>
                        )}
                        {can("user:delete") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-delete"
                            onClick={() => setDeleting(record)}
                            disabled={record.id === user?.id}
                          >
                            <Trash2 size={16} />
                            Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </Card>
      <Modal
        open={formOpen}
        title={editing ? "Edit user" : "Create user"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button form="user-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save user"}
            </Button>
          </>
        }
      >
        <form id="user-form" className="form-stack" onSubmit={submit}>
          <FormErrorSummary fields={fields} />
          <div className="form-grid">
            <Field label="Full name" required error={fields.name?.[0]}>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </Field>
            <Field label="Email" required error={fields.email?.[0]}>
              <Input
                type="email"
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
              />
            </Field>
            <Field
              label={editing ? "New password" : "Password"}
              required={!editing}
              error={fields.password?.[0]}
              hint={
                editing
                  ? "Leave blank to keep the current password."
                  : "At least 8 characters."
              }
            >
              <Input
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm({ ...form, password: event.target.value })
                }
              />
            </Field>
            <Field label="Phone" error={fields.phone?.[0]}>
              <Input
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
                placeholder="+8801…"
              />
            </Field>
            <Field label="Gender" error={fields.gender?.[0]}>
              <Select
                value={form.gender}
                onChange={(event) =>
                  setForm({ ...form, gender: event.target.value })
                }
              >
                <option value="">Not specified</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
              </Select>
            </Field>
            <Field label="Role" required error={fields.roleId?.[0]}>
              <Select
                value={form.roleId}
                onChange={(event) =>
                  setForm({ ...form, roleId: event.target.value })
                }
                disabled={editing?.id === user?.id}
              >
                <option value="">Choose a role</option>
                {roles
                  .filter(
                    (role) =>
                      role.status === "ACTIVE" || role.id === form.roleId,
                  )
                  .map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>
          <Field label="Avatar URL" error={fields.avatarUrl?.[0]}>
            <Input
              type="url"
              value={form.avatarUrl}
              onChange={(event) =>
                setForm({ ...form, avatarUrl: event.target.value })
              }
              placeholder="https://…"
            />
          </Field>
          <Toggle
            label="User is active"
            checked={form.isActive}
            onChange={(isActive) => setForm({ ...form, isActive })}
          />
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete user?"
        message={`Permanently delete ${deleting?.name ?? "this user"}? Your own account cannot be deleted.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
