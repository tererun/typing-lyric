/// <reference types="vite/client" />

interface Window {
  queryLocalFonts?: () => Promise<Array<{ family: string; fullName: string }>>
}
