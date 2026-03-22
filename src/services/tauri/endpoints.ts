/**
 * Backward-compatible re-exports.
 *
 * New code should import directly from:
 *   - @/services/tauri/ports/IEndpointPort   (types)
 *   - @/services/tauri/adapters/TauriEndpointAdapter (production adapter)
 *   - @/services/tauri/codecs/endpointCodec  (wire transforms)
 */
export type { NewEndpoint, UpdateEndpointData } from './ports/IEndpointPort'
export { tauriEndpointAdapter as endpointCommands } from './adapters/TauriEndpointAdapter'
