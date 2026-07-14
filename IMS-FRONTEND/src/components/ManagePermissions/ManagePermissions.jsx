import { useEffect, useState } from "react";
import "./ManagePermissions.css";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

const PERMISSION_ROLES_API = `${API_BASE_URL}/Permissions/roles`;
const PERMISSION_ROLE_API = `${API_BASE_URL}/Permissions/role`;
const PERMISSION_UPDATE_API = `${API_BASE_URL}/Permissions/update`;

function getHeaders() {
  const rawToken = localStorage.getItem("ims-auth-token");
  let token = "";
  if (rawToken) {
    try {
      const parsed = JSON.parse(rawToken);
      token = typeof parsed === "string" ? parsed : rawToken;
    } catch {
      token = rawToken;
    }
  }
  return {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const ACTIONS = ["View", "Add", "Edit", "Delete"];

const permissionText = {
  english: {
    title: "Manage Permissions",
    subtitle: "Control module access for Admin, Manager and Staff roles",
    userRoles: "User Roles",
    admin: "Admin",
    adminDesc: "Full access to all IMS modules and settings",
    manager: "Manager",
    managerDesc: "Operational access for stock, orders, purchases and reports",
    staff: "Staff",
    staffDesc: "Limited access for daily inventory and order tasks",
    permissions: "Permissions",
    desc: "Select what this role can view, add, edit or delete inside IMS.",
    module: "IMS Module",
    view: "View",
    add: "Add",
    edit: "Edit",
    delete: "Delete",
    noteTitle: "Real project behavior:",
    note:
      "These permissions can hide sidebar menus, restrict buttons like Add/Edit/Delete, and show Access Denied for unauthorized pages.",
    cancel: "Cancel",
    save: "Save Permissions",
    saved: "permissions saved successfully",
    loading: "Loading permissions...",
    saving: "Saving...",
    error: "Unable to load permissions.",
    saveError: "Unable to save permissions.",
    
  },

  telugu: {
    title: "పర్మిషన్స్ నిర్వహించండి",
    subtitle: "అడ్మిన్, మేనేజర్ మరియు స్టాఫ్ రోల్స్‌కు మాడ్యూల్ యాక్సెస్ నియంత్రించండి",
    userRoles: "యూజర్ రోల్స్",
    admin: "అడ్మిన్",
    adminDesc: "అన్ని IMS మాడ్యూల్స్ మరియు సెట్టింగ్స్‌కు పూర్తి యాక్సెస్",
    manager: "మేనేజర్",
    managerDesc: "స్టాక్, ఆర్డర్స్, పర్చేస్ మరియు రిపోర్ట్స్ యాక్సెస్",
    staff: "స్టాఫ్",
    staffDesc: "రోజువారీ ఇన్వెంటరీ మరియు ఆర్డర్ పనులకు పరిమిత యాక్సెస్",
    permissions: "పర్మిషన్స్",
    desc: "ఈ రోల్ IMS లో ఏమి చూడాలి, యాడ్ చేయాలి, ఎడిట్ చేయాలి, డిలీట్ చేయాలి ఎంచుకోండి.",
    module: "IMS మాడ్యూల్",
    view: "చూడండి",
    add: "యాడ్",
    edit: "ఎడిట్",
    delete: "డిలీట్",
    noteTitle: "రియల్ ప్రాజెక్ట్ బిహేవియర్:",
    note:
      "ఈ పర్మిషన్స్ సైడ్‌బార్ మెనూలను దాచవచ్చు, Add/Edit/Delete బటన్లను నియంత్రించవచ్చు, మరియు unauthorized pages కి Access Denied చూపవచ్చు.",
    cancel: "రద్దు",
    save: "పర్మిషన్స్ సేవ్ చేయండి",
    saved: "పర్మిషన్స్ విజయవంతంగా సేవ్ అయ్యాయి",
    loading: "పర్మిషన్స్ లోడ్ అవుతున్నాయి...",
    saving: "సేవ్ అవుతోంది...",
    error: "పర్మిషన్స్ లోడ్ కాలేదు.",
    saveError: "పర్మిషన్స్ సేవ్ కాలేదు.",
    
  },

  hindi: {
    title: "Manage Permissions",
    subtitle: "Admin, Manager और Staff roles का module access control करें",
    userRoles: "User Roles",
    admin: "Admin",
    adminDesc: "सभी IMS modules और settings का full access",
    manager: "Manager",
    managerDesc: "Stock, orders, purchases और reports access",
    staff: "Staff",
    staffDesc: "Daily inventory और order tasks के लिए limited access",
    permissions: "Permissions",
    desc: "Select करें कि यह role IMS में क्या view, add, edit या delete कर सकता है.",
    module: "IMS Module",
    view: "View",
    add: "Add",
    edit: "Edit",
    delete: "Delete",
    noteTitle: "Real project behavior:",
    note:
      "These permissions sidebar menus hide कर सकते हैं, Add/Edit/Delete buttons restrict कर सकते हैं, और unauthorized pages पर Access Denied दिखा सकते हैं.",
    cancel: "Cancel",
    save: "Save Permissions",
    saved: "permissions saved successfully",
    loading: "Loading permissions...",
    saving: "Saving...",
    error: "Unable to load permissions.",
    saveError: "Unable to save permissions.",
    
  },
};



const fallbackRoles = [
  {
    id: 1,
    name: "Admin",
    labelKey: "admin",
    descriptionKey: "adminDesc",
  },
  {
    id: 2,
    name: "Manager",
    labelKey: "manager",
    descriptionKey: "managerDesc",
  },
  {
    id: 3,
    name: "Staff",
    labelKey: "staff",
    descriptionKey: "staffDesc",
  },
];

function normalizeRoleName(roleName) {
  const value = String(roleName || "").trim();

  const lower = value.toLowerCase();
  if (lower === "admin") return "Admin";
  if (lower === "manager") return "Manager";
  if (lower === "staff") return "Staff";

  return value || "Manager";
}

function normalizeRolesResponse(data) {
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.roles)
        ? data.roles
        : [];

  if (!list.length) {
    return fallbackRoles;
  }

  return list.map((role, index) => {
    const roleName = normalizeRoleName(
      role.name || role.roleName || role.role || role.title
    );

    return {
      id: role.id || role.roleId || role.permissionRoleId || index + 1,
      name: roleName,
      labelKey: roleName.toLowerCase(),
      description:
        role.description ||
        role.roleDescription ||
        role.desc ||
        "",
    };
  });
}



const FALLBACK_MODULE_TEMPLATES = [
  { moduleKey: 'dashboard', moduleName: 'Dashboard', category: 'dashboard', displayOrder: 1, description: 'Overview metrics and activities' },
  { moduleKey: 'products', moduleName: 'Products', category: 'masters', displayOrder: 2, description: 'Catalog items and metadata' },
  { moduleKey: 'categories', moduleName: 'Categories', category: 'masters', displayOrder: 3, description: 'Product classifications' },
  { moduleKey: 'subCategories', moduleName: 'Sub Categories', category: 'masters', displayOrder: 4, description: 'Refined product sub-classifications' },
  { moduleKey: 'brands', moduleName: 'Brands', category: 'masters', displayOrder: 5, description: 'Product brand manufacturers' },
  { moduleKey: 'units', moduleName: 'Units', category: 'masters', displayOrder: 6, description: 'Measurement units' },
  { moduleKey: 'productAttributes', moduleName: 'Attributes', category: 'masters', displayOrder: 7, description: 'Product metadata properties' },
  { moduleKey: 'productVariants', moduleName: 'Variants', category: 'masters', displayOrder: 8, description: 'Product attribute variations' },
  { moduleKey: 'stock', moduleName: 'Stock', category: 'inventory', displayOrder: 9, description: 'Physical inventory stock balances' },
  { moduleKey: 'stockMovements', moduleName: 'Stock Movements', category: 'inventory', displayOrder: 10, description: 'Inventory transaction logs' },
  { moduleKey: 'stockLedger', moduleName: 'Stock Ledger', category: 'inventory', displayOrder: 11, description: 'General ledger account of stock value' },
  { moduleKey: 'stockAdjustments', moduleName: 'Stock Adjustments', category: 'inventory', displayOrder: 12, description: 'Manual count corrections' },
  { moduleKey: 'stockTransfers', moduleName: 'Stock Transfers', category: 'inventory', displayOrder: 13, description: 'Warehouse stock displacement orders' },
  { moduleKey: 'goodsReceipts', moduleName: 'Goods Receipts', category: 'receiving', displayOrder: 14, description: 'Delivered items receipts' },
  { moduleKey: 'purchases', moduleName: 'Purchases', category: 'management', displayOrder: 15, description: 'Supplier purchase orders' },
  { moduleKey: 'sales', moduleName: 'Sales', category: 'pos', displayOrder: 16, description: 'Point of sale transactions and order receipts' },
  { moduleKey: 'inventoryAudit', moduleName: 'Stock Audits', category: 'inventory', displayOrder: 17, description: 'Stock verification workflows' },
  { moduleKey: 'barcode', moduleName: 'Barcodes', category: 'pos', displayOrder: 18, description: 'Label rendering utilities' },
  { moduleKey: 'suppliers', moduleName: 'Suppliers', category: 'management', displayOrder: 19, description: 'Active wholesalers and manufacturing vendors' },
  { moduleKey: 'customers', moduleName: 'Customers', category: 'management', displayOrder: 20, description: 'Client profiles and accounts' },
  { moduleKey: 'customerPayments', moduleName: 'Customer Payments', category: 'billing', displayOrder: 21, description: 'Client billing collections' },
  { moduleKey: 'supplierPayments', moduleName: 'Supplier Payments', category: 'billing', displayOrder: 22, description: 'Wholesaler bills payables' },
  { moduleKey: 'warehouses', moduleName: 'Warehouses', category: 'masters', displayOrder: 23, description: 'Physical storage warehouses' },
  { moduleKey: 'reports', moduleName: 'Reports', category: 'management', displayOrder: 24, description: 'Financial and stock audit summaries' },
  { moduleKey: 'notifications', moduleName: 'Notifications', category: 'management', displayOrder: 25, description: 'System alerts logs' },
  { moduleKey: 'accounting', moduleName: 'Invoices', category: 'management', displayOrder: 26, description: 'Billing ledger and tax invoicing logs' },
  { moduleKey: 'returns', moduleName: 'Returns & Exchanges', category: 'returns', displayOrder: 27, description: 'Exchange portal, damage claims, and inspection logs' },
  { moduleKey: 'users', moduleName: 'Staff', category: 'admin', displayOrder: 28, description: 'System login records and details' },
  { moduleKey: 'roles', moduleName: 'Roles', category: 'admin', displayOrder: 29, description: 'System security groups details' },
  { moduleKey: 'auditLogs', moduleName: 'Audit Logs', category: 'admin', displayOrder: 30, description: 'User operation history logs' },
  { moduleKey: 'systemSettings', moduleName: 'System Settings', category: 'admin', displayOrder: 31, description: 'Company details and regional settings' }
];

function normalizeRolePermissionResponse(data) {
  const permissionList =
    data.permissions ??
    data.data?.permissions ??
    [];

  const modules = {};

  // 1. Initialize all modules with default false values
  FALLBACK_MODULE_TEMPLATES.forEach(temp => {
    modules[temp.moduleKey] = {
      permissionId: 0,
      moduleKey: temp.moduleKey,
      moduleName: temp.moduleName,
      moduleDescription: temp.description,
      category: temp.category,
      displayOrder: temp.displayOrder,
      View: false,
      Add: false,
      Edit: false,
      Delete: false
    };
  });

  // 2. Override with actual values from the backend
  permissionList.forEach(item => {
    modules[item.moduleKey] = {
      permissionId: item.permissionId || 0,
      moduleKey: item.moduleKey,
      moduleName: item.moduleName || modules[item.moduleKey]?.moduleName || item.moduleKey,
      moduleDescription: item.description ?? modules[item.moduleKey]?.moduleDescription ?? "",
      category: item.category ?? modules[item.moduleKey]?.category ?? "",
      displayOrder: item.displayOrder ?? modules[item.moduleKey]?.displayOrder ?? 999,
      View: Boolean(item.canView),
      Add: Boolean(item.canAdd),
      Edit: Boolean(item.canEdit),
      Delete: Boolean(item.canDelete)
    };
  });

  return modules;
}

async function getApiErrorMessage(response, fallbackMessage) {
  try {
    const data = await response.json();

    if (typeof data === "string") return data;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (data?.title) return data.title;

    return fallbackMessage;
  } catch {
    return fallbackMessage;
  }
}

function buildUpdatePayload(currentPermissions, roleId) {
  return Object.values(currentPermissions).map(permission => ({
    permissionId: permission.permissionId || 0,
    roleId: roleId,
    moduleKey: permission.moduleKey,
    canView: Boolean(permission.View),
    canAdd: Boolean(permission.Add),
    canEdit: Boolean(permission.Edit),
    canDelete: Boolean(permission.Delete),
  }));
}

function ManagePermissions({ settingsData, onClose }) {
  const [roles, setRoles] = useState(fallbackRoles);
  const [selectedRole, setSelectedRole] = useState("Manager");
  const [successMessage, setSuccessMessage] = useState("");
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const [permissions, setPermissions] = useState({});

  const lang = settingsData?.language || "english";
  const p = permissionText[lang] || permissionText.english;

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onClose, saving]);

  useEffect(() => {
    async function fetchRoles() {
      try {
        setLoading(true);
        setApiError("");

        const response = await fetch(PERMISSION_ROLES_API, {
          method: "GET",
          headers: getHeaders(),
        });

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response, p.error));
        }

        const data = await response.json();
        const mappedRoles = normalizeRolesResponse(data);

        setRoles(mappedRoles);

        // Sync with local storage 'roles' key
        try {
          const localRoles = JSON.parse(localStorage.getItem('roles') || '[]');
          let changed = false;
          const updatedLocalRoles = [...localRoles];
          mappedRoles.forEach(dbRole => {
            const exists = updatedLocalRoles.some(r => r.name.toLowerCase() === dbRole.name.toLowerCase() || r.id === dbRole.id);
            if (!exists) {
              updatedLocalRoles.push({
                id: dbRole.id,
                name: dbRole.name,
                permissions: {}
              });
              changed = true;
            }
          });
          if (changed) {
            localStorage.setItem('roles', JSON.stringify(updatedLocalRoles));
            window.dispatchEvent(new Event('ims-roles-updated'));
          }
        } catch (e) {
          console.error("Local roles sync error:", e);
        }

        const currentUser =
  JSON.parse(localStorage.getItem("ims-current-user"));

const currentRole =
  mappedRoles.find(
    role =>
      role.name.toLowerCase() ===
      currentUser?.role?.toLowerCase()
  ) || mappedRoles[0];

setSelectedRole(currentRole.name);
      } catch (error) {
        console.warn("Fetch roles API offline, using fallback roles:", error);
        // Do not set apiError to avoid blocking red banner on startup
        setRoles(fallbackRoles);
      } finally {
        setLoading(false);
      }
    }

    fetchRoles();
  }, [p.error]);

  useEffect(() => {
    async function fetchRolePermissions() {
      const selectedRoleData = roles.find((role) => role.name === selectedRole);

      if (!selectedRoleData?.id) return;

      try {
        setLoading(true);
        setApiError("");

        const response = await fetch(
          `${PERMISSION_ROLE_API}/${selectedRoleData.id}`,
          {
            method: "GET",
            headers: getHeaders(),
          }
        );

        if (!response.ok) {
          throw new Error(await getApiErrorMessage(response, p.error));
        }

        const data = await response.json();


const mappedPermissions = normalizeRolePermissionResponse(data);

        // Sync fetched permissions to local storage 'roles' to ensure consistency
        try {
          const localRoles = JSON.parse(localStorage.getItem('roles') || '[]');
          const updatedLocalRoles = localRoles.map(r => {
            if (r.name.toLowerCase() === selectedRole.toLowerCase() || r.id === selectedRoleData.id) {
              const permissionsObj = {};
              Object.entries(mappedPermissions).forEach(([moduleKey, perm]) => {
                const list = [];
                if (perm.View) list.push('view');
                if (perm.Add) list.push('create');
                if (perm.Edit) list.push('edit');
                if (perm.Delete) list.push('delete');
                permissionsObj[moduleKey] = list;
              });
              return {
                ...r,
                permissions: permissionsObj
              };
            }
            return r;
          });
          localStorage.setItem('roles', JSON.stringify(updatedLocalRoles));
          window.dispatchEvent(new Event('ims-roles-updated'));
        } catch (e) {
          console.error("Error syncing fetched permissions to local storage:", e);
        }

setPermissions((previousPermissions) => ({
  ...previousPermissions,
  [selectedRole]: {
    ...previousPermissions[selectedRole],
    ...mappedPermissions,
  },
}));
      } catch (error) {
        console.warn("Fetch permissions API offline, using local permissions:", error);
        
        // Build empty fallback permissions
        const fallbackPermissions = normalizeRolePermissionResponse({ permissions: [] });
        
        // Merge local storage permissions
        try {
          const localRoles = JSON.parse(localStorage.getItem('roles') || '[]');
          const localRole = localRoles.find(r => r.name.toLowerCase() === selectedRole.toLowerCase() || r.id === selectedRoleData.id);
          if (localRole && localRole.permissions) {
            Object.keys(localRole.permissions).forEach(moduleKey => {
              const actionsList = localRole.permissions[moduleKey] || [];
              if (fallbackPermissions[moduleKey]) {
                fallbackPermissions[moduleKey] = {
                  ...fallbackPermissions[moduleKey],
                  View: actionsList.includes('view'),
                  Add: actionsList.includes('create'),
                  Edit: actionsList.includes('edit'),
                  Delete: actionsList.includes('delete'),
                };
              }
            });
          }
        } catch (e) {
          console.error("Error loading local fallback permissions:", e);
        }
        
        setPermissions((previousPermissions) => ({
          ...previousPermissions,
          [selectedRole]: {
            ...previousPermissions[selectedRole],
            ...fallbackPermissions,
          },
        }));
      } finally {
        setLoading(false);
      }
    }

    fetchRolePermissions();
  }, [selectedRole, roles, p.error]);

  const handlePermissionChange = (moduleName, actionName) => {
    if (saving) return;

    setPermissions((prevPermissions) => {
      const currentRolePerms = prevPermissions[selectedRole];
      const currentModulePerms = currentRolePerms[moduleName];
      const newValue = !currentModulePerms[actionName];

      const nextModulePerms = {
        ...currentModulePerms,
        [actionName]: newValue,
      };

      if (actionName === 'View' && !newValue) {
        nextModulePerms.Add = false;
        nextModulePerms.Edit = false;
        nextModulePerms.Delete = false;
      } else if ((actionName === 'Add' || actionName === 'Edit' || actionName === 'Delete') && newValue) {
        nextModulePerms.View = true;
      }

      return {
        ...prevPermissions,
        [selectedRole]: {
          ...currentRolePerms,
          [moduleName]: nextModulePerms,
        },
      };
    });
  };

  const handleSavePermissions = async () => {
    try {
      setSaving(true);
      setSuccessMessage("");
      setApiError("");

      const selectedRoleData = roles.find((role) => role.name === selectedRole);
      const currentPermissions = permissions[selectedRole];

      // Sync updated permissions immediately to local storage roles list to ensure frontend reflects changes instantly
      try {
        const localRoles = JSON.parse(localStorage.getItem('roles') || '[]');
        const updatedLocalRoles = localRoles.map(r => {
          if (r.name.toLowerCase() === selectedRole.toLowerCase() || r.id === selectedRoleData.id) {
            const permissionsObj = {};
            Object.entries(currentPermissions).forEach(([moduleKey, perm]) => {
              const list = [];
              if (perm.View) list.push('view');
              if (perm.Add) list.push('create');
              if (perm.Edit) list.push('edit');
              if (perm.Delete) list.push('delete');
              permissionsObj[moduleKey] = list;
            });
            return {
              ...r,
              permissions: permissionsObj
            };
          }
          return r;
        });
        localStorage.setItem('roles', JSON.stringify(updatedLocalRoles));
        window.dispatchEvent(new Event('ims-roles-updated'));
      } catch (e) {
        console.error("Local storage roles save error:", e);
      }

      const payload = buildUpdatePayload(currentPermissions, selectedRoleData.id);

     const response = await fetch(PERMISSION_UPDATE_API, {
  method: "PUT",
  headers: getHeaders(),
  body: JSON.stringify(payload),
});

if (!response.ok) {
  throw new Error(await getApiErrorMessage(response, p.saveError));
}

const refreshResponse = await fetch(
  `${PERMISSION_ROLE_API}/${selectedRoleData.id}`,
  {
    method: "GET",
    headers: getHeaders(),
  }
);

      if (refreshResponse.ok) {
        const refreshedData = await refreshResponse.json();
        const mappedPermissions = normalizeRolePermissionResponse(refreshedData);

        // Sync refreshed permissions to local storage 'roles' to ensure consistency
        try {
          const localRoles = JSON.parse(localStorage.getItem('roles') || '[]');
          const updatedLocalRoles = localRoles.map(r => {
            if (r.name.toLowerCase() === selectedRole.toLowerCase() || r.id === selectedRoleData.id) {
              const permissionsObj = {};
              Object.entries(mappedPermissions).forEach(([moduleKey, perm]) => {
                const list = [];
                if (perm.View) list.push('view');
                if (perm.Add) list.push('create');
                if (perm.Edit) list.push('edit');
                if (perm.Delete) list.push('delete');
                permissionsObj[moduleKey] = list;
              });
              return {
                ...r,
                permissions: permissionsObj
              };
            }
            return r;
          });
          localStorage.setItem('roles', JSON.stringify(updatedLocalRoles));
          window.dispatchEvent(new Event('ims-roles-updated'));
        } catch (e) {
          console.error("Error syncing refreshed permissions to local storage:", e);
        }

        setPermissions(prev => ({
          ...prev,
          [selectedRole]: {
            ...prev[selectedRole],
            ...mappedPermissions,
          },
        }));

        localStorage.setItem(
          "ims-permissions",
          JSON.stringify(refreshedData.permissions || [])
        );

        window.dispatchEvent(
          new Event("ims-permissions-updated")
        );
      }
// ============================

setSuccessMessage(
  `${getRoleLabel(selectedRoleData)} ${p.saved}`
);

      setTimeout(() => {
        setSuccessMessage("");
      }, 2000);
    } catch (error) {
      console.error("Save permissions error:", error);
      // Backend is offline or failed, but since we saved locally, inform the user
      setSuccessMessage(`${getRoleLabel(selectedRoleData)} permissions saved locally.`);
      setTimeout(() => {
        setSuccessMessage("");
      }, 3000);
    } finally {
      setSaving(false);
    }
  };

  const roleLabels = {
  Admin: p.admin,
  Manager: p.manager,
  Staff: p.staff,
};

const getRoleLabel = (role) => {
  if (!role) return "";

  return roleLabels[role.name] ?? role.name;
};

  const roleDescriptions = {
  Admin: p.adminDesc,
  Manager: p.managerDesc,
  Staff: p.staffDesc,
};

const getRoleDescription = (role) => {
  if (!role) return "";

  return role.description ||
         roleDescriptions[role.name] ||
         "";
};

 const currentPermissions =
    permissions[selectedRole] ?? {};

  const selectedRoleData = roles.find((role) => role.name === selectedRole);

  return (
    <div className="permissions-overlay" onClick={!saving ? onClose : undefined}>
      <div
        className="permissions-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="permissions-header">
          <div>
            <h2>{p.title}</h2>
            <p>{p.subtitle}</p>
          </div>

          <button
            className="permissions-close-btn"
            onClick={onClose}
            disabled={saving}
          >
            ×
          </button>
        </div>

        {successMessage && (
          <div className="permissions-success-message">{successMessage}</div>
        )}

        {apiError && (
          <div className="permissions-api-error">{apiError}</div>
        )}

        <div className="permissions-body">
          <aside className="permissions-role-sidebar">
            <h3>{p.userRoles}</h3>

            {roles.map((role) => (
              <button
                key={role.id}
                className={selectedRole === role.name ? "active" : ""}
                onClick={() => setSelectedRole(role.name)}
                disabled={loading || saving}
              >
                <strong>{getRoleLabel(role)}</strong>
              </button>
            ))}
          </aside>

          <section className="permissions-content">
            <div className="permissions-content-header">
              <div>
                <h3>
                  {getRoleLabel(selectedRoleData)} {p.permissions}
                </h3>
                <p>{p.desc}</p>
              </div>

              <div className="permissions-search">
  <input
    type="text"
    placeholder="Search module..."
    value={search}
    onChange={(e) => setSearch(e.target.value)}
  />
</div>

              <span className="selected-role-badge">
                {getRoleLabel(selectedRoleData)}
              </span>
            </div>

            {loading && (
              <div className="permissions-loading-message">{p.loading}</div>
            )}

            {!loading && (
              <div className="permissions-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{p.module}</th>
                      <th>{p.view}</th>
                      <th>{p.add}</th>
                      <th>{p.edit}</th>
                      <th>{p.delete}</th>
                    </tr>
                  </thead>

                <tbody>
  {Object.entries(currentPermissions)
.filter(([moduleName, actions]) =>
    (actions.moduleName || moduleName)
        .toLowerCase()
        .includes(search.toLowerCase())
)
.sort(([, a], [, b]) =>
    (a.displayOrder ?? 999) -
    (b.displayOrder ?? 999)
)
.map(([moduleName, actions]) => {

    

    return (
      <tr key={moduleName}>
     <td className="module-info">

  <div className="module-title">
    {actions.moduleName || moduleName}
  </div>

  <div className="module-category">
    {actions.category}
  </div>

  <div className="module-description">
    {actions.moduleDescription}
  </div>

</td>

        {ACTIONS.map((actionName) => (
          <td key={actionName}>
            <label className="permission-checkbox">
              <input
                type="checkbox"
                checked={Boolean(actions[actionName])}
                onChange={() =>
                  handlePermissionChange(moduleName, actionName)
                }
                disabled={saving}
              />
              <span></span>
            </label>
          </td>
        ))}
      </tr>
    );
  })}
</tbody>
                </table>
              </div>
            )}


          </section>
        </div>

        <div className="permissions-footer">
          <button
            className="permissions-save-btn"
            onClick={handleSavePermissions}
            disabled={saving || loading}
          >
            {saving ? p.saving : p.save}
          </button>

          <button
            className="permissions-cancel-btn"
            onClick={onClose}
            disabled={saving}
          >
            {p.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ManagePermissions;