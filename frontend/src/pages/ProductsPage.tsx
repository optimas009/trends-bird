import { Edit3, Package, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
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
import type { ApiMeta, Brand, Category, Product } from "../lib/types";
import { formatMoney, getErrorMessage } from "../lib/utils";

export function ProductsPage() {
  const { can } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<Product[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meta, setMeta] = useState<ApiMeta>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [productResult, brandResult, categoryResult] = await Promise.all([
        getData<Product[]>("/products", {
          params: {
            search: search || undefined,
            brandId: brandId || undefined,
            categoryId: categoryId || undefined,
            status: status || undefined,
            type: type || undefined,
            sortBy,
            sortOrder,
            page,
            limit: 20,
          },
        }),
        getData<Brand[]>("/brands", { params: { page: 1, limit: 100 } }),
        getData<Category[]>("/categories", { params: { page: 1, limit: 100 } }),
      ]);
      setItems(productResult.data);
      setMeta(productResult.meta);
      setBrands(brandResult.data);
      setCategories(categoryResult.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [page, search, brandId, categoryId, status, type, sortBy, sortOrder]);
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await sendData("delete", `/products/${deleting.id}`);
      showToast("Product deleted. Media assets remain in the library.");
      setDeleting(null);
      await load();
    } catch (requestError) {
      showToast(getErrorMessage(requestError), "error");
    } finally {
      setBusy(false);
    }
  };
  const priceLabel = (
    product: Product & {
      priceRange?: { min: number | null; max: number | null };
    },
  ) =>
    product.type === "VARIABLE"
      ? product.priceRange?.min === product.priceRange?.max
        ? formatMoney(product.priceRange?.min)
        : `${formatMoney(product.priceRange?.min)} – ${formatMoney(product.priceRange?.max)}`
      : formatMoney(product.salePrice ?? product.price);
  return (
    <div>
      <PageHeader
        title="Products"
        description="Browse and manage simple products, variable products, taxonomy, media and inventory."
        actions={
          can("product:create") ? (
            <Button onClick={() => navigate("/products/new")}>
              <Plus size={17} />
              New product
            </Button>
          ) : undefined
        }
      />
      <Card>
        <div className="toolbar toolbar-wrap product-toolbar">
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search name or SKU"
          />
          <Select
            value={categoryId}
            onChange={(event) => {
              setCategoryId(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <Select
            value={brandId}
            onChange={(event) => {
              setBrandId(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All brands</option>
            {brands.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
          <Select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All types</option>
            <option value="SIMPLE">Simple</option>
            <option value="VARIABLE">Variable</option>
          </Select>
          <Select
            value={`${sortBy}:${sortOrder}`}
            onChange={(event) => {
              const [field, direction] = event.target.value.split(":");
              setSortBy(field);
              setSortOrder(direction);
            }}
          >
            <option value="createdAt:desc">Newest</option>
            <option value="name:asc">Name A–Z</option>
            <option value="price:asc">Price low–high</option>
            <option value="price:desc">Price high–low</option>
            <option value="stock:asc">Stock low–high</option>
          </Select>
        </div>
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No products found"
            description="Create a product or change the active filters."
          />
        ) : (
          <>
            <TableShell>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Brand / categories</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Type</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((product) => {
                  const listCategories = Array.isArray(product.categories)
                    ? product.categories.map((entry) =>
                        "category" in entry
                          ? entry.category
                          : (entry as unknown as Category),
                      )
                    : [];
                  const stock =
                    product.type === "VARIABLE"
                      ? ((product as Product & { totalVariantStock?: number })
                          .totalVariantStock ?? product.totalStock)
                      : product.stock;
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="name-cell">
                          {product.thumbnail ? (
                            <img
                              className="product-thumb"
                              src={
                                product.thumbnail.thumbnailUrl ??
                                product.thumbnail.publicUrl
                              }
                              alt=""
                            />
                          ) : (
                            <span className="table-icon product-placeholder">
                              <Package size={18} />
                            </span>
                          )}
                          <div>
                            <strong>{product.name}</strong>
                            <span>{product.sku || product.slug}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className="cell-block">
                          {product.brand?.name ?? "No brand"}
                        </strong>
                        <div className="chip-list compact">
                          {listCategories.slice(0, 3).map((category) => (
                            <span className="chip" key={category.id}>
                              {category.name}
                            </span>
                          ))}
                          {listCategories.length > 3 && (
                            <span className="chip">
                              +{listCategories.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <strong className="price">
                          {priceLabel(
                            product as Product & {
                              priceRange?: {
                                min: number | null;
                                max: number | null;
                              };
                            },
                          )}
                        </strong>
                      </td>
                      <td>
                        <strong className="price">{stock ?? 0}</strong>
                        <br />
                        <StatusBadge value={product.stockStatus} />
                      </td>
                      <td>
                        <StatusBadge value={product.status} />
                      </td>
                      <td>
                        <StatusBadge value={product.type} />
                      </td>
                      <td>
                        <div className="row-actions">
                          {can("product:update") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="btn-edit"
                              onClick={() =>
                                navigate(`/products/${product.id}/edit`)
                              }
                            >
                              <Edit3 size={16} />
                              Edit
                            </Button>
                          )}
                          {can("product:delete") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="btn-delete"
                              onClick={() => setDeleting(product)}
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
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete product?"
        message={`Delete ${deleting?.name ?? "this product"} and its variants and media attachments? Shared media assets will survive.`}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
        busy={busy}
      />
    </div>
  );
}
