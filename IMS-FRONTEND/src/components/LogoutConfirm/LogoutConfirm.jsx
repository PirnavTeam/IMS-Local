import { useEffect, useMemo, useState } from "react";
import "./LogoutConfirm.css";
 
const API_BASE_URL = "https://scarcity-array-dispense.ngrok-free.dev";
const FALLBACK_USER_ID = 1;
 
const logoutText = {
  english: {
    title: "Logout Confirmation",
    message: "Are you sure you want to logout from IMS Admin?",
    sessionTitle: "IMS Admin Session",
    sessionDesc: "Your current login session will be closed securely.",
    cancel: "Cancel",
    logout: "Logout",
    logoutAll: "Logout All Devices",
    loggingOut: "Logging out...",
    loggingOutAll: "Logging out all devices...",
    success: "Logged out successfully.",
    allSuccess: "Logged out from all devices successfully.",
    failed: "Logout failed. Please try again.",
    allFailed: "Logout all devices failed. Please try again.",
    unauthorized: "Session expired. Logging out locally.",
  },
  telugu: {
    title: "లాగౌట్ నిర్ధారణ",
    message: "మీరు IMS Admin నుండి లాగౌట్ కావాలనుకుంటున్నారా?",
    sessionTitle: "IMS అడ్మిన్ సెషన్",
    sessionDesc: "మీ ప్రస్తుత లాగిన్ సెషన్ సురక్షితంగా మూసివేయబడుతుంది.",
    cancel: "రద్దు",
    logout: "లాగౌట్",
    logoutAll: "అన్ని డివైస్‌ల నుండి లాగౌట్",
    loggingOut: "లాగౌట్ అవుతోంది...",
    loggingOutAll: "అన్ని డివైస్‌ల నుండి లాగౌట్ అవుతోంది...",
    success: "విజయవంతంగా లాగౌట్ అయ్యారు.",
    allSuccess: "అన్ని డివైస్‌ల నుండి విజయవంతంగా లాగౌట్ అయ్యారు.",
    failed: "లాగౌట్ కాలేదు. మళ్లీ ప్రయత్నించండి.",
    allFailed: "అన్ని డివైస్‌ల లాగౌట్ కాలేదు. మళ్లీ ప్రయత్నించండి.",
    unauthorized: "సెషన్ ముగిసింది. లోకల్‌గా లాగౌట్ అవుతోంది.",
  },
  hindi: {
    title: "Logout Confirmation",
    message: "क्या आप IMS Admin से logout करना चाहते हैं?",
    sessionTitle: "IMS Admin Session",
    sessionDesc: "आपका current login session securely close हो जाएगा.",
    cancel: "Cancel",
    logout: "Logout",
    logoutAll: "Logout All Devices",
    loggingOut: "Logging out...",
    loggingOutAll: "Logging out all devices...",
    success: "Logged out successfully.",
    allSuccess: "Logged out from all devices successfully.",
    failed: "Logout failed. Please try again.",
    allFailed: "Logout all devices failed. Please try again.",
    unauthorized: "Session expired. Logging out locally.",
  },
};
 
function cleanToken(token) {
  if (!token) return "";
 
  const value = String(token).trim();
 
  if (value.toLowerCase().startsWith("bearer ")) {
    return value.slice(7).trim();
  }
 
  return value;
}
 
function parseJson(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}
 
function getStoredValue(storage, key) {
  try {
    return storage.getItem(key) || "";
  } catch {
    return "";
  }
}
 
function getTokenFromObject(value) {
  const parsedValue = parseJson(value);
 
  return cleanToken(
    parsedValue?.token ||
    parsedValue?.authToken ||
    parsedValue?.accessToken ||
    parsedValue?.jwtToken ||
    parsedValue?.bearerToken ||
    parsedValue?.data?.token ||
    parsedValue?.data?.authToken ||
    parsedValue?.data?.accessToken ||
    parsedValue?.data?.jwtToken ||
    parsedValue?.user?.token ||
    parsedValue?.user?.accessToken ||
    ""
  );
}
 
function getUserIdFromObject(value) {
  const parsedValue = parseJson(value);
 
  return (
    parsedValue?.id ||
    parsedValue?.userId ||
    parsedValue?.userID ||
    parsedValue?.adminId ||
    parsedValue?.data?.id ||
    parsedValue?.data?.userId ||
    parsedValue?.data?.userID ||
    parsedValue?.data?.adminId ||
    parsedValue?.user?.id ||
    parsedValue?.user?.userId ||
    parsedValue?.profile?.id ||
    parsedValue?.profile?.userId ||
    ""
  );
}
 
function getAuthToken() {
  const directKeys = [
    "token",
    "authToken",
    "accessToken",
    "jwtToken",
    "bearerToken",
    "ims-auth-token",
    "imsToken",
  ];
 
  const objectKeys = [
    "user",
    "authUser",
    "imsUser",
    "imsAdminUser",
    "loginUser",
    "currentUser",
    "ims-current-user",
  ];
 
  for (const key of directKeys) {
    const localToken = cleanToken(getStoredValue(localStorage, key));
    if (localToken) return localToken;
 
    const sessionToken = cleanToken(getStoredValue(sessionStorage, key));
    if (sessionToken) return sessionToken;
  }
 
  for (const key of objectKeys) {
    const localToken = getTokenFromObject(getStoredValue(localStorage, key));
    if (localToken) return localToken;
 
    const sessionToken = getTokenFromObject(getStoredValue(sessionStorage, key));
    if (sessionToken) return sessionToken;
  }
 
  return "";
}
 
function getCurrentUserId() {
  const objectKeys = [
    "user",
    "authUser",
    "imsUser",
    "imsAdminUser",
    "loginUser",
    "currentUser",
    "ims-current-user",
  ];
 
  for (const key of objectKeys) {
    const localUserId = getUserIdFromObject(getStoredValue(localStorage, key));
    if (localUserId) return localUserId;
 
    const sessionUserId = getUserIdFromObject(
      getStoredValue(sessionStorage, key)
    );
    if (sessionUserId) return sessionUserId;
  }
 
  return FALLBACK_USER_ID;
}
 
function getApiHeaders() {
  const token = getAuthToken();
 
  return {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
 
function getLogoutApiUrl() {
  return `${API_BASE_URL}/api/auth/logout`;
}
 
function getLogoutAllDevicesApiUrl(userId) {
  return `${API_BASE_URL}/api/auth/logout-all-devices/${userId}`;
}
 
async function getApiErrorMessage(response, fallbackMessage, unauthorizedMessage) {
  if (response.status === 401) {
    return unauthorizedMessage;
  }
 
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
 
function clearStorageKeys(storage) {
  const keysToRemove = [
    "token",
    "authToken",
    "accessToken",
    "jwtToken",
    "bearerToken",
    "ims-auth-token",
    "imsToken",
    "user",
    "authUser",
    "imsUser",
    "imsAdminUser",
    "loginUser",
    "currentUser",
    "ims-current-user",
    "imsAdminProfile",
    "imsAdminProfilePhoto",
  ];
 
  keysToRemove.forEach((key) => {
    try {
      storage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  });
}
 
function LogoutConfirm({ settingsData, onCancel, onLogout }) {
  const [loadingType, setLoadingType] = useState("");
  const [apiError, setApiError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
 
  const lang = settingsData?.language || "english";
  const l = logoutText[lang] || logoutText.english;
 
  const userId = useMemo(() => getCurrentUserId(), []);
  const loading = Boolean(loadingType);
 
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape" && !loading) {
        onCancel();
      }
    };
 
    document.addEventListener("keydown", handleEscape);
 
    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [onCancel, loading]);
 
  const clearLocalSession = () => {
    clearStorageKeys(localStorage);
    clearStorageKeys(sessionStorage);
  };
 
  const finishLogout = () => {
    clearLocalSession();
 
    setTimeout(() => {
      if (typeof onLogout === "function") {
        onLogout();
      }
    }, 500);
  };
 
  const callLogoutApi = async ({ type }) => {
    const isAllDevices = type === "all";
 
    const apiUrl = isAllDevices
      ? getLogoutAllDevicesApiUrl(userId)
      : getLogoutApiUrl();
 
    const failedMessage = isAllDevices ? l.allFailed : l.failed;
    const successText = isAllDevices ? l.allSuccess : l.success;
 
    try {
      setLoadingType(type);
      setApiError("");
      setSuccessMessage("");
 
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: getApiHeaders(),
      });
 
      if (!response.ok) {
        const errorMessage = await getApiErrorMessage(
          response,
          failedMessage,
          l.unauthorized
        );
 
        if (response.status === 401) {
          setSuccessMessage(errorMessage);
          finishLogout();
          return;
        }
 
        console.warn("Logout API returned error status:", response.status, errorMessage);
      }
 
      setSuccessMessage(successText);
      finishLogout();
    } catch (error) {
      console.error("Logout network/fetch error:", error);
      // Fallback to local logout even if fetch fails or network is offline
      finishLogout();
    } finally {
      setLoadingType("");
    }
  };
 
  const handleLogoutCurrentSession = () => {
    callLogoutApi({ type: "current" });
  };
 
  const handleLogoutAllDevices = () => {
    callLogoutApi({ type: "all" });
  };
 
  return (
    <div className="logout-overlay" onClick={!loading ? onCancel : undefined}>
      <div
        className="logout-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="logout-icon">!</div>
 
        <h2>{l.title}</h2>
 
        <p>{l.message}</p>
 
        {successMessage && (
          <div className="logout-api-success">{successMessage}</div>
        )}
 
        {apiError && <div className="logout-api-error">{apiError}</div>}
 
        <div className="logout-info-box">
          <strong>{l.sessionTitle}</strong>
          <span>{l.sessionDesc}</span>
        </div>
 
        <div className="logout-actions">
          <button
            className="logout-confirm-btn"
            type="button"
            onClick={handleLogoutCurrentSession}
            disabled={loading}
          >
            {loadingType === "current" ? l.loggingOut : l.logout}
          </button>
 
          <button
            className="logout-confirm-all-btn"
            type="button"
            onClick={handleLogoutAllDevices}
            disabled={loading}
          >
            {loadingType === "all" ? l.loggingOutAll : l.logoutAll}
          </button>
 
          <button
            className="logout-cancel-btn"
            type="button"
            onClick={onCancel}
            disabled={loading}
          >
            {l.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
 
export default LogoutConfirm;