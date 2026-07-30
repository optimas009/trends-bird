import { Boxes, Edit3, Plus, Settings2, Trash2 } from "lucide-react";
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
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type {
  ApiMeta,
  AttributeRecord,
  AttributeType,
  AttributeValue,
  MediaRecord,
} from "../lib/types";
import { getFormErrorFields, getErrorMessage, slugify } from "../lib/utils";

type AttributeForm = { name: string; slug: string; type: AttributeType };
type ValueForm = {
  value: string;
  slug: string;
  referenceValue: string;
  mediaId: string;
  sortOrder: string;
};
const emptyAttribute: AttributeForm = { name: "", slug: "", type: "DROPDOWN" };
const emptyValue: ValueForm = {
  value: "",
  slug: "",
  referenceValue: "",
  mediaId: "",
  sortOrder: "0",
};

export function AttributesPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<AttributeRecord[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AttributeRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<AttributeForm>(emptyAttribute);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<AttributeRecord | null>(null);
  const [managing, setManaging] = useState<AttributeRecord | null>(null);
  const [valueEditing, setValueEditing] = useState<AttributeValue | null>(null);
  const [valueForm, setValueForm] = useState<ValueForm>(emptyValue);
  const [valueOpen, setValueOpen] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState<MediaRecord | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deletingValue, setDeletingValue] = useState<AttributeValue | null>(
    null,
  );
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getData<AttributeRecord[]>("/attributes", {
        params: {
          search: search || undefined,
          type: type || undefined,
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
  }, [page, search, type]);
  const loadDetail = async (id: string) => {
    const result = await getData<AttributeRecord>(`/attributes/${id}`);
    setManaging(result.data);
    return result.data;
  };
  const openCreate = () => {
    setEditing(null);
    setForm(emptyAttribute);
    setFields({});
    setFormOpen(true);
  };
  const openEdit = (attribute: AttributeRecord) => {
    setEditing(attribute);
    setForm({
      name: attribute.name,
      slug: attribute.slug,
      type: attribute.type,
    });
    setFields({});
    setFormOpen(true);
  };
  const submitAttribute = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    try {
      if (editing) await sendData("patch", `/attributes/${editing.id}`, form);
      else await sendData("post", "/attributes", { ...form, values: [] });
      showToast(editing ? "Attribute updated." : "Attribute created.");
      setFormOpen(false);
      await load();
    } catch (requestError) {
      setFields(getFormErrorFields(requestError));
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  const removeAttribute = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await sendData("delete", `/attributes/${deleting.id}`);
      showToast("Attribute deleted.");
      setDeleting(null);
      await load();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  const openValue = (value?: AttributeValue) => {
    setValueEditing(value ?? null);
    setValueForm(
      value
        ? {
            value: value.value,
            slug: value.slug,
            referenceValue: value.referenceValue ?? "",
            mediaId: value.mediaId ?? "",
            sortOrder: String(value.sortOrder),
          }
        : emptyValue,
    );
    setSelectedMedia(value?.media ?? null);
    setFields({});
    setValueOpen(true);
  };
  const submitValue = async (event: FormEvent) => {
    event.preventDefault();
    if (!managing) return;
    setBusy(true);
    setFields({});
    try {
      const payload = {
        value: valueForm.value,
        slug: valueForm.slug,
        referenceValue: valueForm.referenceValue || null,
        mediaId: valueForm.mediaId || null,
        sortOrder: Number(valueForm.sortOrder),
      };
      if (valueEditing)
        await sendData(
          "patch",
          `/attributes/${managing.id}/values/${valueEditing.id}`,
          payload,
        );
      else await sendData("post", `/attributes/${managing.id}/values`, payload);
      showToast(
        valueEditing ? "Attribute value updated." : "Attribute value added.",
      );
      setValueOpen(false);
      await loadDetail(managing.id);
      await load();
    } catch (requestError) {
      setFields(getFormErrorFields(requestError));
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  const removeValue = async () => {
    if (!managing || !deletingValue) return;
    setBusy(true);
    try {
      await sendData(
        "delete",
        `/attributes/${managing.id}/values/${deletingValue.id}`,
      );
      showToast("Attribute value deleted.");
      setDeletingValue(null);
      await loadDetail(managing.id);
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
        title="Attributes"
        description="Create product dimensions such as size, colour and storage, then manage their values independently."
        actions={
          can("attribute:create") ? (
            <Button onClick={openCreate}>
              <Plus size={17} />
              New attribute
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
            placeholder="Search attributes or values"
          />
          <Select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            <option value="DROPDOWN">Dropdown</option>
            <option value="RADIO">Radio</option>
            <option value="CHECKBOX">Checkbox</option>
            <option value="COLOR_SWATCH">Colour swatch</option>
            <option value="IMAGE_SWATCH">Image swatch</option>
          </Select>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState title="No attributes found" />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>Attribute</th>
                  <th>Type</th>
                  <th>Values</th>
                  <th>Slug</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((attribute) => (
                  <tr key={attribute.id}>
                    <td>
                      <div className="name-cell">
                        <span className="table-icon">
                          <Boxes size={17} />
                        </span>
                        <strong>{attribute.name}</strong>
                      </div>
                    </td>
                    <td>
                      <StatusBadge value={attribute.type} />
                    </td>
                    <td>{attribute._count?.values ?? 0}</td>
                    <td>/{attribute.slug}</td>
                    <td>
                      <div className="row-actions">
                        {can("attribute:read") && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void loadDetail(attribute.id)}
                          >
                            <Settings2 size={16} />
                            Values
                          </Button>
                        )}
                        {can("attribute:update") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-edit"
                            onClick={() => openEdit(attribute)}
                          >
                            <Edit3 size={16} />
                            Edit
                          </Button>
                        )}
                        {can("attribute:delete") && (
                          <Button
                            variant="ghost"
                            size="sm"
                              className="btn-delete"
                            onClick={() => setDeleting(attribute)}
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
        title={editing ? "Edit attribute" : "Create attribute"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button form="attribute-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save attribute"}
            </Button>
          </>
        }
      >
        <form
          id="attribute-form"
          className="form-stack"
          onSubmit={submitAttribute}
        >
          <FormErrorSummary fields={fields} />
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
          <Field label="Input type" required error={fields.type?.[0]}>
            <Select
              value={form.type}
              onChange={(event) =>
                setForm({ ...form, type: event.target.value as AttributeType })
              }
            >
              <option value="DROPDOWN">Dropdown</option>
              <option value="RADIO">Radio</option>
              <option value="CHECKBOX">Checkbox</option>
              <option value="COLOR_SWATCH">Colour swatch</option>
              <option value="IMAGE_SWATCH">Image swatch</option>
            </Select>
          </Field>
        </form>
      </Modal>
      <Modal
        open={Boolean(managing)}
        title={`Manage values · ${managing?.name ?? ""}`}
        onClose={() => setManaging(null)}
        wide
        footer={
          <Button variant="secondary" onClick={() => setManaging(null)}>
            Close
          </Button>
        }
      >
        <div className="value-manager-head">
          <div>
            <StatusBadge value={managing?.type} />
            <p>Values are unique within this attribute.</p>
          </div>
          {can("attribute:create") && (
            <Button onClick={() => openValue()}>
              <Plus size={16} />
              Add value
            </Button>
          )}
        </div>
        {!managing?.values?.length ? (
          <EmptyState title="No values yet" />
        ) : (
          <TableShell>
            <thead>
              <tr>
                <th>Value</th>
                <th>Reference</th>
                <th>Order</th>
                <th>Usage</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {managing.values.map((value) => (
                <tr key={value.id}>
                  <td>
                    <div className="name-cell">
                      {managing.type === "COLOR_SWATCH" && (
                        <span
                          className="colour-dot"
                          style={{
                            background: value.referenceValue ?? "transparent",
                          }}
                        />
                      )}
                      {value.media && (
                        <img
                          className="table-avatar square"
                          src={
                            value.media.thumbnailUrl ?? value.media.publicUrl
                          }
                          alt=""
                        />
                      )}
                      <div>
                        <strong>{value.value}</strong>
                        <span>/{value.slug}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    {value.referenceValue ??
                      (value.media ? "Image media" : "—")}
                  </td>
                  <td>{value.sortOrder}</td>
                  <td>
                    {(value._count?.variantValues ?? 0) +
                      (value._count?.productMediaAttachments ?? 0)}
                  </td>
                  <td>
                    <div className="row-actions">
                      {can("attribute:update") && (
                        <Button
                          variant="ghost"
                          size="sm"
                              className="btn-edit"
                          onClick={() => openValue(value)}
                        >
                          <Edit3 size={15} />
                          Edit
                        </Button>
                      )}
                      {can("attribute:delete") && (
                        <Button
                          variant="ghost"
                          size="sm"
                              className="btn-delete"
                          onClick={() => setDeletingValue(value)}
                        >
                          <Trash2 size={15} />
                          Delete
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
      </Modal>
      <Modal
        open={valueOpen}
        title={valueEditing ? "Edit attribute value" : "Add attribute value"}
        onClose={() => setValueOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setValueOpen(false)}>
              Cancel
            </Button>
            <Button form="value-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save value"}
            </Button>
          </>
        }
      >
        <form id="value-form" className="form-stack" onSubmit={submitValue}>
          <FormErrorSummary fields={fields} />
          <div className="form-grid">
            <Field label="Display value" required error={fields.value?.[0]}>
              <Input
                value={valueForm.value}
                onChange={(event) =>
                  setValueForm({
                    ...valueForm,
                    value: event.target.value,
                    slug: valueEditing
                      ? valueForm.slug
                      : slugify(event.target.value),
                  })
                }
              />
            </Field>
            <Field label="Slug" required error={fields.slug?.[0]}>
              <Input
                value={valueForm.slug}
                onChange={(event) =>
                  setValueForm({
                    ...valueForm,
                    slug: slugify(event.target.value),
                  })
                }
              />
            </Field>
            <Field label="Sort order" error={fields.sortOrder?.[0]}>
              <Input
                type="number"
                min="0"
                value={valueForm.sortOrder}
                onChange={(event) =>
                  setValueForm({ ...valueForm, sortOrder: event.target.value })
                }
              />
            </Field>
          </div>
          {managing?.type === "COLOR_SWATCH" && (
            <Field
              label="Hex colour"
              required
              error={fields.referenceValue?.[0]}
            >
              <Input
                type="color"
                value={valueForm.referenceValue || "#000000"}
                onChange={(event) =>
                  setValueForm({
                    ...valueForm,
                    referenceValue: event.target.value,
                  })
                }
              />
            </Field>
          )}
          {managing?.type === "IMAGE_SWATCH" && (
            <>
              <Field label="Swatch image" required error={fields.mediaId?.[0]}>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setPickerOpen(true)}
                >
                  Choose image
                </Button>
              </Field>
              <SelectedMedia
                media={selectedMedia}
                onRemove={() => {
                  setSelectedMedia(null);
                  setValueForm({ ...valueForm, mediaId: "" });
                }}
              />
            </>
          )}
        </form>
      </Modal>
      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedIds={valueForm.mediaId ? [valueForm.mediaId] : []}
        onSelect={(selected) => {
          const media = selected[0] ?? null;
          setSelectedMedia(media);
          setValueForm({ ...valueForm, mediaId: media?.id ?? "" });
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete attribute?"
        message={`Delete ${deleting?.name ?? "this attribute"} and its values? Values used by variants or media attachments are protected.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void removeAttribute()}
        busy={busy}
      />
      <ConfirmDialog
        open={Boolean(deletingValue)}
        title="Delete attribute value?"
        message={`Delete ${deletingValue?.value ?? "this value"}? Values used by variants or product media cannot be deleted.`}
        onCancel={() => setDeletingValue(null)}
        onConfirm={() => void removeValue()}
        busy={busy}
      />
    </div>
  );
}
