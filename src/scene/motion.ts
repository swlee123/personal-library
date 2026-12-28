import { createContext, useContext } from 'react'

/** True when the visitor's device asks for reduced motion. */
export const Stillness = createContext(false)
export const useStillness = () => useContext(Stillness)

/** How long the walk between the room and a shelf takes, in seconds. */
export const WALK_SECONDS = 2.4
