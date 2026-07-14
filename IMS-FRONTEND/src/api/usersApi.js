import apiClient from './apiClient'

export async function getUsers() {
  try {
    const response = await apiClient.get('/Users')
    return {
      success: true,
      data: response.data
    }
  } catch (error) {
    return {
      success: false,
      data: []
    }
  }
}