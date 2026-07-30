import { Edit3, Plus, Tags, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { MediaPicker, SelectedMedia } from "../components/MediaPicker";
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
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type { ApiMeta, Brand, MediaRecord } from "../lib/types";
import { getFormErrorFields, getErrorMessage, slugify } from "../lib/utils";

type FormState = {
  name: string;
  slug: string;
  description: string;
  logoId: string;
  status: "ACTIVE" | "INACTIVE";
};
const emptyForm: FormState = {
  name: "",
  slug: "",
  description: "",
  logoId: "",
  status: "ACTIVE",
};

export function BrandsPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Brand[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Brand | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [selectedLogo, setSelectedLogo] = useState<MediaRecord | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Brand | null>(null);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getData<Brand[]>("/brands", {
        params: {
          search: search || undefined,
          status: status || undefined,
          page,
          limit: 20,
        },
      });
      setItems(result.data);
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
  }, [page, search, status]);
  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setSelectedLogo(null);
    setFields({});
    setFormOpen(true);
  };
  const openEdit = (brand: Brand) => {
    setEditing(brand);
    setForm({
      name: brand.name,
      slug: brand.slug,
      description: brand.description ?? "",
      logoId: brand.logoId ?? "",
      status: brand.status,
    });
    setSelectedLogo(
      brand.logo
        ? ({
            ...brand.logo,
            originalName: brand.logo.title ?? "Brand logo",
            fileName: "",
            storedPath: "",
            mimeType: "image/*",
            type: "IMAGE",
            size: 0,
            createdAt: "",
            updatedAt: "",
          } as MediaRecord)
        : null,
    );
    setFields({});
    setFormOpen(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    try {
      const payload = {
        ...form,
        description: form.description || null,
        logoId: form.logoId || null,
      };
      if (editing) await sendData("patch", `/brands/${editing.id}`, payload);
      else await sendData("post", "/brands", payload);
      showToast(editing ? "Brand updated." : "Brand created.");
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
      await sendData("delete", `/brands/${deleting.id}`);
      showToast("Brand deleted.");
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
        title="Brands"
        description="Manage manufacturers and labels, each with an optional reusable media-library logo."
        actions={
          can("brand:create") ? (
            <Button onClick={openCreate}>
              <Plus size={17} />
              New brand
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
            placeholder="Search brands"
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
        ) : items.length === 0 ? (
          <EmptyState title="No brands found" />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>Brand</th>
                  <th>Slug</th>
                  <th>Status</th>
                  <th>Products</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((brand) => (
                  <tr key={brand.id}>
                    <td>
                      <div className="name-cell">
                        {brand.logo ? (
                          <img
                            className="table-avatar square"
                            src={
                              brand.logo.thumbnailUrl ?? brand.logo.publicUrl
                            }
                            alt=""
                          />
                        ) : (
                          <span className="table-icon">
                            <Tags size={17} />
                          </span>
                        )}
                        <div>
                          <strong>{brand.name}</strong>
                          <span>{brand.description || "No description"}</span>
                        </div>
                      </div>
                    </td>
                    <td>/{brand.slug}</td>
                    <td>
                      <StatusBadge value={brand.status} />
                    </td>
                    <td>{brand._count?.products ?? 0}</td>
                    <td>
                      <div className="row-actions">
                        {can("brand:update") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-edit"
                            onClick={() => openEdit(brand)}
                          >
                            <Edit3 size={16} />
                            Edit
                          </Button>
                        )}
                        {can("brand:delete") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-delete"
                            onClick={() => setDeleting(brand)}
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
        title={editing ? "Edit brand" : "Create brand"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button form="brand-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save brand"}
            </Button>
          </>
        }
      >
        <form id="brand-form" className="form-stack" onSubmit={submit}>
          <FormErrorSummary fields={fields} />
          <div className="form-grid">
            <Field label="Name" required error={fields.name?.[0]}>
              <Input
                value={form.name}
                onChange={(event) =>
                  setForm({
                    ...form,
                    name: event.target.value,
                    slug: editing ? form.slug : slugify(event.target.value),
                  })
                }
              />
            </Field>
            <Field label="Slug" required error={fields.slug?.[0]}>
              <Input
                value={form.slug}
                onChange={(event) =>
                  setForm({ ...form, slug: slugify(event.target.value) })
                }
              />
            </Field>
            <Field label="Status" error={fields.status?.[0]}>
              <Select
                value={form.status}
                onChange={(event) =>
                  setForm({
                    ...form,
                    status: event.target.value as FormState["status"],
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
              rows={4}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
            />
          </Field>
          <Field label="Logo" error={fields.logoId?.[0]}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPickerOpen(true)}
            >
              Choose from media library
            </Button>
          </Field>
          <SelectedMedia
            media={selectedLogo}
            onRemove={() => {
              setSelectedLogo(null);
              setForm({ ...form, logoId: "" });
            }}
          />
        </form>
      </Modal>
      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedIds={form.logoId ? [form.logoId] : []}
        onSelect={(selected) => {
          const media = selected[0] ?? null;
          setSelectedLogo(media);
          setForm({ ...form, logoId: media?.id ?? "" });
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete brand?"
        message={`Delete ${deleting?.name ?? "this brand"}? Brands referenced by products cannot be deleted.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
