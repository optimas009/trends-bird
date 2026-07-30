import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { DashboardLayout } from "./components/Layout";
import { ErrorState, LoadingState } from "./components/ui";
import { useAuth } from "./context/AuthContext";
import { AttributesPage } from "./pages/AttributesPage";
import { BrandsPage } from "./pages/BrandsPage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { MediaPage } from "./pages/MediaPage";
import { PermissionsPage } from "./pages/PermissionsPage";
import { ProductFormPage } from "./pages/ProductFormPage";
import { ProductsPage } from "./pages/ProductsPage";
import { RolesPage } from "./pages/RolesPage";
import { UsersPage } from "./pages/UsersPage";

function ProtectedLayout() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return (
      <div className="full-screen-state">
        <LoadingState label="Restoring your secure session…" />
      </div>
    );
  if (!user)
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <DashboardLayout />;
}

function PermissionPage({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const { can } = useAuth();
  if (!can(permission))
    return (
      <ErrorState
        title="Access denied"
        message={`Your role does not have ${permission}. The API will return 403 for this action.`}
      />
    );
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route
          index
          element={
            <PermissionPage permission="dashboard:watch">
              <DashboardPage />
            </PermissionPage>
          }
        />
        <Route
          path="permissions"
          element={
            <PermissionPage permission="permission:watch">
              <PermissionsPage />
            </PermissionPage>
          }
        />
        <Route
          path="roles"
          element={
            <PermissionPage permission="role:watch">
              <RolesPage />
            </PermissionPage>
          }
        />
        <Route
          path="users"
          element={
            <PermissionPage permission="user:watch">
              <UsersPage />
            </PermissionPage>
          }
        />
        <Route
          path="media"
          element={
            <PermissionPage permission="media:watch">
              <MediaPage />
            </PermissionPage>
          }
        />
        <Route
          path="categories"
          element={
            <PermissionPage permission="category:watch">
              <CategoriesPage />
            </PermissionPage>
          }
        />
        <Route
          path="brands"
          element={
            <PermissionPage permission="brand:watch">
              <BrandsPage />
            </PermissionPage>
          }
        />
        <Route
          path="attributes"
          element={
            <PermissionPage permission="attribute:watch">
              <AttributesPage />
            </PermissionPage>
          }
        />
        <Route
          path="products"
          element={
            <PermissionPage permission="product:watch">
              <ProductsPage />
            </PermissionPage>
          }
        />
        <Route
          path="products/new"
          element={
            <PermissionPage permission="product:create">
              <ProductFormPage />
            </PermissionPage>
          }
        />
        <Route
          path="products/:id/edit"
          element={
            <PermissionPage permission="product:update">
              <ProductFormPage />
            </PermissionPage>
          }
        />
        <Route
          path="*"
          element={
            <ErrorState
              title="Page not found"
              message="The requested administration screen does not exist. Use the workspace navigation to continue."
            />
          }
        />
      </Route>
    </Routes>
  );
}
