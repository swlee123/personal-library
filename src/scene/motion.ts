import { createContext, useContext } from 'react'
import type { View } from '../useView'

/** True when the visitor's device asks for reduced motion. */
export const Stillness = createContext(false)
export const useStillness = () => useContext(Stillness)

/** How long a walk takes. Crossing the room takes longer than going along the racks. */
export const walkSeconds = (from: View, to: View) => (from.rack && to.rack ? 1.4 : 2.4)
