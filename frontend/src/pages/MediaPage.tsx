import {
  Edit3,
  FileVideo,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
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
  Textarea,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { api, getData, sendData } from "../lib/api";
import type { ApiEnvelope, ApiMeta, MediaRecord } from "../lib/types";
import {
  formatBytes,
  formatDate,
  getFormErrorFields,
  getErrorMessage,
} from "../lib/utils";

export function MediaPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<MediaRecord[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [editing, setEditing] = useState<MediaRecord | null>(null);
  const [title, setTitle] = useState("");
  const [altText, setAltText] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<MediaRecord | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getData<MediaRecord[]>("/media", {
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
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("files", file));
    setUploading(true);
    setProgress(0);
    try {
      const response = await api.post<ApiEnvelope<MediaRecord[]>>(
        "/media/upload",
        formData,
        {
          onUploadProgress: (event) =>
            setProgress(
              event.total ? Math.round((event.loaded / event.total) * 100) : 0,
            ),
        },
      );
      showToast(
        `${response.data.data.length} file${response.data.data.length === 1 ? "" : "s"} uploaded.`,
      );
      await load();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  const openEdit = (record: MediaRecord) => {
    setEditing(record);
    setTitle(record.title ?? "");
    setAltText(record.altText ?? "");
    setFields({});
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setBusy(true);
    setFields({});
    try {
      await sendData("patch", `/media/${editing.id}`, {
        title: title || null,
        altText: altText || null,
      });
      showToast("Media metadata updated.");
      setEditing(null);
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
      await sendData("delete", `/media/${deleting.id}`);
      showToast("Media deleted.");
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
        title="Media library"
        description="Upload once and reuse the same asset across products, categories, brands and swatches."
        actions={
          can("media:upload") ? (
            <>
              <input
                ref={inputRef}
                type="file"
                multiple
                hidden
                onChange={(event) => void upload(event.target.files)}
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
              />
              <Button
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                <UploadCloud size={17} />
                {uploading ? `Uploading ${progress}%` : "Upload files"}
              </Button>
            </>
          ) : undefined
        }
      />
      {uploading && (
        <div className="progress-bar">
          <span style={{ width: `${progress}%` }} />
        </div>
      )}
      <Card className="media-library-shell">
        <div className="toolbar media-toolbar">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search file name, title or alt text"
          />
          <Select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            <option value="IMAGE">Images</option>
            <option value="VIDEO">Videos</option>
          </Select>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No media found"
            description="Upload images or videos to start building the shared library."
          />
        ) : (
          <>
            <div className="media-library-grid">
              {items.map((item) => (
                <article className="media-card" key={item.id}>
                  <div className="media-preview">
                    {item.type === "IMAGE" ? (
                      <img
                        src={item.thumbnailUrl ?? item.publicUrl}
                        alt={item.altText ?? item.originalName}
                      />
                    ) : (
                      <video src={item.publicUrl} muted />
                    )}
                    <span className="media-type-badge">
                      {item.type === "VIDEO" && <FileVideo size={14} />}
                      {item.type.toLowerCase()}
                    </span>
                  </div>
                  <div className="media-card-copy">
                    <strong title={item.title || item.originalName}>
                      {item.title || item.originalName}
                    </strong>
                    <span>
                      {formatBytes(item.size)} · {item.type.toLowerCase()}
                    </span>
                    <small>
                      {item.width && item.height
                        ? `${item.width} × ${item.height}`
                        : formatDate(item.createdAt)}
                    </small>
                  </div>
                  <div className="media-card-actions">
                    {can("media:write") && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="btn-edit"
                        onClick={() => openEdit(item)}
                      >
                        <Edit3 size={15} />
                        Edit
                      </Button>
                    )}
                    {can("media:delete") && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="btn-delete"
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 size={15} />
                        Delete
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <Pagination meta={meta} onPage={setPage} />
          </>
        )}
      </Card>
      <Modal
        open={Boolean(editing)}
        title="Edit media metadata"
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button form="media-form" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </>
        }
      >
        <form id="media-form" className="form-stack" onSubmit={save}>
          <FormErrorSummary fields={fields} />
          {editing && (
            <div className="selected-media">
              <div className="media-mini">
                {editing.type === "IMAGE" ? (
                  <img src={editing.thumbnailUrl ?? editing.publicUrl} alt="" />
                ) : (
                  <FileVideo />
                )}
              </div>
              <div>
                <strong>{editing.originalName}</strong>
                <span>
                  {editing.mimeType} · {formatBytes(editing.size)}
                </span>
              </div>
            </div>
          )}
          <Field label="Title" error={fields.title?.[0]}>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>
          <Field
            label="Alternative text"
            error={fields.altText?.[0]}
            hint="Describe the image for accessibility and search."
          >
            <Textarea
              rows={3}
              value={altText}
              onChange={(event) => setAltText(event.target.value)}
            />
          </Field>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete media asset?"
        message={`Delete ${deleting?.title || deleting?.originalName || "this asset"} from both storage and the database? Attached assets are protected.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
