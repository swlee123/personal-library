import { createContext, useContext } from 'react'

/** True when the visitor's device asks for reduced motion. */
export const Stillness = createContext(false)
export const useStillness = () => useContext(Stillness)
