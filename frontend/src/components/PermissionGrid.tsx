import type { PermissionGroup } from "../lib/types";
import { Toggle } from "./ui";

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

export function PermissionGrid({
  groups,
  selected,
  onChange,
  disabled = false,
}: {
  groups: PermissionGroup[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const selectedSet = new Set(selected);
  const toggle = (id: string) =>
    onChange(
      selectedSet.has(id)
        ? selected.filter((item) => item !== id)
        : [...selected, id],
    );
  const allIds = groups.flatMap((group) =>
    group.permissions.map((permission) => permission.id),
  );
  const allSelected =
    allIds.length > 0 && allIds.every((id) => selectedSet.has(id));
  return (
    <div className="permission-grid-wrap">
      <div className="permission-grid-toolbar">
        <strong>Permissions</strong>
        <Toggle
          label="Select all"
          checked={allSelected}
          disabled={disabled}
          onChange={(checked) => onChange(checked ? allIds : [])}
        />
      </div>
      <div className="permission-grid">
        <div className="permission-grid-head">
          <span>Module</span>
          {standardActions.map((action) => (
            <span key={action}>{action}</span>
          ))}
          <span>Custom</span>
        </div>
        {groups.map((group) => {
          const byAction = new Map(
            group.permissions.map((permission) => [
              permission.name.split(":")[1],
              permission,
            ]),
          );
          const custom = group.permissions.filter(
            (permission) =>
              !standardActions.includes(permission.name.split(":")[1]),
          );
          return (
            <div className="permission-grid-row" key={group.id}>
              <strong>{group.name}</strong>
              {standardActions.map((action) => {
                const permission = byAction.get(action);
                return (
                  <span key={action}>
                    {permission ? (
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={selectedSet.has(permission.id)}
                        onChange={() => toggle(permission.id)}
                        aria-label={`${group.name} ${action}`}
                      />
                    ) : (
                      <em>—</em>
                    )}
                  </span>
                );
              })}
              <span className="custom-permissions">
                {custom.map((permission) => (
                  <label key={permission.id}>
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={selectedSet.has(permission.id)}
                      onChange={() => toggle(permission.id)}
                    />
                    {permission.name.split(":")[1]}
                  </label>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
