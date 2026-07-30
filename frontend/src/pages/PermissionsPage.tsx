import { Edit3, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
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
  TableShell,
  Textarea,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type { ApiMeta, PermissionGroup } from "../lib/types";
import { getFormErrorFields, getErrorMessage } from "../lib/utils";
import { useAuth } from "../context/AuthContext";

const standardActions = [
  "watch",
  "create",
  "read",
  "update",
  "delete",
  "upload",
  "write",
  "approve",
  "status",
];

type FormState = {
  name: string;
  description: string;
  actions: string[];
  custom: string;
};
const emptyForm: FormState = {
  name: "",
  description: "",
  actions: ["watch", "read"],
  custom: "",
};

export function PermissionsPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const [groups, setGroups] = useState<PermissionGroup[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<PermissionGroup | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<PermissionGroup | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getData<PermissionGroup[]>("/permission-groups", {
        params: { search: search || undefined, page, limit: 10 },
      });
      setGroups(result.data);
      setMeta(result.meta);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFields({});
    setFormOpen(true);
  };
  const openEdit = (group: PermissionGroup) => {
    const actions = group.permissions.map(
      (permission) => permission.name.split(":")[1],
    );
    const custom = actions
      .filter((action) => !standardActions.includes(action))
      .join(", ");
    setEditing(group);
    setForm({
      name: group.name,
      description: group.description ?? "",
      actions: actions.filter((action) => standardActions.includes(action)),
      custom,
    });
    setFields({});
    setFormOpen(true);
  };
  const toggleAction = (action: string) =>
    setForm((current) => ({
      ...current,
      actions: current.actions.includes(action)
        ? current.actions.filter((item) => item !== action)
        : [...current.actions, action],
    }));
  const allActions = useMemo(
    () => [
      ...new Set([
        ...form.actions,
        ...form.custom
          .split(",")
          .map((item) => item.trim().toLowerCase())
          .filter(Boolean),
      ]),
    ],
    [form],
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        actions: allActions,
      };
      if (editing)
        await sendData("patch", `/permission-groups/${editing.id}`, payload);
      else await sendData("post", "/permission-groups", payload);
      showToast(
        editing ? "Permission group updated." : "Permission group created.",
      );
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
      await sendData("delete", `/permission-groups/${deleting.id}`);
      showToast("Permission group deleted.");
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
        title="Permissions"
        description="Define module-level capabilities and the actions available inside each module."
        actions={
          can("permission:create") ? (
            <Button onClick={openCreate}>
              <Plus size={17} />
              New group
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
            placeholder="Search groups and actions"
          />
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : groups.length === 0 ? (
          <EmptyState title="No permission groups" />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>Module</th>
                  <th>Description</th>
                  <th>Actions</th>
                  <th>Usage</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.id}>
                    <td>
                      <strong>{group.name}</strong>
                    </td>
                    <td>{group.description || "—"}</td>
                    <td>
                      <div className="chip-list">
                        {group.permissions.map((permission) => (
                          <span className="chip" key={permission.id}>
                            {permission.name.split(":")[1]}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      {group.permissions.reduce(
                        (sum, permission) =>
                          sum + (permission._count?.rolePermissions ?? 0),
                        0,
                      )}{" "}
                      role links
                    </td>
                    <td>
                      <div className="row-actions">
                        {can("permission:update") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-edit"
                            onClick={() => openEdit(group)}
                          >
                            <Edit3 size={16} />
                            Edit
                          </Button>
                        )}
                        {can("permission:delete") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-delete"
                            onClick={() => setDeleting(group)}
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
        title={editing ? "Edit permission group" : "Create permission group"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button form="permission-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save group"}
            </Button>
          </>
        }
      >
        <form id="permission-form" className="form-stack" onSubmit={submit}>
          <FormErrorSummary fields={fields} />
          <Field label="Module name" required error={fields.name?.[0]}>
            <Input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="Product"
            />
          </Field>
          <Field label="Description" error={fields.description?.[0]}>
            <Textarea
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              rows={3}
            />
          </Field>
          <Field label="Standard actions" required error={fields.actions?.[0]}>
            <div className="check-grid">
              {standardActions.map((action) => (
                <label key={action}>
                  <input
                    type="checkbox"
                    checked={form.actions.includes(action)}
                    onChange={() => toggleAction(action)}
                  />
                  {action}
                </label>
              ))}
            </div>
          </Field>
          <Field
            label="Custom actions"
            hint="Comma-separated, lowercase action names such as publish, export"
          >
            <Input
              value={form.custom}
              onChange={(event) =>
                setForm({ ...form, custom: event.target.value })
              }
              placeholder="publish, export"
            />
          </Field>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete permission group?"
        message={`This will delete ${deleting?.name ?? "this group"} and its role links. The API will prevent unsafe role-management changes.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
