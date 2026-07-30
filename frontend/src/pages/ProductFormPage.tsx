import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  PackagePlus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MediaPicker } from "../components/MediaPicker";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  FormErrorSummary,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Tabs,
  Textarea,
  Toggle,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { getData, sendData } from "../lib/api";
import type {
  AttributeRecord,
  Brand,
  Category,
  MediaRecord,
  Product,
  ProductMediaAttachment,
  ProductVariant,
} from "../lib/types";
import {
  cartesian,
  getErrorFields,
  getErrorMessage,
  slugify,
} from "../lib/utils";

type FormState = {
  name: string;
  slug: string;
  sku: string;
  type: "SIMPLE" | "VARIABLE";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  shortDescription: string;
  longDescription: string;
  price: string;
  salePrice: string;
  stock: string;
  lowStockThreshold: string;
  weight: string;
  brandId: string;
  categoryIds: string[];
  media: ProductMediaAttachment[];
  variants: ProductVariant[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: string;
};
const emptyForm: FormState = {
  name: "",
  slug: "",
  sku: "",
  type: "SIMPLE",
  status: "DRAFT",
  shortDescription: "",
  longDescription: "",
  price: "",
  salePrice: "",
  stock: "",
  lowStockThreshold: "5",
  weight: "",
  brandId: "",
  categoryIds: [],
  media: [],
  variants: [],
  isActive: true,
  isFeatured: false,
  sortOrder: "0",
};

const toNumberOrNull = (value: string | number | null | undefined) =>
  value === "" || value === null || value === undefined ? null : Number(value);


function addValidationError(
  target: Record<string, string[]>,
  path: string,
  message: string,
) {
  target[path] = [...(target[path] ?? []), message];
}

function isBlank(value: string | number | null | undefined) {
  return value === "" || value === null || value === undefined;
}

function validateProductForm(form: FormState): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const numberValue = (value: string | number | null | undefined) => Number(value);

  if (form.name.trim().length < 2)
    addValidationError(errors, "name", "Enter a product name with at least 2 characters.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug))
    addValidationError(errors, "slug", "Use lowercase letters, numbers and single hyphens only.");
  if (!Number.isInteger(numberValue(form.sortOrder)) || numberValue(form.sortOrder) < 0)
    addValidationError(errors, "sortOrder", "Sort order must be a non-negative whole number.");
  if (!isBlank(form.weight) && (!Number.isFinite(numberValue(form.weight)) || numberValue(form.weight) < 0))
    addValidationError(errors, "weight", "Weight cannot be negative.");

  if (form.type === "SIMPLE") {
    if (!form.sku.trim()) addValidationError(errors, "sku", "A simple product requires an SKU.");
    if (isBlank(form.price) || !Number.isFinite(numberValue(form.price)))
      addValidationError(errors, "price", "Enter a valid product price.");
    else if (numberValue(form.price) < 0)
      addValidationError(errors, "price", "Price cannot be negative.");
    if (isBlank(form.stock) || !Number.isInteger(numberValue(form.stock)))
      addValidationError(errors, "stock", "Stock must be a whole number.");
    else if (numberValue(form.stock) < 0)
      addValidationError(errors, "stock", "Stock cannot be negative.");
    if (!isBlank(form.salePrice)) {
      if (!Number.isFinite(numberValue(form.salePrice)) || numberValue(form.salePrice) < 0)
        addValidationError(errors, "salePrice", "Sale price must be a non-negative number.");
      else if (!isBlank(form.price) && numberValue(form.salePrice) > numberValue(form.price))
        addValidationError(errors, "salePrice", "Sale price cannot exceed the regular price.");
    }
  } else {
    if (!form.variants.length)
      addValidationError(errors, "variants", "A variable product requires at least one variant.");

    const skus = new Map<string, number>();
    const combinations = new Map<string, number>();
    form.variants.forEach((variant, index) => {
      const prefix = `variants.${index}`;
      const normalizedSku = variant.sku.trim().toUpperCase();
      if (!normalizedSku) addValidationError(errors, `${prefix}.sku`, "Variant SKU is required.");
      else if (skus.has(normalizedSku))
        addValidationError(errors, `${prefix}.sku`, `This SKU duplicates variant ${skus.get(normalizedSku)! + 1}.`);
      else skus.set(normalizedSku, index);

      if (!variant.attributeValueIds.length)
        addValidationError(errors, `${prefix}.attributeValueIds`, "Choose at least one attribute value.");
      const combinationKey = [...variant.attributeValueIds].sort().join(":");
      if (combinations.has(combinationKey))
        addValidationError(errors, `${prefix}.attributeValueIds`, `This combination duplicates variant ${combinations.get(combinationKey)! + 1}.`);
      else combinations.set(combinationKey, index);

      if (isBlank(variant.price) || !Number.isFinite(numberValue(variant.price)))
        addValidationError(errors, `${prefix}.price`, "Enter a valid variant price.");
      else if (numberValue(variant.price) < 0)
        addValidationError(errors, `${prefix}.price`, "Variant price cannot be negative.");
      if (!isBlank(variant.salePrice)) {
        if (!Number.isFinite(numberValue(variant.salePrice)) || numberValue(variant.salePrice) < 0)
          addValidationError(errors, `${prefix}.salePrice`, "Sale price must be a non-negative number.");
        else if (!isBlank(variant.price) && numberValue(variant.salePrice) > numberValue(variant.price))
          addValidationError(errors, `${prefix}.salePrice`, "Sale price cannot exceed the regular price.");
      }
      if (isBlank(variant.stock) || !Number.isInteger(numberValue(variant.stock)))
        addValidationError(errors, `${prefix}.stock`, "Variant stock must be a whole number.");
      else if (numberValue(variant.stock) < 0)
        addValidationError(errors, `${prefix}.stock`, "Variant stock cannot be negative.");
      if (!Number.isInteger(numberValue(variant.lowStockThreshold ?? 5)) || numberValue(variant.lowStockThreshold ?? 5) < 0)
        addValidationError(errors, `${prefix}.lowStockThreshold`, "Threshold must be a non-negative whole number.");
      if (!isBlank(variant.weight) && (!Number.isFinite(numberValue(variant.weight)) || numberValue(variant.weight) < 0))
        addValidationError(errors, `${prefix}.weight`, "Weight cannot be negative.");

      const thumbs = (variant.media ?? []).filter((item) => item.isThumbnail);
      if (thumbs.length > 1)
        addValidationError(errors, `${prefix}.media`, "A variant can have at most one thumbnail.");
      const mediaIds = new Set<string>();
      (variant.media ?? []).forEach((item, mediaIndex) => {
        if (mediaIds.has(item.mediaId))
          addValidationError(errors, `${prefix}.media.${mediaIndex}.mediaId`, "This image is attached more than once.");
        mediaIds.add(item.mediaId);
      });
    });
  }

  const productLevel = form.media.filter((item) => !item.attributeValueId);
  const productThumbnails = productLevel.filter((item) => item.isThumbnail);
  if (form.media.length && productThumbnails.length !== 1)
    addValidationError(errors, "media", "Choose exactly one product-level thumbnail.");
  const productMediaIds = new Set<string>();
  form.media.forEach((item, index) => {
    const key = `${item.mediaId}:${item.attributeValueId ?? "product"}`;
    if (productMediaIds.has(key))
      addValidationError(errors, `media.${index}.mediaId`, "This media attachment is duplicated.");
    productMediaIds.add(key);
    if (item.attributeValueId && item.isThumbnail)
      addValidationError(errors, `media.${index}.isThumbnail`, "Attribute-value media cannot be the product thumbnail.");
  });

  return errors;
}

function inferProductErrorFields(message: string): Record<string, string[]> {
  const lower = message.toLowerCase();
  if (lower.includes("thumbnail") || lower.includes("product media"))
    return { media: [message] };
  if (lower.includes("brand")) return { brandId: [message] };
  if (lower.includes("categor")) return { categoryIds: [message] };
  if (lower.includes("sale price")) return { salePrice: [message] };
  if (lower.includes("variant") || lower.includes("attribute value"))
    return { variants: [message] };
  if (lower.includes("stock")) return { stock: [message] };
  if (lower.includes("sku")) return { sku: [message] };
  if (lower.includes("price")) return { price: [message] };
  if (lower.includes("slug")) return { slug: [message] };
  return { request: [message] };
}

export function ProductFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [attributes, setAttributes] = useState<AttributeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  const [tab, setTab] = useState("details");
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [variantPickerIndex, setVariantPickerIndex] = useState<number | null>(
    null,
  );
  const [selectedAttributeValues, setSelectedAttributeValues] = useState<
    Record<string, string[]>
  >({});

  const fieldError = (...paths: string[]) =>
    paths.flatMap((path) => fields[path] ?? [])[0];
  const errorCount = (...prefixes: string[]) =>
    Object.keys(fields).filter((path) =>
      prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}.`)),
    ).length;
  const selectErrorTab = (errorFields: Record<string, string[]>) => {
    const first = Object.keys(errorFields)[0] ?? "";
    if (first.startsWith("variants")) setTab("variants");
    else if (first.startsWith("media")) setTab("media");
    else if (first.startsWith("brand") || first.startsWith("category"))
      setTab("taxonomy");
    else setTab("details");
    window.requestAnimationFrame(() =>
      document.querySelector('[data-invalid="true"]')?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      }),
    );
  };

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [brandResult, categoryResult, attributeList] = await Promise.all([
        getData<Brand[]>("/brands", { params: { page: 1, limit: 100 } }),
        getData<Category[]>("/categories", { params: { page: 1, limit: 100 } }),
        getData<AttributeRecord[]>("/attributes", {
          params: { page: 1, limit: 100 },
        }),
      ]);
      const attributeDetails = await Promise.all(
        attributeList.data.map(
          async (attribute) =>
            (await getData<AttributeRecord>(`/attributes/${attribute.id}`))
              .data,
        ),
      );
      setBrands(brandResult.data);
      setCategories(categoryResult.data);
      setAttributes(attributeDetails);
      if (id) {
        const product = (await getData<Product>(`/products/${id}`)).data;
        const categoryIds = (product.categories ?? []).map((entry) =>
          "category" in entry
            ? entry.category.id
            : (entry as unknown as Category).id,
        );
        const productMedia = (product.media ?? []).map((item) => ({
          id: item.id,
          mediaId: item.mediaId,
          media: item.media,
          attributeValueId: item.attributeValueId ?? null,
          isThumbnail: Boolean(item.isThumbnail),
          isGallery: item.isGallery !== false,
          sortOrder: item.sortOrder ?? 0,
        }));
        const variants = (product.variants ?? []).map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          attributeValueIds:
            variant.attributeValues?.map(
              (relation) => relation.attributeValue.id,
            ) ??
            variant.attributeValueIds ??
            [],
          price: Number(variant.price),
          salePrice:
            variant.salePrice === null || variant.salePrice === undefined
              ? null
              : Number(variant.salePrice),
          stock: Number(variant.stock),
          lowStockThreshold: Number(variant.lowStockThreshold ?? 5),
          weight:
            variant.weight === null || variant.weight === undefined
              ? null
              : Number(variant.weight),
          isActive: variant.isActive !== false,
          media: (variant.media ?? []).map((item) => ({
            id: item.id,
            mediaId: item.mediaId,
            media: item.media,
            isThumbnail: Boolean(item.isThumbnail),
            isGallery: item.isGallery !== false,
            sortOrder: item.sortOrder ?? 0,
          })),
        }));
        setForm({
          name: product.name,
          slug: product.slug,
          sku: product.sku ?? "",
          type: product.type,
          status: product.status,
          shortDescription: product.shortDescription ?? "",
          longDescription: product.longDescription ?? "",
          price:
            product.price === null || product.price === undefined
              ? ""
              : String(product.price),
          salePrice:
            product.salePrice === null || product.salePrice === undefined
              ? ""
              : String(product.salePrice),
          stock:
            product.stock === null || product.stock === undefined
              ? ""
              : String(product.stock),
          lowStockThreshold: String(product.lowStockThreshold ?? 5),
          weight:
            product.weight === null || product.weight === undefined
              ? ""
              : String(product.weight),
          brandId: product.brandId ?? product.brand?.id ?? "",
          categoryIds,
          media: productMedia,
          variants,
          isActive: product.isActive,
          isFeatured: product.isFeatured,
          sortOrder: String(product.sortOrder ?? 0),
        });
        const selection: Record<string, string[]> = {};
        for (const variant of variants)
          for (const valueId of variant.attributeValueIds) {
            const attribute = attributeDetails.find((item) =>
              item.values?.some((value) => value.id === valueId),
            );
            if (attribute)
              selection[attribute.id] = [
                ...new Set([...(selection[attribute.id] ?? []), valueId]),
              ];
          }
        setSelectedAttributeValues(selection);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, [id]);

  const allValues = useMemo(
    () =>
      attributes.flatMap((attribute) =>
        (attribute.values ?? []).map((value) => ({ ...value, attribute })),
      ),
    [attributes],
  );
  const valueById = useMemo(
    () => new Map(allValues.map((value) => [value.id, value])),
    [allValues],
  );
  const usedVariantValueIds = useMemo(
    () =>
      new Set(form.variants.flatMap((variant) => variant.attributeValueIds)),
    [form.variants],
  );
  const setType = (type: FormState["type"]) =>
    setForm((current) => ({
      ...current,
      type,
      price: type === "VARIABLE" ? "" : current.price,
      salePrice: type === "VARIABLE" ? "" : current.salePrice,
      stock: type === "VARIABLE" ? "" : current.stock,
      variants: type === "SIMPLE" ? [] : current.variants,
    }));
  const toggleCategory = (categoryId: string) =>
    setForm((current) => ({
      ...current,
      categoryIds: current.categoryIds.includes(categoryId)
        ? current.categoryIds.filter((item) => item !== categoryId)
        : [...current.categoryIds, categoryId],
    }));
  const addProductMedia = (selected: MediaRecord[]) =>
    setForm((current) => {
      const existing = new Set(
        current.media
          .filter((item) => !item.attributeValueId)
          .map((item) => item.mediaId),
      );
      const additions = selected
        .filter((item) => !existing.has(item.id))
        .map((item, index) => ({
          mediaId: item.id,
          media: item,
          attributeValueId: null,
          isThumbnail:
            current.media.filter((entry) => !entry.attributeValueId).length ===
              0 && index === 0,
          isGallery: true,
          sortOrder: current.media.length + index,
        }));
      return { ...current, media: [...current.media, ...additions] };
    });
  const setProductThumbnail = (index: number) =>
    setForm((current) => ({
      ...current,
      media: current.media.map((item, itemIndex) => ({
        ...item,
        isThumbnail: !item.attributeValueId && itemIndex === index,
      })),
    }));
  const moveMedia = (index: number, direction: -1 | 1) =>
    setForm((current) => {
      const media = [...current.media];
      const target = index + direction;
      if (target < 0 || target >= media.length) return current;
      [media[index], media[target]] = [media[target], media[index]];
      return {
        ...current,
        media: media.map((item, sortOrder) => ({ ...item, sortOrder })),
      };
    });
  const setAttributeSelection = (attributeId: string, valueId: string) =>
    setSelectedAttributeValues((current) => ({
      ...current,
      [attributeId]: (current[attributeId] ?? []).includes(valueId)
        ? current[attributeId].filter((item) => item !== valueId)
        : [...(current[attributeId] ?? []), valueId],
    }));
  const generateVariants = () => {
    const sets = attributes
      .map((attribute) => selectedAttributeValues[attribute.id] ?? [])
      .filter((values) => values.length > 0);
    if (!sets.length) {
      showToast("Choose at least one attribute and value first.", "error");
      return;
    }
    const combinations = cartesian(sets);
    const existingByCombination = new Map(
      form.variants.map((variant) => [
        [...variant.attributeValueIds].sort().join(":"),
        variant,
      ]),
    );
    const baseSku = (form.sku || form.slug || "PRODUCT")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-");
    const variants = combinations.map((combination, index) => {
      const key = [...combination].sort().join(":");
      const existing = existingByCombination.get(key);
      if (existing) return existing;
      const suffix = combination
        .map((valueId) => valueById.get(valueId)?.slug ?? String(index + 1))
        .join("-")
        .toUpperCase();
      return {
        sku: `${baseSku}-${suffix}`.slice(0, 100),
        attributeValueIds: combination,
        price: "",
        salePrice: null,
        stock: 0,
        lowStockThreshold: 5,
        weight: null,
        isActive: true,
        media: [],
      } as ProductVariant;
    });
    setForm((current) => ({ ...current, variants }));
    setTab("variants");
    showToast(`${variants.length} variant combinations generated.`);
  };
  const updateVariant = (index: number, patch: Partial<ProductVariant>) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, itemIndex) =>
        itemIndex === index ? { ...variant, ...patch } : variant,
      ),
    }));
  const addVariantMedia = (index: number, selected: MediaRecord[]) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, itemIndex) => {
        if (itemIndex !== index) return variant;
        const existing = new Set(
          (variant.media ?? []).map((item) => item.mediaId),
        );
        const additions = selected
          .filter((item) => !existing.has(item.id))
          .map((item, mediaIndex) => ({
            mediaId: item.id,
            media: item,
            isThumbnail: (variant.media?.length ?? 0) === 0 && mediaIndex === 0,
            isGallery: true,
            sortOrder: (variant.media?.length ?? 0) + mediaIndex,
          }));
        return { ...variant, media: [...(variant.media ?? []), ...additions] };
      }),
    }));

  const updateVariantMedia = (
    variantIndex: number,
    mediaIndex: number,
    patch: Partial<ProductMediaAttachment>,
  ) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, index) =>
        index !== variantIndex
          ? variant
          : {
              ...variant,
              media: (variant.media ?? []).map((item, index) =>
                index === mediaIndex ? { ...item, ...patch } : item,
              ),
            },
      ),
    }));

  const setVariantThumbnail = (variantIndex: number, mediaIndex: number) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, index) =>
        index !== variantIndex
          ? variant
          : {
              ...variant,
              media: (variant.media ?? []).map((item, index) => ({
                ...item,
                isThumbnail: index === mediaIndex,
              })),
            },
      ),
    }));

  const moveVariantMedia = (
    variantIndex: number,
    mediaIndex: number,
    direction: -1 | 1,
  ) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, index) => {
        if (index !== variantIndex) return variant;
        const media = [...(variant.media ?? [])];
        const target = mediaIndex + direction;
        if (target < 0 || target >= media.length) return variant;
        [media[mediaIndex], media[target]] = [media[target], media[mediaIndex]];
        return {
          ...variant,
          media: media.map((item, sortOrder) => ({ ...item, sortOrder })),
        };
      }),
    }));

  const removeVariantMedia = (variantIndex: number, mediaIndex: number) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant, index) => {
        if (index !== variantIndex) return variant;
        const removedWasThumbnail = Boolean(variant.media?.[mediaIndex]?.isThumbnail);
        const media = (variant.media ?? [])
          .filter((_, index) => index !== mediaIndex)
          .map((item, sortOrder) => ({ ...item, sortOrder }));
        if (removedWasThumbnail && media.length) media[0].isThumbnail = true;
        return { ...variant, media };
      }),
    }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFields({});
    const clientErrors = validateProductForm(form);
    if (form.type === "VARIABLE") {
      let expectedAttributeKey: string | null = null;
      form.variants.forEach((variant, index) => {
        const attributeIds = variant.attributeValueIds
          .map((valueId) => valueById.get(valueId)?.attribute.id)
          .filter((attributeId): attributeId is string => Boolean(attributeId));
        const uniqueAttributeIds = new Set(attributeIds);
        if (uniqueAttributeIds.size !== attributeIds.length)
          addValidationError(
            clientErrors,
            `variants.${index}.attributeValueIds`,
            "A variant cannot use more than one value from the same attribute.",
          );
        const attributeKey = [...uniqueAttributeIds].sort().join(":");
        if (expectedAttributeKey === null) expectedAttributeKey = attributeKey;
        else if (attributeKey !== expectedAttributeKey)
          addValidationError(
            clientErrors,
            `variants.${index}.attributeValueIds`,
            "Every variant must use the same participating attributes.",
          );
      });
    }
    const usedValues = new Set(
      form.variants.flatMap((variant) => variant.attributeValueIds),
    );
    form.media.forEach((item, index) => {
      if (item.attributeValueId && !usedValues.has(item.attributeValueId))
        addValidationError(
          clientErrors,
          `media.${index}.attributeValueId`,
          "This media targets an attribute value that is no longer used by a variant.",
        );
    });
    if (Object.keys(clientErrors).length) {
      setFields(clientErrors);
      selectErrorTab(clientErrors);
      showToast("Please fix the highlighted product fields.", "error");
      setBusy(false);
      return;
    }
    try {
      const payload = {
        name: form.name,
        slug: form.slug,
        sku: form.sku || null,
        type: form.type,
        status: form.status,
        shortDescription: form.shortDescription || null,
        longDescription: form.longDescription || null,
        price: form.type === "SIMPLE" ? toNumberOrNull(form.price) : null,
        salePrice:
          form.type === "SIMPLE" ? toNumberOrNull(form.salePrice) : null,
        stock: form.type === "SIMPLE" ? toNumberOrNull(form.stock) : null,
        lowStockThreshold: Number(form.lowStockThreshold || 5),
        weight: toNumberOrNull(form.weight),
        brandId: form.brandId || null,
        categoryIds: form.categoryIds,
        media: form.media.map((item, index) => ({
          mediaId: item.mediaId,
          attributeValueId: item.attributeValueId || undefined,
          isThumbnail: Boolean(item.isThumbnail),
          isGallery: item.isGallery !== false,
          sortOrder: index,
        })),
        variants:
          form.type === "VARIABLE"
            ? form.variants.map((variant) => ({
                id: variant.id,
                sku: variant.sku,
                attributeValueIds: variant.attributeValueIds,
                price: Number(variant.price),
                salePrice: toNumberOrNull(variant.salePrice),
                stock: Number(variant.stock),
                lowStockThreshold: Number(variant.lowStockThreshold ?? 5),
                weight: toNumberOrNull(variant.weight),
                isActive: variant.isActive !== false,
                media: (variant.media ?? []).map((item, index) => ({
                  mediaId: item.mediaId,
                  isThumbnail: Boolean(item.isThumbnail),
                  isGallery: item.isGallery !== false,
                  sortOrder: index,
                })),
              }))
            : [],
        isActive: form.isActive,
        isFeatured: form.isFeatured,
        sortOrder: Number(form.sortOrder || 0),
      };
      if (editing && id) await sendData("patch", `/products/${id}`, payload);
      else await sendData("post", "/products", payload);
      showToast(editing ? "Product updated." : "Product created.");
      navigate("/products");
    } catch (requestError) {
      const apiFields = getErrorFields(requestError);
      const message = getErrorMessage(requestError);
      const errorFields = Object.keys(apiFields).length
        ? apiFields
        : inferProductErrorFields(message);
      setFields(errorFields);
      selectErrorTab(errorFields);
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading product editor…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <form onSubmit={submit}>
      <PageHeader
        title={editing ? "Edit product" : "Create product"}
        description="Complete product details, relationships, shared media and variant inventory in one atomic save."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate("/products")}
            >
              <ArrowLeft size={17} />
              Back
            </Button>
            <Button type="submit" disabled={busy}>
              <Check size={17} />
              {busy ? "Saving…" : "Save product"}
            </Button>
          </>
        }
      />
      <FormErrorSummary fields={fields} />
      <Card className="product-editor">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { id: "details", label: "Details", errorCount: errorCount("name", "slug", "sku", "type", "status", "price", "salePrice", "stock", "lowStockThreshold", "weight", "sortOrder", "request") },
            {
              id: "taxonomy",
              label: "Brand & categories",
              count: form.categoryIds.length,
              errorCount: errorCount("brandId", "categoryIds"),
            },
            { id: "media", label: "Media", count: form.media.length, errorCount: errorCount("media") },
            { id: "variants", label: "Variants", count: form.variants.length, errorCount: errorCount("variants") },
          ]}
        />
        {tab === "details" && (
          <div className="editor-section">
            <div className="form-grid">
              <Field label="Product name" required error={fieldError("name")}>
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
              <Field label="Slug" required error={fieldError("slug")}>
                <Input
                  value={form.slug}
                  onChange={(event) =>
                    setForm({ ...form, slug: slugify(event.target.value) })
                  }
                />
              </Field>
              <Field label="Product type" required error={fieldError("type")}>
                <Select
                  value={form.type}
                  onChange={(event) =>
                    setType(event.target.value as FormState["type"])
                  }
                >
                  <option value="SIMPLE">Simple product</option>
                  <option value="VARIABLE">Variable product</option>
                </Select>
              </Field>
              <Field label="Status" error={fieldError("status")}>
                <Select
                  value={form.status}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      status: event.target.value as FormState["status"],
                    })
                  }
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="ARCHIVED">Archived</option>
                </Select>
              </Field>
              <Field
                label={form.type === "SIMPLE" ? "SKU" : "SKU prefix (optional)"}
                required={form.type === "SIMPLE"}
                error={fieldError("sku")}
              >
                <Input
                  value={form.sku}
                  onChange={(event) =>
                    setForm({ ...form, sku: event.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label="Weight" error={fieldError("weight")}>
                <Input
                  type="number"
                  min="0"
                  step="0.001"
                  value={form.weight}
                  onChange={(event) =>
                    setForm({ ...form, weight: event.target.value })
                  }
                />
              </Field>
            </div>
            <Field
              label="Short description"
              error={fieldError("shortDescription")}
            >
              <Textarea
                rows={3}
                value={form.shortDescription}
                onChange={(event) =>
                  setForm({ ...form, shortDescription: event.target.value })
                }
              />
            </Field>
            <Field
              label="Long description"
              error={fieldError("longDescription")}
              hint="The backend sanitises submitted HTML."
            >
              <Textarea
                rows={8}
                value={form.longDescription}
                onChange={(event) =>
                  setForm({ ...form, longDescription: event.target.value })
                }
              />
            </Field>
            {form.type === "SIMPLE" && (
              <div className="sub-card">
                <h3>Pricing and inventory</h3>
                <div className="form-grid">
                  <Field label="Price" required error={fieldError("price")}>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price}
                      onChange={(event) =>
                        setForm({ ...form, price: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Sale price" error={fieldError("salePrice")}>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.salePrice}
                      onChange={(event) =>
                        setForm({ ...form, salePrice: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Stock" required error={fieldError("stock")}>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={form.stock}
                      onChange={(event) =>
                        setForm({ ...form, stock: event.target.value })
                      }
                    />
                  </Field>
                  <Field
                    label="Low-stock threshold"
                    error={fieldError("lowStockThreshold")}
                  >
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={form.lowStockThreshold}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          lowStockThreshold: event.target.value,
                        })
                      }
                    />
                  </Field>
                </div>
              </div>
            )}
            <div className="toggle-grid">
              <Toggle
                label="Product is active"
                checked={form.isActive}
                onChange={(isActive) => setForm({ ...form, isActive })}
              />
              <Toggle
                label="Feature this product"
                checked={form.isFeatured}
                onChange={(isFeatured) => setForm({ ...form, isFeatured })}
              />
              <Field label="Sort order" error={fieldError("sortOrder")}>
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
          </div>
        )}
        {tab === "taxonomy" && (
          <div className="editor-section">
            <div className="form-grid">
              <Field label="Brand" error={fieldError("brandId")}>
                <Select
                  value={form.brandId}
                  onChange={(event) =>
                    setForm({ ...form, brandId: event.target.value })
                  }
                >
                  <option value="">No brand</option>
                  {brands.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div>
              <h3>Categories</h3>
              <p className="section-help">
                A product may belong to many categories.
              </p>
              {fieldError("categoryIds") && (
                <p className="section-error">{fieldError("categoryIds")}</p>
              )}
              <div className="selection-grid">
                {categories.map((category) => (
                  <label
                    className={
                      form.categoryIds.includes(category.id) ? "selected" : ""
                    }
                    key={category.id}
                  >
                    <input
                      type="checkbox"
                      checked={form.categoryIds.includes(category.id)}
                      onChange={() => toggleCategory(category.id)}
                    />
                    <span>{category.name}</span>
                    <small>/{category.slug}</small>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
        {tab === "media" && (
          <div className="editor-section">
            <div className="section-heading">
              <div>
                <h3>Product media</h3>
                <p>
                  Choose shared assets, set exactly one product-level thumbnail,
                  reorder the gallery, or attach images to a variant attribute
                  value.
                </p>
              </div>
              <Button type="button" onClick={() => setProductPickerOpen(true)}>
                <ImagePlus size={17} />
                Add media
              </Button>
            </div>
            {fieldError("media") && (
              <p className="section-error">{fieldError("media")}</p>
            )}
            {form.media.length === 0 ? (
              <EmptyState
                title="No product media"
                description="Media is optional. Once added, exactly one product-level image must be the thumbnail."
              />
            ) : (
              <div className="attachment-list">
                {form.media.map((item, index) => (
                  <div
                    className={
                      fieldError(`media.${index}.mediaId`, `media.${index}.isThumbnail`, `media.${index}.attributeValueId`)
                        ? "attachment-row attachment-row-error"
                        : "attachment-row"
                    }
                    key={`${item.mediaId}-${index}`}
                  >
                    <img
                      src={item.media?.thumbnailUrl ?? item.media?.publicUrl}
                      alt=""
                    />
                    <div className="attachment-main">
                      <strong>
                        {item.media?.title ??
                          item.media?.originalName ??
                          item.mediaId}
                      </strong>
                      <div className="attachment-controls">
                        <label>
                          <input
                            type="radio"
                            name="product-thumbnail"
                            checked={Boolean(item.isThumbnail)}
                            disabled={Boolean(item.attributeValueId)}
                            onChange={() => setProductThumbnail(index)}
                          />
                          Thumbnail
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={item.isGallery !== false}
                            onChange={(event) =>
                              setForm((current) => ({
                                ...current,
                                media: current.media.map((entry, itemIndex) =>
                                  itemIndex === index
                                    ? {
                                        ...entry,
                                        isGallery: event.target.checked,
                                      }
                                    : entry,
                                ),
                              }))
                            }
                          />
                          Gallery
                        </label>
                        <Select
                          value={item.attributeValueId ?? ""}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              media: current.media.map((entry, itemIndex) =>
                                itemIndex === index
                                  ? {
                                      ...entry,
                                      attributeValueId:
                                        event.target.value || null,
                                      isThumbnail: event.target.value
                                        ? false
                                        : entry.isThumbnail,
                                    }
                                  : entry,
                              ),
                            }))
                          }
                        >
                          <option value="">Product-level media</option>
                          {allValues
                            .filter((value) =>
                              usedVariantValueIds.has(value.id),
                            )
                            .map((value) => (
                              <option key={value.id} value={value.id}>
                                {value.attribute.name}: {value.value}
                              </option>
                            ))}
                        </Select>
                      </div>
                      {fieldError(`media.${index}.mediaId`, `media.${index}.isThumbnail`, `media.${index}.attributeValueId`) && (
                        <p className="variant-error">
                          {fieldError(`media.${index}.mediaId`, `media.${index}.isThumbnail`, `media.${index}.attributeValueId`)}
                        </p>
                      )}
                    </div>
                    <div className="vertical-actions">
                      <button
                        type="button"
                        onClick={() => moveMedia(index, -1)}
                        disabled={index === 0}
                      >
                        <ChevronUp size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMedia(index, 1)}
                        disabled={index === form.media.length - 1}
                      >
                        <ChevronDown size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            media: current.media.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          }))
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === "variants" && (
          <div className="editor-section">
            {form.type === "SIMPLE" ? (
              <div className="state">
                <PackagePlus size={35} />
                <h3>Simple products do not have variants</h3>
                <p>
                  Switch the product type to Variable on the Details tab to
                  configure attribute combinations.
                </p>
              </div>
            ) : (
              <>
                <div className="variant-builder">
                  <div className="section-heading">
                    <div>
                      <h3>Variant generator</h3>
                      <p>
                        Select the participating values for each attribute, then
                        generate all combinations.
                      </p>
                    </div>
                    <Button type="button" onClick={generateVariants}>
                      <Sparkles size={17} />
                      Generate combinations
                    </Button>
                  </div>
                  <div className="attribute-builder">
                    {attributes.map((attribute) => (
                      <div className="attribute-choice" key={attribute.id}>
                        <strong>{attribute.name}</strong>
                        <span>{attribute.type.replaceAll("_", " ")}</span>
                        <div>
                          {attribute.values?.map((value) => (
                            <label
                              key={value.id}
                              className={
                                (
                                  selectedAttributeValues[attribute.id] ?? []
                                ).includes(value.id)
                                  ? "selected"
                                  : ""
                              }
                            >
                              <input
                                type="checkbox"
                                checked={(
                                  selectedAttributeValues[attribute.id] ?? []
                                ).includes(value.id)}
                                onChange={() =>
                                  setAttributeSelection(attribute.id, value.id)
                                }
                              />
                              {attribute.type === "COLOR_SWATCH" && (
                                <i
                                  style={{
                                    background:
                                      value.referenceValue ?? "transparent",
                                  }}
                                />
                              )}
                              {value.value}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                {fieldError("variants") && (
                  <p className="section-error">{fieldError("variants")}</p>
                )}
                {form.variants.length === 0 ? (
                  <EmptyState
                    title="No variants generated"
                    description="Choose attribute values above and generate combinations."
                  />
                ) : (
                  <div className="variant-list">
                    {form.variants.map((variant, index) => (
                      <article
                        className="variant-card"
                        key={variant.id ?? variant.attributeValueIds.join(":")}
                      >
                        <header>
                          <div>
                            <strong>
                              {variant.attributeValueIds
                                .map((valueId) => {
                                  const value = valueById.get(valueId);
                                  return value
                                    ? `${value.attribute.name}: ${value.value}`
                                    : valueId;
                                })
                                .join(" · ")}
                            </strong>
                            <span>
                              {variant.id ? "Existing variant" : "New variant"}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setForm((current) => ({
                                ...current,
                                variants: current.variants.filter(
                                  (_, itemIndex) => itemIndex !== index,
                                ),
                              }))
                            }
                          >
                            <X size={16} />
                            Remove
                          </Button>
                        </header>
                        {fieldError(`variants.${index}.attributeValueIds`) && (
                          <p className="variant-error">
                            {fieldError(`variants.${index}.attributeValueIds`)}
                          </p>
                        )}
                        <div className="form-grid variant-fields">
                          <Field label="SKU" required error={fieldError(`variants.${index}.sku`)}>
                            <Input
                              value={variant.sku}
                              onChange={(event) =>
                                updateVariant(index, {
                                  sku: event.target.value.toUpperCase(),
                                })
                              }
                            />
                          </Field>
                          <Field label="Price" required error={fieldError(`variants.${index}.price`)}>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={variant.price}
                              onChange={(event) =>
                                updateVariant(index, {
                                  price: event.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Sale price" error={fieldError(`variants.${index}.salePrice`)}>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={variant.salePrice ?? ""}
                              onChange={(event) =>
                                updateVariant(index, {
                                  salePrice: event.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Stock" required error={fieldError(`variants.${index}.stock`)}>
                            <Input
                              type="number"
                              min="0"
                              step="1"
                              value={variant.stock}
                              onChange={(event) =>
                                updateVariant(index, {
                                  stock: event.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Low-stock threshold" error={fieldError(`variants.${index}.lowStockThreshold`)}>
                            <Input
                              type="number"
                              min="0"
                              step="1"
                              value={variant.lowStockThreshold ?? 5}
                              onChange={(event) =>
                                updateVariant(index, {
                                  lowStockThreshold: event.target.value,
                                })
                              }
                            />
                          </Field>
                          <Field label="Weight" error={fieldError(`variants.${index}.weight`)}>
                            <Input
                              type="number"
                              min="0"
                              step="0.001"
                              value={variant.weight ?? ""}
                              onChange={(event) =>
                                updateVariant(index, {
                                  weight: event.target.value,
                                })
                              }
                            />
                          </Field>
                        </div>
                        <div className="variant-footer">
                          <Toggle
                            label="Variant is active"
                            checked={variant.isActive !== false}
                            onChange={(isActive) =>
                              updateVariant(index, { isActive })
                            }
                          />
                          <div className="variant-footer-actions">
                            {variant.media?.some((item) => item.isThumbnail) && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  updateVariant(index, {
                                    media: variant.media?.map((item) => ({
                                      ...item,
                                      isThumbnail: false,
                                    })),
                                  })
                                }
                              >
                                Clear thumbnail
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setVariantPickerIndex(index)}
                            >
                              <ImagePlus size={15} />
                              Images ({variant.media?.length ?? 0})
                            </Button>
                          </div>
                        </div>
                        {fieldError(`variants.${index}.media`) && (
                          <p className="variant-error">{fieldError(`variants.${index}.media`)}</p>
                        )}
                        {Boolean(variant.media?.length) && (
                          <div className="variant-media-grid">
                            {variant.media?.map((item, mediaIndex) => (
                              <article
                                key={`${item.mediaId}-${mediaIndex}`}
                                className={item.isThumbnail ? "variant-media-card thumbnail" : "variant-media-card"}
                              >
                                <div className="variant-media-preview">
                                  <img
                                    src={item.media?.thumbnailUrl ?? item.media?.publicUrl}
                                    alt={item.media?.altText ?? item.media?.originalName ?? "Variant media"}
                                  />
                                  <span>#{mediaIndex + 1}</span>
                                </div>
                                <div className="variant-media-copy">
                                  <strong>{item.media?.title ?? item.media?.originalName ?? "Variant image"}</strong>
                                  <small>{item.isThumbnail ? "Variant thumbnail" : "Supporting image"}</small>
                                </div>
                                <div className="variant-media-options">
                                  <label>
                                    <input
                                      type="radio"
                                      name={`variant-${index}-thumbnail`}
                                      checked={Boolean(item.isThumbnail)}
                                      onChange={() => setVariantThumbnail(index, mediaIndex)}
                                    />
                                    Thumbnail
                                  </label>
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={item.isGallery !== false}
                                      onChange={(event) =>
                                        updateVariantMedia(index, mediaIndex, {
                                          isGallery: event.target.checked,
                                        })
                                      }
                                    />
                                    Gallery
                                  </label>
                                </div>
                                <div className="variant-media-actions">
                                  <button
                                    type="button"
                                    title="Move earlier"
                                    disabled={mediaIndex === 0}
                                    onClick={() => moveVariantMedia(index, mediaIndex, -1)}
                                  >
                                    <ChevronUp size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    title="Move later"
                                    disabled={mediaIndex === (variant.media?.length ?? 0) - 1}
                                    onClick={() => moveVariantMedia(index, mediaIndex, 1)}
                                  >
                                    <ChevronDown size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    title="Remove image"
                                    onClick={() => removeVariantMedia(index, mediaIndex)}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                                {fieldError(`variants.${index}.media.${mediaIndex}.mediaId`) && (
                                  <p className="variant-error">
                                    {fieldError(`variants.${index}.media.${mediaIndex}.mediaId`)}
                                  </p>
                                )}
                              </article>
                            ))}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Card>
      <MediaPicker
        open={productPickerOpen}
        onClose={() => setProductPickerOpen(false)}
        selectedIds={form.media
          .filter((item) => !item.attributeValueId)
          .map((item) => item.mediaId)}
        onSelect={addProductMedia}
        multiple
        title="Add product media"
      />
      <MediaPicker
        open={variantPickerIndex !== null}
        onClose={() => setVariantPickerIndex(null)}
        selectedIds={
          variantPickerIndex === null
            ? []
            : (form.variants[variantPickerIndex]?.media ?? []).map(
                (item) => item.mediaId,
              )
        }
        onSelect={(selected) => {
          if (variantPickerIndex !== null)
            addVariantMedia(variantPickerIndex, selected);
        }}
        multiple
        title="Add variant images"
      />
    </form>
  );
}
