/**
 * systemSettingsApi.js
 *
 * Handles all System Settings API calls.
 *
 * Backend contract (confirmed from Swagger):
 *   GET  /api/{section}         → Array<{ ruleId, ruleName, ruleKey, ruleValue, isEnabled, ... }>
 *   PUT  /api/{section}         → Array<{ ruleId, ruleValue, isEnabled }>
 *   POST /api/{section}/reset   → resets section to server defaults, returns new array
 *
 * The ruleId values returned by GET are the IDs that MUST be sent back in PUT.
 * We cache them in memory so that Save can always reconstruct the correct payload.
 */
import apiRequest, { getResponseData } from './apiClient'
import { API_ENDPOINTS } from './endpoints'

const EP = API_ENDPOINTS.systemSettings

// ---------------------------------------------------------------------------
// In-memory ruleId cache:  sectionKey → Map<ruleKey, { ruleId, ruleKey }>
// Populated from GET responses so PUT always sends correct ruleId values.
// ---------------------------------------------------------------------------
const ruleIdCache = {}

// ---------------------------------------------------------------------------
// Normalise a raw array item from the backend into a predictable shape
// ---------------------------------------------------------------------------
function normalizeRuleItem(item) {
    const ruleId = item?.ruleId ?? item?.RuleId ?? item?.id ?? item?.Id ?? null
    // The backend may use different casing for the rule key / name
    const ruleKey =
        item?.ruleKey ??
        item?.RuleKey ??
        item?.ruleName ??
        item?.RuleName ??
        item?.key ??
        item?.name ??
        null
    const ruleValue =
        item?.ruleValue ?? item?.RuleValue ?? item?.value ?? item?.Value ?? null
    const isEnabled =
        item?.isEnabled ?? item?.IsEnabled ?? item?.enabled ?? item?.Enabled ?? false

    return { ruleId, ruleKey, ruleValue, isEnabled }
}

// ---------------------------------------------------------------------------
// Convert the backend array into a flat { fieldName: value } object that the
// UI components can consume directly.
//
// Strategy for value resolution (toggle vs text/number):
//   • isEnabled  → boolean value (for toggle fields)
//   • ruleValue  → parsed string/number value (for text/number/select fields)
//
// We store BOTH so the save function can reconstruct the correct payload.
// ---------------------------------------------------------------------------
function rawArrayToSettingsMap(items, sectionKey) {
    const settingsMap = {}
    const idMap = {}

    if (!Array.isArray(items)) return { settingsMap, idMap }

    for (const raw of items) {
        const { ruleId, ruleKey, ruleValue, isEnabled } = normalizeRuleItem(raw)
        if (!ruleKey) continue

        // camelCase the key in case backend uses PascalCase
        const camelKey =
            ruleKey.charAt(0).toLowerCase() + ruleKey.slice(1)

        // Store the ID for PUT payloads
        idMap[camelKey] = ruleId

        // Determine the JS value:
        // If ruleValue is a non-empty string, parse it to number/boolean where
        // possible; otherwise use isEnabled for toggle-only rules.
        let jsValue
        if (ruleValue !== null && ruleValue !== undefined && String(ruleValue) !== '') {
            const str = String(ruleValue).toLowerCase()
            if (str === 'true') jsValue = true
            else if (str === 'false') jsValue = false
            else {
                const num = Number(ruleValue)
                jsValue = Number.isFinite(num) ? num : ruleValue
            }
        } else {
            // text/number field with empty ruleValue – use isEnabled as a fallback
            jsValue = isEnabled
        }

        settingsMap[camelKey] = jsValue
    }

    return { settingsMap, idMap }
}

// ---------------------------------------------------------------------------
// Convert a flat { fieldName: value } map back into the array of
// UpdateSystemRuleDto that the PUT endpoint requires.
// ---------------------------------------------------------------------------
function settingsMapToUpdateArray(sectionKey, sectionValues) {
    const idMap = ruleIdCache[sectionKey] ?? {}
    const updateItems = []

    for (const [fieldName, value] of Object.entries(sectionValues)) {
        const ruleId = idMap[fieldName]
        if (ruleId === undefined || ruleId === null) continue // unknown field, skip

        const isBoolean = typeof value === 'boolean'
        updateItems.push({
            ruleId: Number(ruleId),
            ruleValue: isBoolean ? null : String(value ?? ''),
            isEnabled: isBoolean ? value : true,
        })
    }

    return updateItems
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch a single section's settings from the backend.
 *
 * Returns `{ success, data: { fieldName: value, … }, error }`.
 */
export async function fetchSectionSettings(sectionKey) {
    const ep = EP[sectionKey]
    if (!ep) {
        return { success: false, data: {}, error: `Unknown section: ${sectionKey}` }
    }

    const response = await apiRequest(ep.get)
    if (!response.success) {
        return { ...response, data: {} }
    }

    // The raw data is the array of rule objects (or wrapped in envelope.data)
    const rawArray = (() => {
        const d = getResponseData(response)
        if (Array.isArray(d)) return d
        // Sometimes the array comes in response.data directly if it's not enveloped
        if (Array.isArray(response.data)) return response.data
        return []
    })()

    const { settingsMap, idMap } = rawArrayToSettingsMap(rawArray, sectionKey)

    // Persist the ruleId map so PUT can send correct IDs
    ruleIdCache[sectionKey] = idMap

    return { ...response, data: settingsMap }
}

/**
 * Fetch all 11 sections in parallel.
 *
 * Returns `{ success, data: { sectionKey: { fieldName: value } }, errors }`.
 */
export async function fetchAllSystemSettings() {
    const sectionKeys = Object.keys(EP)

    const results = await Promise.all(
        sectionKeys.map(async (key) => ({
            key,
            result: await fetchSectionSettings(key),
        })),
    )

    const data = {}
    const errors = {}
    let anySuccess = false

    for (const { key, result } of results) {
        if (result.success) {
            data[key] = result.data
            anySuccess = true
        } else {
            data[key] = {}
            errors[key] = result.error
        }
    }

    return { success: anySuccess, data, errors }
}

/**
 * Save a section's settings.
 *
 * Converts the flat `{ fieldName: value }` map to the array of
 * `UpdateSystemRuleDto` that the backend requires.
 *
 * Returns `{ success, error }`.
 */
export async function saveSectionSettings(sectionKey, sectionValues) {
    const ep = EP[sectionKey]
    if (!ep) {
        return { success: false, error: `Unknown section: ${sectionKey}` }
    }

    const body = settingsMapToUpdateArray(sectionKey, sectionValues)

    if (body.length === 0) {
        // ruleIds not yet loaded — re-fetch first, then retry
        const fetchResult = await fetchSectionSettings(sectionKey)
        if (!fetchResult.success) {
            return { success: false, error: 'Could not load rule IDs before saving.' }
        }
        const retryBody = settingsMapToUpdateArray(sectionKey, sectionValues)
        if (retryBody.length === 0) {
            return { success: false, error: 'No rule IDs found. Cannot save.' }
        }
        return apiRequest(ep.put, { method: 'PUT', body: retryBody })
    }

    return apiRequest(ep.put, { method: 'PUT', body })
}

/**
 * Reset a section to backend defaults.
 * After a successful reset, re-fetches to get the new values + fresh ruleIds.
 *
 * Returns `{ success, data: { fieldName: value }, error }`.
 */
export async function resetSectionSettings(sectionKey) {
    const ep = EP[sectionKey]
    if (!ep) {
        return { success: false, data: {}, error: `Unknown section: ${sectionKey}` }
    }

    const response = await apiRequest(ep.reset, { method: 'POST' })
    if (!response.success) {
        return { ...response, data: {} }
    }

    // Re-fetch to get the reset values
    return fetchSectionSettings(sectionKey)
}
