import {
  ChevronRight,
  Edit3,
  FolderTree,
  List,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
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
  Toggle,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type { ApiMeta, Category, MediaRecord } from "../lib/types";
import { getFormErrorFields, getErrorMessage, slugify } from "../lib/utils";

type FormState = {
  name: string;
  slug: string;
  description: string;
  imageId: string;
  parentId: string;
  isActive: boolean;
  sortOrder: string;
};
const emptyForm: FormState = {
  name: "",
  slug: "",
  description: "",
  imageId: "",
  parentId: "",
  isActive: true,
  sortOrder: "0",
};

function flattenTree(
  nodes: Category[],
  prefix = "",
): Array<{ id: string; label: string }> {
  return nodes.flatMap((node) => [
    { id: node.id, label: `${prefix}${node.name}` },
    ...flattenTree(node.children ?? [], `${prefix}— `),
  ]);
}

function TreeNode({
  node,
  actions,
}: {
  node: Category;
  actions: (node: Category) => ReactNode;
}) {
  return (
    <li>
      <div className="tree-row">
        <div>
          {node.children?.length ? (
            <ChevronRight size={16} />
          ) : (
            <span className="tree-spacer" />
          )}
          <span className="tree-icon">
            <FolderTree size={17} />
          </span>
          <div>
            <strong>{node.name}</strong>
            <small>/{node.slug}</small>
          </div>
          <StatusBadge value={node.isActive} />
        </div>
        {actions(node)}
      </div>
      {Boolean(node.children?.length) && (
        <ul>
          {node.children?.map((child) => (
            <TreeNode key={child.id} node={child} actions={actions} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function CategoriesPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Category[]>([]);
  const [tree, setTree] = useState<Category[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("");
  const [view, setView] = useState<"tree" | "list">("tree");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [selectedImage, setSelectedImage] = useState<MediaRecord | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [listResult, treeResult] = await Promise.all([
        getData<Category[]>("/categories", {
          params: {
            search: search || undefined,
            isActive: active || undefined,
            page,
            limit: 20,
          },
        }),
        getData<Category[]>("/categories/tree"),
      ]);
      setItems(listResult.data);
      setMeta(listResult.meta);
      setTree(treeResult.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, search, active]);
  const openCreate = (parent?: Category) => {
    setEditing(null);
    setForm({ ...emptyForm, parentId: parent?.id ?? "" });
    setSelectedImage(null);
    setFields({});
    setFormOpen(true);
  };
  const openEdit = async (category: Category) => {
    let detail = category;
    try {
      detail = (await getData<Category>(`/categories/${category.id}`)).data;
    } catch {
      /* use list data */
    }
    setEditing(detail);
    setForm({
      name: detail.name,
      slug: detail.slug,
      description: detail.description ?? "",
      imageId: detail.imageId ?? "",
      parentId: detail.parentId ?? "",
      isActive: detail.isActive,
      sortOrder: String(detail.sortOrder),
    });
    setSelectedImage(
      detail.image
        ? ({
            ...detail.image,
            id: detail.image.id,
            originalName: detail.image.title ?? "Selected image",
            fileName: "",
            storedPath: "",
            publicUrl: detail.image.publicUrl,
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
        name: form.name,
        slug: form.slug,
        description: form.description || null,
        imageId: form.imageId || null,
        parentId: form.parentId || null,
        isActive: form.isActive,
        sortOrder: Number(form.sortOrder),
      };
      if (editing)
        await sendData("patch", `/categories/${editing.id}`, payload);
      else await sendData("post", "/categories", payload);
      showToast(editing ? "Category updated." : "Category created.");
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
      await sendData("delete", `/categories/${deleting.id}`);
      showToast("Category deleted.");
      setDeleting(null);
      await load();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  const rowActions = (category: Category) => (
    <div className="row-actions">
      {can("category:create") && (
        <Button variant="ghost" size="sm" onClick={() => openCreate(category)}>
          <Plus size={15} />
          Child
        </Button>
      )}
      {can("category:update") && (
        <Button
          variant="ghost"
          size="sm"
          className="btn-edit"
          onClick={() => void openEdit(category)}
        >
          <Edit3 size={15} />
          Edit
        </Button>
      )}
      {can("category:delete") && (
        <Button
          variant="ghost"
          size="sm"
          className="btn-delete"
          onClick={() => setDeleting(category)}
        >
          <Trash2 size={15} />
          Delete
        </Button>
      )}
    </div>
  );
  const parentOptions = flattenTree(tree).filter(
    (option) => option.id !== editing?.id,
  );
  return (
    <div>
      <PageHeader
        title="Categories"
        description="Maintain an unlimited nested category tree with safe parent selection and shared images."
        actions={
          can("category:create") ? (
            <Button onClick={() => openCreate()}>
              <Plus size={17} />
              New category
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
            placeholder="Search categories"
          />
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
          <div className="segmented">
            <button
              className={view === "tree" ? "active" : ""}
              onClick={() => setView("tree")}
            >
              <FolderTree size={16} />
              Tree
            </button>
            <button
              className={view === "list" ? "active" : ""}
              onClick={() => setView("list")}
            >
              <List size={16} />
              List
            </button>
          </div>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : view === "tree" ? (
          tree.length === 0 ? (
            <EmptyState title="No categories yet" />
          ) : (
            <ul className="category-tree">
              {tree.map((node) => (
                <TreeNode key={node.id} node={node} actions={rowActions} />
              ))}
            </ul>
          )
        ) : items.length === 0 ? (
          <EmptyState title="No categories found" />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Parent</th>
                  <th>Status</th>
                  <th>Children</th>
                  <th>Order</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((category) => (
                  <tr key={category.id}>
                    <td>
                      <div className="name-cell">
                        {category.image ? (
                          <img
                            className="table-avatar square"
                            src={
                              category.image.thumbnailUrl ??
                              category.image.publicUrl
                            }
                            alt=""
                          />
                        ) : (
                          <span className="table-icon">
                            <FolderTree size={17} />
                          </span>
                        )}
                        <div>
                          <strong>{category.name}</strong>
                          <span>/{category.slug}</span>
                        </div>
                      </div>
                    </td>
                    <td>{category.parent?.name ?? "Root"}</td>
                    <td>
                      <StatusBadge value={category.isActive} />
                    </td>
                    <td>{category._count?.children ?? 0}</td>
                    <td>{category.sortOrder}</td>
                    <td>{rowActions(category)}</td>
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
        title={editing ? "Edit category" : "Create category"}
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button form="category-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save category"}
            </Button>
          </>
        }
      >
        <form id="category-form" className="form-stack" onSubmit={submit}>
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
            <Field label="Parent category" error={fields.parentId?.[0]}>
              <Select
                value={form.parentId}
                onChange={(event) =>
                  setForm({ ...form, parentId: event.target.value })
                }
              >
                <option value="">Root category</option>
                {parentOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sort order" error={fields.sortOrder?.[0]}>
              <Input
                type="number"
                min="0"
                value={form.sortOrder}
                onChange={(event) =>
                  setForm({ ...form, sortOrder: event.target.value })
                }
              />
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
          <Field label="Category image" error={fields.imageId?.[0]}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPickerOpen(true)}
            >
              Choose from media library
            </Button>
          </Field>
          <SelectedMedia
            media={selectedImage}
            onRemove={() => {
              setSelectedImage(null);
              setForm({ ...form, imageId: "" });
            }}
          />
          <Toggle
            label="Category is active"
            checked={form.isActive}
            onChange={(isActive) => setForm({ ...form, isActive })}
          />
        </form>
      </Modal>
      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedIds={form.imageId ? [form.imageId] : []}
        onSelect={(selected) => {
          const image = selected[0] ?? null;
          setSelectedImage(image);
          setForm({ ...form, imageId: image?.id ?? "" });
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete category?"
        message={`Delete ${deleting?.name ?? "this category"}? Categories with children or products are protected by the API.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
