import { apiRequest } from './apiClient'

export function getPurchaseIndents(page = 1, pageSize = 10) {
  return apiRequest(`/PurchaseIndents?page=${page}&pageSize=${pageSize}`)
}

export function getPurchaseIndent(id) {
  return apiRequest(`/PurchaseIndents/${id}`)
}

export function createPurchaseIndent(data) {
  return apiRequest('/PurchaseIndents', {
    method: 'POST',
    body: data,
  })
}

export function updatePurchaseIndent(id, data) {
  return apiRequest(`/PurchaseIndents/${id}`, {
    method: 'PUT',
    body: data,
  })
}

export function deletePurchaseIndent(id) {
  return apiRequest(`/PurchaseIndents/${id}`, {
    method: 'DELETE',
  })
}

export function approvePurchaseIndent(id) {
  return apiRequest(`/PurchaseIndents/${id}/approve`, {
    method: 'PUT',
  })
}

export function rejectPurchaseIndent(id, data) {
  return apiRequest(`/PurchaseIndents/${id}/reject`, {
    method: 'PUT',
    body: data,
  })
}

export function convertPurchaseOrder(id) {
  return apiRequest(`/PurchaseIndents/${id}/convert-po`, {
    method: 'POST',
  })
}

export function getPurchaseIndentDashboard() {
  return apiRequest('/PurchaseIndents/dashboard')
}