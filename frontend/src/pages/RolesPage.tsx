import { Edit3, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { PermissionGrid } from "../components/PermissionGrid";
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
  Textarea,
  Toggle,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type { ApiMeta, PermissionGroup, Role } from "../lib/types";
import { getFormErrorFields, getErrorMessage } from "../lib/utils";

type RoleForm = {
  name: string;
  description: string;
  status: "ACTIVE" | "INACTIVE";
  permissionIds: string[];
  grantAll: boolean;
};
const emptyForm: RoleForm = {
  name: "",
  description: "",
  status: "ACTIVE",
  permissionIds: [],
  grantAll: false,
};

export function RolesPage() {
  const { user, can, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissionGroups, setPermissionGroups] = useState<PermissionGroup[]>(
    [],
  );
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [form, setForm] = useState<RoleForm>(emptyForm);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Role | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [roleResult, permissionResult] = await Promise.all([
        getData<Role[]>("/roles", {
          params: {
            search: search || undefined,
            status: status || undefined,
            page,
            limit: 10,
          },
        }),
        can("permission:read")
          ? getData<PermissionGroup[]>("/permission-groups", {
              params: { page: 1, limit: 100 },
            })
          : Promise.resolve({ data: [] as PermissionGroup[] }),
      ]);
      setRoles(roleResult.data);
      setMeta(roleResult.meta);
      setPermissionGroups(permissionResult.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, search, status]);
  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFields({});
    setFormOpen(true);
  };
  const openEdit = async (role: Role) => {
    setFields({});
    setEditing(role);
    setForm({
      name: role.name,
      description: role.description ?? "",
      status: role.status,
      permissionIds: role.permissions.map((permission) => permission.id),
      grantAll: false,
    });
    setFormOpen(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        status: form.status,
        permissionIds: form.grantAll ? undefined : form.permissionIds,
        grantAll: form.grantAll || undefined,
      };
      if (editing) await sendData("patch", `/roles/${editing.id}`, payload);
      else await sendData("post", "/roles", payload);
      showToast(editing ? "Role updated." : "Role created.");
      setFormOpen(false);
      await load();
      await refreshUser();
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
      await sendData("delete", `/roles/${deleting.id}`);
      showToast("Role deleted.");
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
        title="Roles"
        description="Bundle permissions into named job functions. A user can hold exactly one role."
        actions={
          can("role:create") ? (
            <Button onClick={openCreate}>
              <Plus size={17} />
              New role
            </Button>
          ) : undefined
        }
      />
      <Card>
        <div className="toolbar">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search roles"
          />
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : roles.length === 0 ? (
          <EmptyState title="No roles found" />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Users</th>
                  <th>Permissions</th>
                  <th>Updated</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => {
                  const ownRole = role.id === user?.role.id;
                  return (
                    <tr key={role.id}>
                      <td>
                        <div className="name-cell">
                          <span className="table-icon">
                            <ShieldCheck size={17} />
                          </span>
                          <div>
                            <strong>{role.name}</strong>
                            <span>{role.description || "No description"}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge value={role.status} />
                      </td>
                      <td>{role.userCount}</td>
                      <td>{role.permissions.length}</td>
                      <td>{new Date(role.updatedAt).toLocaleDateString()}</td>
                      <td>
                        <div className="row-actions">
                          {can("role:update") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="btn-edit"
                              onClick={() => void openEdit(role)}
                              disabled={ownRole}
                              title={
                                ownRole
                                  ? "The API prevents changing your own role permissions"
                                  : undefined
                              }
                            >
                              <Edit3 size={16} />
                              Edit
                            </Button>
                          )}
                          {can("role:delete") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="btn-delete"
                              onClick={() => setDeleting(role)}
                              disabled={ownRole || role.userCount > 0}
                            >
                              <Trash2 size={16} />
                              Delete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableShell>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </Card>
      <Modal
        open={formOpen}
        title={editing ? "Edit role" : "Create role"}
        onClose={() => setFormOpen(false)}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button form="role-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save role"}
            </Button>
          </>
        }
      >
        <form id="role-form" className="form-stack" onSubmit={submit}>
          <FormErrorSummary fields={fields} />
          <div className="form-grid">
            <Field label="Role name" required error={fields.name?.[0]}>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </Field>
            <Field label="Status" error={fields.status?.[0]}>
              <Select
                value={form.status}
                onChange={(event) =>
                  setForm({
                    ...form,
                    status: event.target.value as RoleForm["status"],
                  })
                }
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </Select>
            </Field>
          </div>
          <Field label="Description" error={fields.description?.[0]}>
            <Textarea
              rows={3}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
            />
          </Field>
          <Toggle
            label="Grant every current permission"
            checked={form.grantAll}
            onChange={(grantAll) => setForm({ ...form, grantAll })}
          />
          <PermissionGrid
            groups={permissionGroups}
            selected={form.permissionIds}
            onChange={(permissionIds) =>
              setForm({ ...form, permissionIds, grantAll: false })
            }
            disabled={form.grantAll}
          />
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete role?"
        message={`Delete ${deleting?.name ?? "this role"}? Assigned roles cannot be deleted.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
