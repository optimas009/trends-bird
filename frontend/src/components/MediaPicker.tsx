import { Check, Image, X } from "lucide-react";
import { useEffect, useState } from "react";
import { getData } from "../lib/api";
import type { MediaRecord } from "../lib/types";
import { getErrorMessage } from "../lib/utils";
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  Modal,
  SearchInput,
} from "./ui";

export function MediaPicker({
  open,
  onClose,
  selectedIds,
  onSelect,
  multiple = false,
  imagesOnly = true,
  title = "Choose media",
}: {
  open: boolean;
  onClose: () => void;
  selectedIds: string[];
  onSelect: (media: MediaRecord[]) => void;
  multiple?: boolean;
  imagesOnly?: boolean;
  title?: string;
}) {
  const [items, setItems] = useState<MediaRecord[]>([]);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<string[]>(selectedIds);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => setChosen(selectedIds), [selectedIds, open]);
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params: Record<string, unknown> = { page: 1, limit: 100 };
        if (search) params.search = search;
        if (imagesOnly) params.type = "IMAGE";
        const result = await getData<MediaRecord[]>("/media", { params });
        setItems(result.data);
      } catch (requestError) {
        setError(getErrorMessage(requestError));
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [open, search, imagesOnly, reloadKey]);

  const toggle = (id: string) =>
    setChosen((current) =>
      multiple
        ? current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id]
        : [id],
    );
  const confirm = () => {
    onSelect(items.filter((item) => chosen.includes(item.id)));
    onClose();
  };
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={!chosen.length}>
            Use selected ({chosen.length})
          </Button>
        </>
      }
    >
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search media by name, title or alt text"
      />
      {loading ? (
        <LoadingState label="Loading media…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No media found"
          description="Upload an image in the media library first."
        />
      ) : (
        <div className="media-picker-grid">
          {items.map((item) => {
            const selected = chosen.includes(item.id);
            return (
              <button
                type="button"
                key={item.id}
                className={selected ? "selected" : ""}
                onClick={() => toggle(item.id)}
              >
                <div className="media-thumb">
                  {item.type === "IMAGE" ? (
                    <img
                      src={item.thumbnailUrl ?? item.publicUrl}
                      alt={item.altText ?? item.originalName}
                    />
                  ) : (
                    <Image />
                  )}
                </div>
                <span>{item.title || item.originalName}</span>
                {selected && (
                  <i>
                    <Check size={16} />
                  </i>
                )}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

export function SelectedMedia({
  media,
  onRemove,
  label,
}: {
  media?: MediaRecord | null;
  onRemove: () => void;
  label?: string;
}) {
  if (!media) return null;
  return (
    <div className="selected-media">
      <img
        src={media.thumbnailUrl ?? media.publicUrl}
        alt={media.altText ?? media.originalName}
      />
      <div>
        <strong>{label ?? media.title ?? media.originalName}</strong>
        <span>{media.originalName}</span>
      </div>
      <IconButton label="Remove" onClick={onRemove}>
        <X size={17} />
      </IconButton>
    </div>
  );
}
