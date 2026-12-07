// Data type
import type { AppData } from '../types'

// Optional REST backend note
/**
 * Optional REST backend (see /server). When VITE_API_URL is not set the app runs fully
 * in the browser on LocalStorage, which is how the GitHub Pages demo works.
 */
// Server address from the VITE_API_URL setting (trailing slash removed); empty means 'no server'
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
// True when a server address is configured
export const apiEnabled = API_URL !== ''

// Error that also carries the HTTP status code
export class ApiError extends Error {
  // e.g. 409 or 403
  status: number
  // Create the error with a message and a status
  constructor(message: string, status: number) {
    // Pass the message to the normal Error
    super(message)
    // Remember the status
    this.status = status
  }
}

// Send one request to the server and return its JSON; throws ApiError on failure
async function request<T>(path: string, method: string, userId?: string, body?: unknown, fetcher: typeof fetch = fetch): Promise<T> {
  // Perform the fetch
  const res = await fetcher(`${API_URL}${path}`, {
    // GET, PUT or POST
    method,
    // JSON body; the current demo user id is sent in x-user-id so the server can check permissions
    headers: { 'content-type': 'application/json', ...(userId ? { 'x-user-id': userId } : {}) },
    // Send data only when there is some
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  // Read the reply as JSON (empty object if it is not JSON)
  const json = (await res.json().catch(() => ({}))) as { error?: string }
  // Turn HTTP errors into exceptions with the server's message
  if (!res.ok) throw new ApiError(json.error ?? `Request failed (${res.status})`, res.status)
  // Success: return the data
  return json as T
}

// Load the server copy for a user. If the server is empty it is seeded with `seed` first.
/** Load the server copy for a user. If the server is empty it is seeded with `seed` first. */
// Fetch all data from the server
export async function loadRemote(userId: string, seed: AppData, fetcher?: typeof fetch): Promise<AppData> {
  // First attempt
  try {
    // Ask the server for the data
    return await request<AppData>('/api/data', 'GET', userId, undefined, fetcher)
  // Handle the 'server is empty' case
  } catch (e) {
    // 409 means the server has no data yet
    if (e instanceof ApiError && e.status === 409) {
      // Send the sample data to start the server off
      await request('/api/seed', 'POST', undefined, seed, fetcher)
      // Load again after seeding
      return request<AppData>('/api/data', 'GET', userId, undefined, fetcher)
    }
    // Any other error is passed on
    throw e
  }
}

// Send the full data set to the server; the server checks the rules and may reject it
export const saveRemote = (userId: string, data: AppData, fetcher?: typeof fetch) => request<AppData>('/api/data', 'PUT', userId, data, fetcher)
